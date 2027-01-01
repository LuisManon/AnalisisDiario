import { absencePath, absenceSchema, quinielonHistorySlots } from "../calendar-absence";
import { isReadOnlyDeployment } from "../deployment-mode.ts";
import { readDataFile } from "../data-file-store";
import { withLocalDataLock, compareAndSwapLocalDataFile } from "../local-data-store";
import { workerWriteDenial } from "../write-access";
import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { readLaPrimeraResults } from "../data";
import { buildLaPrimeraFrequencyRanking } from "../la-primera";
import { buildQuinielonV2Rankings } from "../quinielon-rankings";
import { assignmentDeadline, projectedAssignmentTier, winnerRotationContext, validateAssignment, investorWinnerStartDate, resolveInvestorWinner, rotateBlocks, blockRotationVersion, smartDistributionVersion, distribute, selectedAssignmentSlot, followingSlot, numberDelayBadge, shiftDate, type Assignment, type AssignmentNumber } from "../quinielon-distributor";
import { isGitHubDataStoreEnabled, readGitHubJsonFile, readGitHubBranchRevision, writeGitHubAssignment } from "../github-data-store";
export const runtime = "nodejs";
const file = (slot: { date: string; session: string }) => `data/quinielon-assignments/${slot.date}-${slot.session}.json`;
async function read(slot: {date:string;session:string}): Promise<Assignment | null> {
  if (isGitHubDataStoreEnabled()) { const raw = await readGitHubJsonFile(file(slot)); return raw ? JSON.parse(raw) : null; }
  try { return JSON.parse(await fs.readFile(path.join(process.cwd(),file(slot)),"utf8")); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; throw e; }
}
let pending = Promise.resolve();
export async function handleQuinielonPost(request: Request) {
  const denial = workerWriteDenial(request); if (denial) return denial;
  try {
    return isGitHubDataStoreEnabled() ? await prepare(request) : await withLocalDataLock(process.cwd(), "data/quinielon-assignments/allocation", () => prepare(request));
  } catch { return NextResponse.json({ error: "Otro trabajador está preparando el reparto o el almacenamiento no está disponible." }, { status: 409 }); }
}
async function prepare(request: Request) {
  const body = await request.json().catch(() => null);
  if (body?.smart !== undefined && typeof body.smart !== "boolean") return NextResponse.json({error:"Modo inválido"},{status:400});
  if (body?.session !== undefined && !["auto", "dia", "noche"].includes(body.session)) return NextResponse.json({error:"Tanda inválida"},{status:400});
  // Serialize same-process requests so two tabs cannot generate different histories concurrently.
  const previous = pending; let release!: () => void;
  pending = new Promise<void>(resolve => { release = resolve; });
  await previous;
  try {
    const revision = isGitHubDataStoreEnabled() ? await readGitHubBranchRevision() : null;
    const slot = selectedAssignmentSlot(body?.session ?? "auto");
    const existingRaw = await readDataFile(file(slot), true);
    const existing: Assignment | null = existingRaw === null ? null : JSON.parse(existingRaw);
    if (isReadOnlyDeployment()) {
      if (!existing) return NextResponse.json({ error: "El reparto todavía no está guardado. Se preparará en la próxima ventana automática." }, { status: 409 });
      if (body?.smart !== undefined && body.smart !== existing.smart) return NextResponse.json({ error: "El reparto guardado conserva su modo de generación." }, { status: 409 });
      const error = validateAssignment(existing);
      if (error) throw new Error(`Reparto pendiente de revisión: ${error}.`);
      return NextResponse.json(existing);
    }
    const results = (await readLaPrimeraResults()).filter(d => d.date < slot.date || (d.date === slot.date && slot.session === "noche" && d.session === "dia"));
    if (!results.length) throw new Error("No hay resultados disponibles para construir el reparto.");
    const rawAbsences = await readDataFile("data/"+absencePath,true);
    const {first,second,source:prior,skippedDates,omittedTurns} = quinielonHistorySlots(slot,results,absenceSchema.parse(JSON.parse(rawAbsences ?? "{}")));
    const history = (await Promise.all([read(first), read(second)])).filter((a): a is Assignment => Boolean(a));
    const smart = body?.smart ?? existing?.smart ?? history[0]?.smart ?? false;
    const sourceDraw = results.find(d => d.date === prior.date && d.session === slot.session);
    const source = smart && sourceDraw ? history.find(a => a.date === prior.date && a.session === slot.session) ?? await read(prior) : null;
    const rankings = buildQuinielonV2Rankings(results)[slot.session];
    const d = new Date(`${slot.date}T00:00:00Z`); const monday = shiftDate(slot.date,-((d.getUTCDay()+6)%7));
    const pool: AssignmentNumber[] = (["casa","respaldo"] as const).flatMap(source => (source === "casa" ? rankings.nosotros : rankings.inversionistas).map(item => {
      return { number:item.number, source, badge: numberDelayBadge(results,item.number,slot), winner: results.some(draw => draw.session === slot.session && draw.number === item.number && draw.date >= monday) };
    }));
    const strength = new Map(buildLaPrimeraFrequencyRanking(results.filter(draw => draw.session === slot.session)).map((item, index) => [item.number, index]));
    const eligibleCandidates = smart ? pool.filter(n => !n.badge).sort((a,b) => strength.get(a.number)! - strength.get(b.number)!) : pool;
    const priorWinner = sourceDraw && source?.investors.flat().find(item => item.number === sourceDraw.number);
    const protectedWinner = smart && (priorWinner?.tier === "hot" || priorWinner?.tier === "intermediate")
      ? eligibleCandidates.find(item => item.number === sourceDraw!.number)
      : undefined;
    const eligible = smart
      ? protectedWinner && !eligibleCandidates.slice(0,48).some(item => item.number === protectedWinner.number)
        ? [...eligibleCandidates.slice(0,47),protectedWinner]
        : eligibleCandidates.slice(0,48)
      : eligibleCandidates;
    const rotation = smart ? winnerRotationContext(slot, source, sourceDraw, sourceDraw ? projectedAssignmentTier(eligible,sourceDraw.number) : undefined, skippedDates) : undefined;
    const rotationKey = rotation ? `${rotation.draw.date}:${rotation.draw.session}:${rotation.draw.number}` : "";
    const savedRotationKey = existing?.winnerRotation ? `${existing.winnerRotation.sourceDate}:${existing.winnerRotation.session}:${existing.winnerRotation.winner}` : "";
    if (existing && existing.smart === smart && existing.algorithmVersion === (smart ? smartDistributionVersion : blockRotationVersion) && rotationKey === savedRotationKey) {
      const error = validateAssignment(existing);
      if(error) throw new Error(`Reparto pendiente de revisión: ${error}.`);
      return NextResponse.json(existing);
    }
    // A later draw may already have been prepared from the selector. Protect it too.
    const n1 = followingSlot(slot), n2 = followingSlot(n1);
    const future = smart ? (await Promise.all([read(n1), read(n2)])).filter((a): a is Assignment => Boolean(a)) : [];
    const allocation = smart ? distribute(eligible,[...history,...future],true,`${slot.date}-${slot.session}`,rotation) : rotateBlocks(pool,slot,omittedTurns);
    const assignment: Assignment = {...slot, roster: [...rankings.nosotros.map(item=>({number:item.number,group:"nosotros" as const,badge:numberDelayBadge(results,item.number,slot)})),...rankings.inversionistas.map(item=>({number:item.number,group:"inversionistas" as const,badge:numberDelayBadge(results,item.number,slot)})),...rankings.banca.map(item=>({number:item.number,group:"banca" as const,badge:numberDelayBadge(results,item.number,slot)}))], smart, ...allocation, excluded:pool.length-eligible.length, priorCount:history.length, createdAt:new Date().toISOString()};
    const validationError=validateAssignment(assignment);
    if(validationError) throw new Error(`No se guardó el reparto: ${validationError}.`);
    if(Date.now() >= assignmentDeadline(slot)) throw new Error("La tanda cerró mientras se preparaba el reparto. Actualiza para cargar la próxima.");
    const content = JSON.stringify(assignment,null,2)+"\n";
    if (isGitHubDataStoreEnabled()) await writeGitHubAssignment(file(slot),content,revision!,`Save Quinielon assignment ${slot.date} ${slot.session}`);
    else await compareAndSwapLocalDataFile(process.cwd(), file(slot), content, existingRaw);
    return NextResponse.json(assignment);
  } catch(e) { return NextResponse.json({error:e instanceof Error ? e.message : "No se pudo guardar el reparto."},{status:409}); }
  finally { release(); }
}

