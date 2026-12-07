import { isGitHubDataStoreEnabled, readGitHubJsonFile, writeGitHubSnapshot } from "./github-data-store.ts";
import { compareAndSwapLocalDataFile, readLocalDataFile } from "./local-data-store.ts";
import { retryStorageConflict } from "./storage-conflict.ts";
export async function readDataFile(file: string, fresh = false) {
  return isGitHubDataStoreEnabled() ? readGitHubJsonFile(file, fresh) : readLocalDataFile(process.cwd(), file);
}
export async function compareAndSwapDataFile(file: string, content: string, expected: string | null, message: string) {
  if (isGitHubDataStoreEnabled()) return writeGitHubSnapshot(file, content, expected, message);
  return compareAndSwapLocalDataFile(process.cwd(), file, content, expected);
}
export async function updateDataFile<T>(file: string, parse: (raw: string | null) => T, update: (previous: T) => T, message: string): Promise<T> {
  return retryStorageConflict(async () => {
    const raw = await readDataFile(file, true);
    const next = update(parse(raw));
    await compareAndSwapDataFile(file, `${JSON.stringify(next, null, 2)}\n`, raw, message);
    return next;
  });
}
