import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
export function fingerprintRecords(entries: Array<{path:string;mode:number;content:string|Buffer}>) {
  const records=entries.map(entry=>[entry.path,entry.mode,createHash("sha256").update(entry.content).digest("hex")]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  return createHash("sha256").update(JSON.stringify(records)).digest("hex");
}
export async function repositoryFingerprint(root = process.cwd()) {
  const files = [...new Set(execFileSync("git",["ls-files","-z","--cached","--others","--exclude-standard"],{cwd:root,encoding:"utf8"}).split("\0").filter(Boolean))].sort();
  const entries=await Promise.all(files.map(async file=>({path:file,mode:(await fs.stat(path.join(root,file))).mode & 0o777,content:await fs.readFile(path.join(root,file))})));
  return fingerprintRecords(entries);
}
