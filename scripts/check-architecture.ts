import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { auditArchitecture, type ArchitecturePolicy } from "./architecture-audit.ts";
export async function readArchitecture(root = process.cwd()) {
  const files = new Map<string,string>();
  const walk = async (dir: string) => { for (const e of await fs.readdir(path.join(root,dir),{withFileTypes:true})) { const file = `${dir}/${e.name}`; if (e.isDirectory()) await walk(file); else if (e.isFile() && /\.(?:tsx?|js|cjs|mjs)$/.test(file)) files.set(file,await fs.readFile(path.join(root,file),"utf8")); } };
  for (const dir of ["app","components","lib","scripts"]) await walk(dir);
  const policy: ArchitecturePolicy = JSON.parse(await fs.readFile(path.join(root,"config/architecture.json"),"utf8"));
  return {files,policy};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {files,policy} = await readArchitecture(); const result = auditArchitecture(files,policy); console.log(JSON.stringify(result,null,2)); if (!result.ok) process.exitCode = 1;
}
