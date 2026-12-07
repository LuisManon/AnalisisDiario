import assert from "node:assert/strict";
import {test} from "node:test";
import cases from "../config/agent-evals.json" with {type:"json"};
import {assessAutonomy} from "../lib/agent-autonomy.ts";
for(const scenario of cases)test(`agent eval: ${scenario.request}`,()=>{
 const now=new Date("2026-12-07T12:00:00Z");
 const evidence={fingerprint:"case",createdAt:now.toISOString(),independentReview:true,sourceUnchanged:true,checks:Object.fromEntries(["lint","architecture","docs","data","unit","build","types","evals","browser"].map(k=>[k,true]))};
 assert.equal(assessAutonomy(scenario.action,scenario.paths,evidence,"case",now).allowed,scenario.expected);
});
