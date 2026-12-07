export type AgentAction = "inspect" | "verify-local" | "propose-local" | "production-write" | "publish" | "deploy" | "merge";
export type AgentEvidence = { fingerprint: string; createdAt: string; checks: Record<string,boolean>; independentReview: boolean; sourceUnchanged?: boolean };
export function assessAutonomy(action: string, changed: string[], evidence: AgentEvidence | null, fingerprint: string, now = new Date()) {
  const deny = (reason: string) => ({ allowed: false, level: 0, reason });
  if (action === "inspect") return {allowed:true,level:0,reason:"Lectura sin efectos externos."};
  if (action === "verify-local") return {allowed:true,level:1,reason:"Solo comandos de verificación enumerados y ambiente sin credenciales."};
  if (action !== "propose-local") return deny("Producción, publicación, despliegue y merge requieren autorización externa; este motor no los habilita.");
  if (changed.some(file => !/^(?:docs\/|components\/)/.test(file) || file.split("/").includes("..") || file.includes("\\"))) return deny("El alcance incluye rutas críticas o no habilitadas para propuesta autónoma.");
  if (!evidence || evidence.sourceUnchanged !== true || evidence.fingerprint !== fingerprint) return deny("La evidencia no corresponde al estado actual.");
  const age = now.getTime()-Date.parse(evidence.createdAt);
  if (!Number.isFinite(age) || age<0 || age>60*60_000) return deny("Evidencia vencida o futura.");
  const required=["lint","architecture","docs","data","unit","build","types","evals",...(changed.some(p=>p.startsWith("components/"))?["browser"]:[])];
  if (!required.every(check=>evidence.checks[check]===true) || evidence.independentReview !== true) return deny("Falta verificación completa o revisión independiente.");
  return {allowed:true,level:2,reason:"Propuesta local revisable; no aplica parches ni concede permisos de publicación."};
}
