import { recoveryPlan } from "../lib/automation-recovery.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { automationPlan, automationWindows, operationReady } from "../lib/automation-schedule.ts";
import { canGenerateLotoPortfolio, latestPublishedSlot, publicationWindow } from "../lib/draw-schedule.ts";
import { automationWorkerUrl, publishAutomationViews, runAutomation } from "../scripts/automate-portfolios.ts";
import { savedStateReady } from "../lib/automation-status.ts";

const local = (date: string, time: string) => new Date(`${date}T${time}:00-04:00`);

test("scheduled CLI only accepts a local worker and cannot send generation back to Vercel", () => {
  assert.equal(automationWorkerUrl(), "http://127.0.0.1:3000");
  assert.equal(automationWorkerUrl("http://localhost:3010"), "http://localhost:3010");
  for (const url of ["https://analisis-diario.vercel.app", "http://127.0.0.1.example.com", "http://user:secret@localhost:3000"]) {
    assert.throws(() => automationWorkerUrl(url));
  }
});

test("expired preparation becomes read-only verification of the original targets", async () => {
  const now = new Date("2026-11-08T21:59:55Z");
  const plan = automationPlan("37 14 * * *", now);
  assert.equal(plan.expired,true);
  assert.equal(plan.operations.length,6);
  assert.ok(plan.operations.some(op=>op.date==="2026-11-08" && op.session==="dia"));
  const calls: string[]=[];
  const request = (async (url, init) => {
    const target = new URL(String(url)); calls.push(target.pathname);
    assert.equal(init?.method,"GET"); assert.equal(init?.body,undefined);
    return Response.json({ready:true,date:target.searchParams.get("date"),session:target.searchParams.get("session") ?? undefined});
  }) as typeof fetch;
  const result = await runAutomation({cron:"37 14 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now,request});
  assert.equal(result.failed,false);
  assert.equal(result.report[0].state,"warning");
  assert.ok(calls.every(path=>path==="/api/automation/status"));
});

test("expired result checks distinguish unpublished draws from HTTP errors", async () => {
  for (const [index,request] of [
    (async ()=>Response.json({ready:false,date:"2026-11-08",session:"dia"})) as typeof fetch,
    (async ()=>Response.json({error:"storage unavailable"},{status:503})) as typeof fetch
  ].entries()) {
    const result=await runAutomation({cron:"17 16 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-08","19:00"),request});
    assert.equal(result.failed,index===1);
    assert.ok(result.report.some(row=>row.state===(index===1?"failed":"pending")));
  }
});

test("six-hour boundary, midnight targets, invalid cron and saved state safeguards",()=>{
  assert.equal(automationPlan("17 16 * * *",local("2026-11-08","18:17")).expired,false);
  assert.equal(automationPlan("17 16 * * *",new Date("2026-11-08T22:17:00.001Z")).expired,true);
  const midnight=automationPlan("17 1 * * 0,2-6",local("2026-11-08","01:30"));
  assert.equal(midnight.date,"2026-11-07");
  assert.ok(midnight.operations.some(op=>op.date==="2026-11-07"));
  assert.throws(()=>automationPlan("invalid",local("2026-11-08","16:00")));
  assert.equal(savedStateReady("portfolio","2026-11-08",undefined,null),false);
  const kino = JSON.parse(readFileSync(new URL("../data/super-kino-portfolios/2026-11-08.json",import.meta.url),"utf8"));
  assert.equal(savedStateReady("portfolio","2026-11-08",undefined,kino),true);
  assert.equal(savedStateReady("portfolio","2026-11-07",undefined,kino),false);
  assert.equal(savedStateReady("assignment","2026-11-08","dia",null),false);
  const assignment = JSON.parse(readFileSync(new URL("../data/quinielon-assignments/2026-11-08-dia.json",import.meta.url),"utf8"));
  assert.equal(savedStateReady("assignment","2026-11-08","dia",assignment),true);
  assert.equal(savedStateReady("assignment","2026-11-08","dia",{...assignment,simulation:{kind:"retrospective"}}),false);
  assert.equal(savedStateReady("loto-portfolio","2026-11-08",undefined,{targetDate:"2026-11-07",plays:Array(30).fill({})}),false);
  assert.equal(savedStateReady("quinielon-result","2026-11-08","dia",[{date:"2026-11-08",session:"dia",verification:"provisional"}]),false);
  assert.equal(savedStateReady("quinielon-result","2026-11-08","dia",[{date:"2026-11-08",session:"dia",verification:"confirmed"}]),true);
});

test("Quinielón waits fifteen minutes and advances its expected published session only after the buffer", () => {
  assert.equal(publicationWindow("quinielon", local("2026-11-08", "11:59")), null);
  assert.equal(publicationWindow("quinielon", local("2026-11-08", "12:00"))?.remainingMinutes, 15);
  assert.equal(publicationWindow("quinielon", local("2026-11-08", "12:14"))?.remainingMinutes, 1);
  assert.equal(latestPublishedSlot("quinielon", local("2026-11-08", "12:14")).session, "noche");
  assert.equal(publicationWindow("quinielon", local("2026-11-08", "12:15")), null);
  assert.equal(latestPublishedSlot("quinielon", local("2026-11-08", "12:15")).session, "dia");
  assert.equal(publicationWindow("quinielon", local("2026-11-08", "19:00"))?.session, "noche");
});

test("Kino Sunday and weekday publication times differ; Loto runs only Wednesday and Saturday", () => {
  assert.equal(publicationWindow("kino", local("2026-11-08", "15:55"))?.remainingMinutes, 15);
  assert.equal(publicationWindow("kino", local("2026-11-08", "16:10")), null);
  assert.equal(publicationWindow("kino", local("2026-11-09", "20:55"))?.remainingMinutes, 15);
  assert.equal(publicationWindow("loto", local("2026-11-11", "21:09"))?.remainingMinutes, 1);
  assert.equal(publicationWindow("loto", local("2026-11-08", "20:55")), null);
});

test("Loto generation stops at 17:00 DR even on a UTC host", () => {
  assert.equal(canGenerateLotoPortfolio("2026-11-11", local("2026-11-11", "16:59")), true);
  assert.equal(canGenerateLotoPortfolio("2026-11-11", local("2026-11-11", "17:00")), false);
  assert.equal(canGenerateLotoPortfolio("2026-11-11", local("2026-11-12", "08:00")), false);
  assert.equal(canGenerateLotoPortfolio("2026-11-12", local("2026-11-11", "08:00")), false);
});

test("documented days without a Kino draw do not demand a nonexistent winner", () => {
  assert.equal(publicationWindow("kino", local("2026-04-03", "20:55")), null);
  assert.equal(latestPublishedSlot("kino", local("2026-04-04", "08:37")).date, "2026-04-01");
  const plan = automationPlan("17 1 * * 0,2-6", local("2026-04-03", "21:17"));
  assert.ok(!plan.operations.some(op => op.expect === "kino-result"));
});

test("a delayed job retains its scheduled operation rather than branching on the actual hour", () => {
  const plan = automationPlan("47 16 * * *", local("2026-11-08", "13:05"));
  assert.equal(plan.window.kind, "dia");
  assert.equal(plan.operations[0].session, "dia");
  assert.equal(plan.date, "2026-11-08");
  assert.equal(automationPlan("17 16 * * *", local("2026-11-08", "16:00")).expired, false);
  assert.ok(automationPlan("37 14 * * *", local("2026-11-08", "12:10")).operations.some(op => op.expect === "saved-state" && op.session === "dia"));
});

test("UTC midnight still targets the Dominican draw date and Sunday does not update Loto", () => {
  const saturday = automationPlan("17 1 * * 0,2-6", new Date("2026-11-08T01:40:00Z"));
  assert.equal(saturday.date, "2026-11-07");
  assert.ok(saturday.operations.some(op => op.expect === "loto-result"));
  const sunday = automationPlan("17 20 * * 0", local("2026-11-08", "16:20"));
  assert.ok(!sunday.operations.some(op => op.expect === "loto-result"));
});

test("workflow and planner match, with exactly fourteen scheduled runs per Dominican day", () => {
  const workflow = readFileSync(new URL("../.github/workflows/prepare-portfolios.yml", import.meta.url), "utf8");
  const crons = [...workflow.matchAll(/- cron: "([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(crons, automationWindows.map(window => window.cron));
  const counts = new Map<string, number>();
  for (let day = 0; day < 9; day++) {
    const date = new Date(Date.UTC(2026, 10, 8 + day));
    for (const window of automationWindows) {
      const [minute, hour, , , weekday] = window.cron.split(" ");
      if (weekday !== "*" && ![...weekday.split(",").flatMap(part => part.includes("-") ? Array.from({length: Number(part.split("-")[1])-Number(part.split("-")[0])+1}, (_, i) => Number(part.split("-")[0])+i) : [Number(part)])].includes(date.getUTCDay())) continue;
      const instant = new Date(date); instant.setUTCHours(Number(hour), Number(minute));
      const key = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Santo_Domingo"}).format(instant);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  for (let day = 8; day <= 14; day++) assert.equal(counts.get(`2026-11-${String(day).padStart(2,"0")}`), 14);
});

test("a provisional result or wrong-date portfolio does not count as success", () => {
  const operation = automationPlan("17 16 * * *", local("2026-11-08", "12:17")).operations[0];
  assert.equal(operationReady(operation, {results:[{date:"2026-11-08",session:"dia",verification:"provisional"}]}), false);
  assert.equal(operationReady(operation, {results:[{date:"2026-11-08",session:"dia",verification:"confirmed"}]}), true);
  const portfolio = automationPlan("37 12 * * *", local("2026-11-08", "08:37")).operations.find(op => op.expect === "portfolio")!;
  assert.equal(operationReady(portfolio, {current:{targetDate:"2026-11-07",plays:[{}]}}), false);
  const loto = automationPlan("37 12 * * *", local("2026-11-08", "08:37")).operations.find(op => op.expect === "loto-portfolio")!;
  const payload = { current: {targetDate:loto.date,plays:Array(30).fill({})} };
  assert.equal(operationReady(loto, payload), true);
  assert.equal(operationReady(loto, {current: {...payload.current, plays: Array(29).fill({})}}), false);
});

test("pending publication remains pending even on the last attempt", async () => {
  let calls = 0;
  const request = (async () => { calls++; return Response.json({ok:true, results:[]}); }) as typeof fetch;
  const early = await runAutomation({cron:"17 16 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-08","12:17"),request});
  assert.equal(early.failed,false); assert.equal(early.report[0].state,"pending");
  const final = await runAutomation({cron:"17 17 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-08","13:17"),request});
  assert.equal(final.failed,false); assert.equal(final.report[0].state,"pending"); assert.equal(calls,2);
});

test("a failed operation does not stop preparation of other products", async () => {
  let calls = 0;
  const request = (async () => { calls++; return Response.json({error:"fuente no disponible"},{status:502}); }) as typeof fetch;
  const result = await runAutomation({cron:"37 12 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-08","08:37"),request});
  assert.equal(result.failed,true); assert.equal(calls,6); assert.equal(result.report.length,6);
});

test("a preparation window that arrives after the draw is reported, never silently successful", async () => {
  const request = (async () => Response.json({ok:true,results:[]})) as typeof fetch;
  const result = await runAutomation({cron:"37 14 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-08","12:10"),request});
  assert.ok(result.report.some(item => item.label === "Reparto dia" && item.state === "failed"));
});

test("observed four-hour delays still recover the original Quinielón day result", async () => {
  for (const [cron, time] of [["17 16 * * *", "16:41"], ["47 16 * * *", "16:58"]]) {
    const request = (async (url, init) => {
      assert.equal(new URL(String(url)).pathname, "/api/la-primera/update");
      assert.equal(new URL(String(url)).searchParams.get("date"), "2026-11-14");
      assert.equal(init?.method, "POST");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fixture-worker-token-with-32-characters");
      return Response.json({results:[{date:"2026-11-14",session:"dia",verification:"confirmed"}]});
    }) as typeof fetch;
    const result = await runAutomation({cron,appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-14",time),request});
    assert.equal(result.failed,false);
    assert.equal(result.report[0].state,"ready");
  }
});

test("observed late night trigger verifies the closed assignment without POST or false failure", async () => {
  for (const ready of [true, false]) {
    const calls: string[] = [];
    const request = (async (url, init) => {
      const target = new URL(String(url));
      calls.push(target.pathname);
      assert.equal(target.pathname, "/api/automation/status");
      assert.equal(target.searchParams.get("kind"), "assignment");
      assert.equal(target.searchParams.get("date"), "2026-11-18");
      assert.equal(target.searchParams.get("session"), "noche");
      assert.equal(init?.method, "GET");
      return Response.json({ready,date:"2026-11-18",session:"noche"});
    }) as typeof fetch;
    const result = await runAutomation({cron:"37 21 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:new Date("2026-11-19T02:45:42Z"),request});
    assert.equal(result.failed,!ready);
    assert.equal(calls.length,1);
  }
});

test("night retries reuse a saved assignment and never regenerate it", async () => {
  for (const [cron,time] of [["37 17 * * *","13:37"],["37 19 * * *","15:37"],["37 21 * * *","17:37"]]) {
    let calls=0;
    const request = (async (url,init) => {
      calls++;
      assert.equal(new URL(String(url)).pathname,"/api/automation/status");
      assert.equal(init?.body,undefined);
      return Response.json({ready:true,date:"2026-11-19",session:"noche"});
    }) as typeof fetch;
    const result = await runAutomation({cron,appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-19",time),request});
    assert.equal(result.failed,false);
    assert.equal(calls,1);
  }
});

test("crossing the deadline during the preflight never generates the following session", async () => {
  let clockCalls=0, calls=0;
  const request = (async (url,init) => {
    calls++;
    assert.equal(new URL(String(url)).pathname,"/api/automation/status");
    assert.equal(init?.body,undefined);
    return Response.json({ready:false,date:"2026-11-19",session:"noche"});
  }) as typeof fetch;
  const result = await runAutomation({cron:"37 21 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",request,
    clock:()=>local("2026-11-19",clockCalls++ === 0 ? "18:59" : "19:00")});
  assert.equal(result.failed,true);
  assert.equal(calls,2);
});

test("a missing open assignment is generated only after a successful storage check", async () => {
  const methods: string[]=[];
  const request = (async (url,init) => {
    const path = new URL(String(url)).pathname;
    methods.push(init?.method ?? "GET");
    if (path === "/api/automation/status") return Response.json({ready:false,date:"2026-11-19",session:"noche"});
    assert.equal(path,"/api/quinielon/distributor");
    assert.deepEqual(JSON.parse(String(init?.body)),{session:"noche"});
    return Response.json({date:"2026-11-19",session:"noche",investors:[[],[],[],[]]});
  }) as typeof fetch;
  const result=await runAutomation({cron:"37 17 * * *",appUrl:"http://127.0.0.1:3000",writeToken:"fixture-worker-token-with-32-characters",now:local("2026-11-19","13:37"),request});
  assert.equal(result.failed,false);
  assert.deepEqual(methods,["GET","POST"]);
});


test("index publication uses the local worker and reports publication failures", async () => {
  let calls = 0;
  const request = (async (url, init) => {
    calls++;
    assert.equal(String(url), "http://127.0.0.1:3000/api/automation/publish");
    assert.equal(init?.method, "POST");
    return Response.json({ ok: true });
  }) as typeof fetch;
  await publishAutomationViews("http://127.0.0.1:3000", request, "fixture-worker-token-with-32-characters");
  assert.equal(calls, 1);
  await assert.rejects(publishAutomationViews("https://example.test", request));
  await assert.rejects(publishAutomationViews("http://127.0.0.1:3000", (async () => Response.json({error:"storage unavailable"},{status:503})) as typeof fetch, "fixture-worker-token-with-32-characters"), /storage unavailable/);
});

test("recuperación prepara Noche sin usar el provisional de Día y evita repetir escrituras", async () => {
  const date = "2026-12-23";
  const writes:string[] = [];
  let confirmed = false, assigned = false;
  const request:typeof fetch = async (input,init) => {
    const url = new URL(String(input));
    const params = Object.fromEntries(url.searchParams);
    if (init?.method !== "POST") {
      const ready = params.kind === "assignment" ? assigned :
        params.date !== date || params.session !== "dia" || confirmed;
      return Response.json({...params,ready});
    }
    writes.push(url.pathname);
    if (url.pathname.includes("update")) return Response.json({results:[{date,session:"dia",verification:confirmed?"official":"provisional"}]});
    assigned = true;
    return Response.json({date,session:"noche",investors:[1,2,3,4]});
  };
  const run = () => runAutomation({cron:"17 16 * * *",recover:true,now:local(date,"12:17"),appUrl:"http://localhost",request,writeToken:"fixture-worker-token-with-32-characters"});
  assert.equal((await run()).failed,false);
  assert.deepEqual(writes,["/api/la-primera/update","/api/quinielon/distributor"]);
  confirmed = true;
  assert.equal((await run()).failed,false);
  assert.equal((await run()).failed,false);
  assert.deepEqual(writes,["/api/la-primera/update","/api/quinielon/distributor"]);
});

test("recuperación respeta 48 horas, publicación dominical y retrasos al cambiar de día", () => {
  const plan = recoveryPlan("17 20 * * 0",local("2026-12-20","16:17"));
  assert.deepEqual(plan.operations.filter(o=>o.expect==="kino-result").map(o=>o.date),["2026-12-18","2026-12-19","2026-12-20"]);
  assert.deepEqual(plan.operations.filter(o=>o.expect==="quinielon-result").map(o=>o.session),["noche","dia","noche","dia"]);
  assert.equal(plan.operations.filter(o=>o.expect==="loto-result").length,1);
  const late = recoveryPlan("17 2 * * 0,2-6", local("2026-12-24","04:46"));
  assert.equal(late.delayMinutes,389);
  assert.ok(late.expired && late.operations.every(o=>o.expect==="saved-state"));
});

test("Christmas closures skip only canceled slots including late retries and resume on the 26th",async()=>{
  const {kinoExpectedDate,kinoTargetDate}=await import("../lib/super-kino-clock.ts");
  const {previousSlot,followingSlot,selectedAssignmentSlot}=await import("../lib/quinielon-distributor.ts");
  const {quinielonResultsSchema,storedQuinielonSchema}=await import("../lib/validation.ts");
  const day={date:"2026-12-24",session:"dia" as const};
  const next={date:"2026-12-25",session:"dia" as const};
  assert.deepEqual(followingSlot(day),next);
  assert.deepEqual(previousSlot(next),day);
  assert.deepEqual(selectedAssignmentSlot("auto",local(day.date,"12:30")),next);
  assert.deepEqual(selectedAssignmentSlot("noche",local(day.date,"09:00")),{...next,session:"noche"});
  const rows=[{...day,number:46,verification:"confirmed"},{...day,session:"noche",number:31,verification:"provisional"}];
  assert.equal(storedQuinielonSchema.parse(rows).length,2);
  assert.deepEqual(quinielonResultsSchema.parse(rows),[rows[0]]);
  for(const date of [day.date,next.date]){
    const now=local(date,"22:17");
    assert.equal(kinoExpectedDate(now),"2026-12-23");
    assert.equal(kinoTargetDate(now),"2026-12-26");
    assert.equal(automationPlan("17 2 * * 0,2-6",now).operations.length,0);
    for(const op of recoveryPlan("17 2 * * 0,2-6",now).operations){
      assert.ok(!(op.expect==="kino-result" && op.date>=day.date));
      assert.ok(!(op.date===day.date && op.session==="noche"));
    }
  }
  assert.equal(automationPlan("17 0 * * *",local(day.date,"20:17")).operations.length,0);
  assert.equal(automationPlan("37 17 * * *",local(day.date,"13:37")).operations.length,0);
  const morning=recoveryPlan("37 12 * * *",local(next.date,"08:37")).operations;
  assert.ok(morning.some(op=>op.date===day.date&&op.session==="dia"));
  assert.ok(morning.some(op=>op.date===next.date&&op.expect==="assignment"));
  assert.ok(!morning.some(op=>op.date===day.date&&op.session==="noche"));
  assert.ok(automationPlan("37 12 * * *",local("2026-12-26","08:37")).operations.some(op=>op.expect==="portfolio"&&op.date==="2026-12-26"));
  for(const date of ["2026-12-31","2027-01-01"]) assert.equal(kinoTargetDate(local(date,"08:00")),date);
});

test("New Year recovery prepares open Kino and night assignment despite both missing December results", async () => {
  const date = "2027-01-01";
  const writes: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const params = Object.fromEntries(url.searchParams);
    if (init?.method !== "POST") {
      const missing = params.date === "2026-12-31" && (params.kind === "kino-result" || params.session === "noche");
      return Response.json({...params, ready: !missing && params.kind.endsWith("-result")});
    }
    if (url.pathname.endsWith("/update")) return Response.json({ results: [], calendarEvidence:"official" });
    writes.push(url.pathname);
    if (url.pathname.endsWith("/distributor")) return Response.json({date,session:"noche",investors:[1,2,3,4]});
    return Response.json({current:{targetDate:date,plays:[{}]}});
  };
  const result = await runAutomation({cron:"47 16 * * *", recover:true, now:local(date,"12:57"),
    appUrl:"http://localhost",request,writeToken:"fixture-worker-token-with-32-characters"});
  assert.equal(result.failed,false);
  assert.equal(result.report.filter(row=>row.state==="pending").length,2);
  assert.deepEqual(result.absences,{"kino-2026-12-31":"official","quinielon-2026-12-31-noche":"official"});
  assert.deepEqual(writes,["/api/super-kino/portfolio","/api/quinielon/distributor"]);
  assert.ok(!recoveryPlan("17 0 * * *",local(date,"20:55")).operations.some(op=>op.expect==="portfolio"));
});

test("Kino follow-up with no winner yet remains pending, while invalid responses fail", async () => {
  for (const valid of [true,false]) {
    const request:typeof fetch = async input => new URL(String(input)).pathname.endsWith("/update")
      ? Response.json(valid ? {results:[]} : {}) : Response.json({waitingForResult:true,current:null});
    const result = await runAutomation({cron:"17 2 * * 0,2-6",now:local("2027-01-01","22:17"),
      appUrl:"http://localhost",request,writeToken:"fixture-worker-token-with-32-characters"});
    assert.equal(result.failed,!valid);
    assert.equal(result.report.at(-1)?.state,"pending");
  }
});

test("calendar inference requires a checked source and the final Dominican window",async()=>{
  const {absenceAfterCheck}=await import("../lib/calendar-absence.ts");
  const date="2027-01-02";
  for (const product of ["kino","loto"] as const) {
    assert.equal(absenceAfterCheck(product,date,undefined,local(date,"22:16"),"official"),undefined);
    assert.equal(absenceAfterCheck(product,date,undefined,local(date,"22:17"),undefined),undefined);
    assert.equal(absenceAfterCheck(product,date,undefined,local(date,"22:17"),"archives")?.key,product+"-"+date);
  }
  assert.equal(absenceAfterCheck("quinielon",date,"dia",local(date,"13:16"),"official"),undefined);
  assert.equal(absenceAfterCheck("quinielon",date,"dia",local(date,"13:17"),"official")?.key,"quinielon-"+date+"-dia");
  assert.equal(absenceAfterCheck("quinielon",date,"noche",local(date,"13:17"),"official"),undefined);
  assert.equal(absenceAfterCheck("kino","2027-01-03",undefined,local("2027-01-03","17:17"),"official")?.key,"kino-2027-01-03");
});

test("LEIDSA Kino parser respects Dominican date and rejects a challenge page",async()=>{
  const {parseOfficialKino}=await import("../lib/remote-super-kino.ts");
  const details={drawTimestamp:"2027-01-01T01:00:00Z",drawnValues:Array.from({length:20},(_,i)=>i+1)};
  assert.equal(parseOfficialKino(JSON.stringify({slug:"leidsa-kinotv",previousDrawDetails:details}))[0].date,"2026-12-31");
  assert.throws(()=>parseOfficialKino("<title>Just a moment...</title>"));
});
