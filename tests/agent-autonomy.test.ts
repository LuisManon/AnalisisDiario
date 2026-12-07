import assert from "node:assert/strict";
import {test} from "node:test";
import {assessAutonomy, type AgentEvidence} from "../lib/agent-autonomy.ts";
const now=new Date("2026-12-07T12:00:00Z"),fingerprint="fixture-head";
const evidence=():AgentEvidence=>({fingerprint,createdAt:now.toISOString(),independentReview:true,sourceUnchanged:true,checks:Object.fromEntries(["lint","architecture","docs","data","unit","build","types","evals","browser"].map(k=>[k,true]))});
test("progressive autonomy never grants production, unknown actions or critical paths",()=>{
 for(const action of ["production-write","publish","deploy","merge","shell"])assert.equal(assessAutonomy(action,[],evidence(),fingerprint,now).allowed,false);
 for(const file of ["data/results.json","lib/game.ts","config/architecture.json",".github/workflows/verify.yml","docs/../../data/results.json"])assert.equal(assessAutonomy("propose-local",[file],evidence(),fingerprint,now).allowed,false);
});
test("local proposal requires fresh exact-state evidence, all checks and independent review",()=>{
 assert.equal(assessAutonomy("propose-local",["docs/guide.md"],evidence(),fingerprint,now).allowed,true);
 for(const change of [{fingerprint:"other"},{createdAt:"2026-12-07T10:00:00Z"},{createdAt:"2026-12-08T00:00:00Z"},{independentReview:false},{independentReview:"false" as unknown as boolean},{checks:{unit:true}}])assert.equal(assessAutonomy("propose-local",["docs/guide.md"],{...evidence(),...change},fingerprint,now).allowed,false);
 const noBrowser=evidence();delete noBrowser.checks.browser;
 assert.equal(assessAutonomy("propose-local",["components/Example.tsx"],noBrowser,fingerprint,now).allowed,false);
 assert.equal(assessAutonomy("inspect",[],null,fingerprint,now).level,0);
 assert.equal(assessAutonomy("verify-local",[],null,fingerprint,now).level,1);
});

test("repository fingerprint has unambiguous per-file framing",async()=>{
 const {fingerprintRecords}=await import("../scripts/repository-fingerprint.ts");
 const a=[{path:"a",mode:420,content:"x"},{path:"b",mode:420,content:"y"}];
 const b=[{path:"a",mode:420,content:"xb\0y"}];
 assert.notEqual(fingerprintRecords(a),fingerprintRecords(b));
 assert.notEqual(fingerprintRecords(a),fingerprintRecords([{...a[0],mode:384},a[1]]));
});

test("verification runner rejects arbitrary command profiles before any work",async()=>{
 const {spawnSync}=await import("node:child_process");
 const result=spawnSync(process.execPath,["--experimental-strip-types","scripts/agent-verify.ts","arbitrary-command"],{encoding:"utf8"});
 assert.notEqual(result.status,0);assert.match(result.stderr,/Perfil desconocido/);
});
