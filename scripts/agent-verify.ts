import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { repositoryFingerprint } from "./repository-fingerprint.ts";
const profile=process.argv[2] ?? "core";
if(!["docs","core","full"].includes(profile))throw new Error("Perfil desconocido; no se aceptan comandos arbitrarios.");
const root=process.cwd(),output=await fs.mkdtemp(path.join(os.tmpdir(),"analisis-agent-evidence-"));
const before=await repositoryFingerprint();
const strip="--experimental-strip-types";
const unit=(await fs.readdir("tests")).filter(f=>f.endsWith(".test.ts")).sort().map(f=>`tests/${f}`);
const commands: Record<string,string[]>={lint:["node_modules/eslint/bin/eslint.js",".","--max-warnings","0"],architecture:[strip,"scripts/check-architecture.ts"],docs:[strip,"scripts/check-feature-map.ts"],data:[strip,"scripts/check-data-integrity.ts"],unit:["--test",strip,...unit],build:["node_modules/next/dist/bin/next","build"],types:["node_modules/typescript/bin/tsc","--noEmit","--incremental","false"],evals:["--test",strip,"tests/agent-evals.test.ts"],browser:[strip,"scripts/run-e2e.ts"]};
const checks:Record<string,boolean>={};
for(const name of profile==="docs"?["docs"]:["lint","architecture","docs","data","unit","build","types","evals",...(profile==="full"?["browser"]:[])]){
  const env:NodeJS.ProcessEnv={PATH:process.env.PATH??"",NODE_ENV:name==="build"?"production":"test",CI:"1",TZ:"America/Santo_Domingo",NEXT_TELEMETRY_DISABLED:"1",E2E_ARTIFACTS_DIR:path.join(output,"browser")};
  for(const key of ["TMPDIR","TMP","TEMP","PLAYWRIGHT_BROWSERS_PATH"])if(process.env[key])env[key]=process.env[key];
  const log=await fs.open(path.join(output,`${name}.log`),"wx");
  const child=spawn(process.execPath,commands[name],{env,stdio:["ignore",log.fd,log.fd]});
  const code=await new Promise<number>(resolve=>{child.once("error",()=>resolve(1));child.once("exit",code=>resolve(code??1));});await log.close();checks[name]=code===0;if(code!==0)break;
}
const after=await repositoryFingerprint();
const report={fingerprint:after,createdAt:new Date().toISOString(),checks,independentReview:false,sourceUnchanged:before===after,profile};
await fs.writeFile(path.join(output,"evidence.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({output,...report},null,2));
if(!report.sourceUnchanged || !Object.values(checks).every(Boolean))process.exitCode=1;
