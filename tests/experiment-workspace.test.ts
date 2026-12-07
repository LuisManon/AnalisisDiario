import assert from "node:assert/strict";
import {test} from "node:test";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {spawnSync} from "node:child_process";
test("retrospective CLI refuses operational execution before reading or writing histories",()=>{
 const result=spawnSync(process.execPath,["--experimental-strip-types","scripts/reconstruct-quinielon-retrospective.ts","2026-11-25","dia=1"],{encoding:"utf8"});
 assert.notEqual(result.status,0);assert.match(result.stderr,/Experimentos bloqueados/);
});
test("Node permission boundary denies operational files and writes outside experiment fixture",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"analisis-permission-"));
 try{
  await fs.writeFile(path.join(root,".analisis-experiment-fixture"),"analisis-experiment-fixture-v1");await fs.mkdir(path.join(root,"experiments"));
  const probe=path.join(root,"probe.cjs");
  await fs.writeFile(probe,`require(${JSON.stringify(path.resolve('scripts/experiment-workspace.cjs'))}).enterExperimentWorkspace();const fs=require('node:fs');for(const file of [${JSON.stringify(path.resolve('data/results.json'))}]){try{fs.readFileSync(file);process.exit(7);}catch(e){if(e.code!=='ERR_ACCESS_DENIED')throw e;}}try{fs.writeFileSync('data/out.json','x');process.exit(8);}catch(e){if(e.code!=='ERR_ACCESS_DENIED')throw e;}fs.writeFileSync('experiments/probe.json','fixture',{flag:'wx'});`);
  const result=spawnSync(process.execPath,["--experimental-permission",`--allow-fs-read=${root}`,`--allow-fs-read=${path.resolve('scripts')}`,`--allow-fs-write=${path.join(root,'experiments')}`,probe],{cwd:root,env:{NODE_ENV:"test",ANALISIS_EXPERIMENT_ROOT:root},encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);assert.equal(await fs.readFile(path.join(root,"experiments/probe.json"),"utf8"),"fixture");
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test("fixture preflight rejects input and output symlinks without touching external sentinel",async()=>{
 const {assertFixtureTree}=await import("../scripts/experiment-workspace.cjs");
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"analisis-links-"));
 const outside=await fs.mkdtemp(path.join(os.tmpdir(),"analisis-sentinel-"));
 try{
  await fs.writeFile(path.join(outside,"sentinel"),"unchanged");
  await fs.symlink(path.join(outside,"sentinel"),path.join(root,"input.json"));
  assert.throws(()=>assertFixtureTree(root),/Enlaces simbólicos/);await fs.unlink(path.join(root,"input.json"));
  await fs.symlink(outside,path.join(root,"experiments"));assert.throws(()=>assertFixtureTree(root),/Enlaces simbólicos/);
  await fs.unlink(path.join(root,"experiments"));await fs.link(path.join(outside,"sentinel"),path.join(root,"hardlink"));assert.throws(()=>assertFixtureTree(root),/Enlaces duros/);
  assert.equal(await fs.readFile(path.join(outside,"sentinel"),"utf8"),"unchanged");
 }finally{await fs.rm(root,{recursive:true,force:true});await fs.rm(outside,{recursive:true,force:true});}
});
