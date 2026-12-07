import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { assertWritesEnabled } from "./write-access.ts";
import { StorageConflictError } from "./storage-conflict.ts";

export function dataFilePath(root: string, file: string) {
  if (!file.startsWith("data/") || file.includes("\\") || file.split("/").some(part => !part || part === "." || part === "..")) throw new Error("Ruta de datos inválida.");
  return path.join(root, file);
}
export async function readLocalDataFile(root: string, file: string) {
  try { return await fs.readFile(dataFilePath(root, file), "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}
export async function withLocalDataLock<T>(root: string, file: string, work: () => Promise<T>): Promise<T> {
  assertWritesEnabled();
  const destination = dataFilePath(root, file);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const parent = await fs.realpath(path.dirname(destination));
  const realRoot = await fs.realpath(root);
  if (!parent.startsWith(realRoot + path.sep)) throw new Error("Ruta fuera del almacenamiento local.");
  const lock = destination + ".lock";
  let handle;
  try { handle = await fs.open(lock, "wx", 0o600); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new StorageConflictError(); throw error; }
  try { return await work(); }
  finally { await handle.close(); await fs.unlink(lock); }
}
export async function compareAndSwapLocalDataFile(root: string, file: string, content: string, expected: string | null) {
  return withLocalDataLock(root, file, async () => {
    const destination = dataFilePath(root, file);
    const stat = await fs.lstat(destination).catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; });
    if (stat?.isSymbolicLink()) throw new Error("No se permiten enlaces simbólicos en escrituras de datos.");
    const current = await readLocalDataFile(root, file);
    if (current === content) return;
    if (current !== expected) throw new StorageConflictError();
    const temporary = destination + "." + randomUUID() + ".tmp";
    try {
      const handle = await fs.open(temporary, "wx", stat ? stat.mode & 0o777 : 0o600);
      try { await handle.writeFile(content, "utf8"); await handle.sync(); } finally { await handle.close(); }
      await fs.rename(temporary, destination);
    } finally { await fs.unlink(temporary).catch((error: NodeJS.ErrnoException) => { if (error.code !== "ENOENT") throw error; }); }
  });
}