export async function handleQuinielonGet(request: Request) {
  const params = new URL(request.url).searchParams;
  if (!params.has("week")) {
    const session = params.get("session") ?? "auto";
    if (!["auto", "dia", "noche"].includes(session)) return NextResponse.json({ error: "Tanda inválida" }, { status: 400 });
    try {
      const saved = await read(selectedAssignmentSlot(session as "auto" | "dia" | "noche"));
      if (!saved) return NextResponse.json({ error: "El reparto todavía no está guardado; espera la próxima ventana automática." }, { status: 409 });
      const error = validateAssignment(saved); if (error) throw new Error(error);
      return NextResponse.json(saved, { headers: { "Cache-Control": "no-store" } });
    } catch { return NextResponse.json({ error: "No se pudo leer el reparto guardado." }, { status: 503 }); }
  }
  const start = params.get("week") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(Date.parse(`${start}T00:00:00Z`)) || new Date(`${start}T00:00:00Z`).toISOString().slice(0,10) !== start) return NextResponse.json({error:"Semana inválida"},{status:400});
  try {
    const end = shiftDate(start,6);
    const results = await readLaPrimeraResults();
    const draws = results.filter(draw => draw.date >= start && draw.date <= end && draw.date >= investorWinnerStartDate);
    const winners = await Promise.all(draws.map(async draw => [`${draw.date}-${draw.session}`, resolveInvestorWinner(draw,await read(draw),results)]));
    return NextResponse.json({winners:Object.fromEntries(winners)}, {headers:{"Cache-Control":"no-store"}});
  } catch { return NextResponse.json({error:"No se pudieron consultar los inversionistas ganadores."},{status:503}); }
}
