/** Reader deployments never generate or persist records, regardless of write flags. */
export function isReadOnlyDeployment() {
  return process.env.ANALISIS_DEPLOYMENT_ROLE === "reader" || Boolean(process.env.VERCEL) || process.env.RENDER === "true" || process.env.NETLIFY === "true";
}
