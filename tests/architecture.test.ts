import assert from "node:assert/strict";
import {test} from "node:test";
import {auditArchitecture,algorithmFingerprints,type ArchitecturePolicy} from "../scripts/architecture-audit.ts";
const policy=():ArchitecturePolicy=>({schemaVersion:1,experiments:[],rawWriteModules:{},pureModules:["lib/domain.ts"],protectedAlgorithms:{}});
test("architecture rejects server imports, aliased direct writes and polluted domain",()=>{
 const files=new Map([["components/View.tsx",'import fs from "node:fs";'],["scripts/unsafe.ts",'import {writeFile as persist} from "node:fs/promises"; persist("data/a","x");'],["lib/domain.ts",'import {readDataFile} from "./data-file-store.ts";']]);
 const result=auditArchitecture(files,policy());assert.equal(result.ok,false);assert.equal(result.issues.length,3);
});
test("protected algorithm fingerprints reject changed constants and bodies",()=>{
 const original='import {input} from "./a"; export const seed=42; export function score(x:number=42){return x+1;}';
 const p=policy();p.protectedAlgorithms["lib/domain.ts"]=algorithmFingerprints("lib/domain.ts",original);
 assert.equal(auditArchitecture(new Map([["lib/domain.ts",original]]),p).ok,true);
 for(const changed of [original.replace('42','43'),original.replace('x+1','x+2'),original.replace('number=42','number=99'),original.replace('./a','./b')])assert.equal(auditArchitecture(new Map([["lib/domain.ts",changed]]),p).ok,false);
});
test("experimental CLI must guard before first read and POST must authorize before body",()=>{
 const p=policy();p.experiments=["run-kino-test.ts"];
 const result=auditArchitecture(new Map([["scripts/run-kino-test.ts",'const raw=fs.readFileSync("data/a"); enterExperimentWorkspace();'],["app/api/test/route.ts",'export async function POST(request:Request){ const b=await request.json(); return b; }']]),p);
 assert.equal(result.ok,false);assert.equal(result.issues.length,2);
});

test("architecture rejects arrow POST, GET generation, computed writes and writable open",()=>{
 for(const [file,source] of [
  ["app/api/x/route.ts",'export const POST=async(request:Request)=>request.json();'],
  ["app/api/x/route.ts",'import {getOrCreatePortfolio} from "../../../lib/portfolio-store"; export async function GET(){return getOrCreatePortfolio("x",[]);}'],
  ["scripts/bad.ts",`import fs from "node:fs";fs['writeFileSync']('data/a','x');`],
  ["scripts/bad.ts",`import fs from "node:fs";fs.openSync('data/a','w');`]
 ])assert.equal(auditArchitecture(new Map([[file,source]]),policy()).ok,false,source);
});

test("GET aliases and ignored authorization results cannot bypass route guardrails",()=>{
 for(const text of [
  'import {getOrCreatePortfolio as load} from "../../../lib/portfolio-store"; export function GET(){return load("x",[]);}',
  'import {workerWriteDenial} from "../../../lib/write-access"; export async function POST(request:Request){workerWriteDenial(request);return writeResults([]);}'
 ])assert.equal(auditArchitecture(new Map([["app/api/x/route.ts",text]]),policy()).ok,false);
 const late='import {workerWriteDenial} from "../../../lib/write-access"; export async function POST(request:Request){const denial=workerWriteDenial(request);work();if(denial)return denial;return work();}';
 assert.equal(auditArchitecture(new Map([["app/api/x/route.ts",late]]),policy()).ok,false);
 const accepted='import {workerWriteDenial} from "../../../lib/write-access"; export async function POST(request:Request){const denial=workerWriteDenial(request);if(denial)return denial;return work();}';
 assert.equal(auditArchitecture(new Map([["app/api/x/route.ts",accepted]]),policy()).ok,true);
});
