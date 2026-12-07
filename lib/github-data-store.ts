import { isReadOnlyDeployment } from "./deployment-mode.ts";
import { assertWritesEnabled } from "./write-access.ts";
import { StorageConflictError } from "./storage-conflict.ts";
import { createReadCache } from "./read-cache.ts";

const hostedReads = createReadCache<string | null>(60_000);

const githubApiBase = "https://api.github.com";

type GitHubContentResponse = {
  content?: string;
  encoding?: string;
  sha?: string;
};

function getConfig() {
  const token = process.env.GITHUB_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY;
  const branch = process.env.GITHUB_BRANCH ?? "main";

  if (!repository || (!token && !isReadOnlyDeployment())) return null;
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error("Repositorio de datos inválido.");

  return {
    branch,
    committerEmail: process.env.GITHUB_COMMITTER_EMAIL ?? "actions@github.com",
    committerName: process.env.GITHUB_COMMITTER_NAME ?? "Analisis Diario",
    repository,
    token: token ?? ""
  };
}

export function isGitHubDataStoreEnabled() {
  return Boolean(getConfig());
}

function getHeaders(token: string) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "AnalisisDiario/1.0",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

function toBase64(value: string) {
  return Buffer.from(value, "utf8").toString("base64");
}

function fromBase64(value: string) {
  return Buffer.from(value.replace(/\n/g, ""), "base64").toString("utf8");
}

export async function readGitHubJsonFile(filePath: string, fresh = false) {
  const config = getConfig();
  if (!config) return null;
  if (fresh || !isReadOnlyDeployment()) return readGitHubJsonFileUncached(filePath);
  return hostedReads.read(`${config.repository}:${config.branch}:${filePath}`, () => readGitHubJsonFileUncached(filePath));
}

async function readGitHubJsonFileUncached(filePath: string) {
  const config = getConfig();
  if (!config) return null;

  if (!config.token) {
    if (!filePath.startsWith("data/")) throw new Error("El lector público solo admite datos operativos publicados.");
    const url = new URL(`https://raw.githubusercontent.com/${config.repository}/${encodeURIComponent(config.branch)}/${encodedPath(filePath)}`);
    url.searchParams.set("reader", String(Math.floor(Date.now() / 60_000)));
    const response = await fetch(url, { cache: "no-store", redirect: "error", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub público no pudo leer ${filePath}: HTTP ${response.status}.`);
    return response.text();
  }
  const url = `${githubApiBase}/repos/${config.repository}/contents/${encodedPath(filePath)}?ref=${encodeURIComponent(config.branch)}`;
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    headers: getHeaders(config.token),
    signal: AbortSignal.timeout(20_000)
  });

  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub no pudo leer ${filePath}: HTTP ${response.status}.`);

  const payload = (await response.json()) as GitHubContentResponse;
  if (payload.encoding !== "base64" || !payload.content) {
    throw new Error(`GitHub devolvio un formato inesperado para ${filePath}.`);
  }

  return fromBase64(payload.content);
}

export async function writeGitHubJsonFile(filePath: string, content: string, commitMessage: string, expectedContent: string | null) {
  await writeGitHubSnapshot(filePath, content, expectedContent, commitMessage);
  return true;
}
function encodedPath(file: string) {
  if (file.split("/").some(part => !part || part === "." || part === "..") || file.includes("\\")) throw new Error("Ruta GitHub inválida.");
  return file.split("/").map(encodeURIComponent).join("/");
}

// Snapshot writes must compare against the version read by the caller, across server instances.
export async function writeGitHubSnapshot(filePath: string, content: string, expectedContent: string | null, commitMessage: string) {
  assertWritesEnabled();
  const config = getConfig();
  if (!config) throw new Error("El almacenamiento compartido no está configurado.");
  const url = `${githubApiBase}/repos/${config.repository}/contents/${encodedPath(filePath)}`;
  const current = await fetch(`${url}?ref=${encodeURIComponent(config.branch)}`, { cache: "no-store", redirect: "error", headers: getHeaders(config.token), signal: AbortSignal.timeout(20_000) });
  if (!current.ok && current.status !== 404) throw new Error("No se pudo comprobar el reparto guardado.");
  const payload: GitHubContentResponse | null = current.status === 404 ? null : await current.json();
  if (payload && (payload.encoding !== "base64" || typeof payload.content !== "string" || !payload.sha)) throw new Error("Formato GitHub inválido.");
  const raw = payload ? fromBase64(payload.content!) : null;
  if (raw === content) return;
  if (raw !== expectedContent) throw new StorageConflictError();
  const response = await fetch(url, { method: "PUT", cache: "no-store", redirect: "error", headers: getHeaders(config.token), signal: AbortSignal.timeout(20_000), body: JSON.stringify({
    branch: config.branch, committer: { email: config.committerEmail, name: config.committerName },
    content: toBase64(content), message: commitMessage, ...(payload?.sha ? {sha:payload.sha} : {})
  }) });
  if (response.status === 409 || response.status === 422) throw new StorageConflictError();
  if (!response.ok) throw new Error("No se pudo guardar el reparto o fue actualizado en otra sesión. Pulsa Reintentar.");
  hostedReads.clear();
}

async function gitRequest(endpoint: string, method = "GET", body?: unknown) {
  const config = getConfig();
  if (!config?.token) throw new Error("La operación Git requiere un trabajador con credenciales.");
  const response = await fetch(`${githubApiBase}/repos/${config.repository}/git/${endpoint}`, {
    method, headers: getHeaders(config.token), redirect: "error", cache: "no-store",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20_000)
  });
  if ([409, 422].includes(response.status)) throw new StorageConflictError();
  if (!response.ok) throw new Error(`GitHub rechazó la transacción: HTTP ${response.status}.`);
  return response.json();
}
export async function readGitHubBranchRevision(): Promise<string> {
  const config = getConfig();
  if (!config?.token) throw new Error("La operación Git requiere un trabajador con credenciales.");
  const payload = await gitRequest(`ref/heads/${encodeURIComponent(config.branch)}`);
  if (typeof payload.object?.sha !== "string") throw new Error("Referencia GitHub inválida.");
  return payload.object.sha;
}
/** The entire branch revision protects the multi-file assignment context. Never force a ref update. */
export async function writeGitHubAssignment(file: string, content: string, revision: string, message: string) {
  assertWritesEnabled(); encodedPath(file);
  const config = getConfig();
  if (!config?.token) throw new Error("La operación Git requiere un trabajador con credenciales.");
  const base = await gitRequest(`commits/${encodeURIComponent(revision)}`);
  if (typeof base.tree?.sha !== "string") throw new Error("Árbol GitHub inválido.");
  const tree = await gitRequest("trees", "POST", { base_tree: base.tree.sha, tree: [{ path: file, mode: "100644", type: "blob", content }] });
  if (typeof tree.sha !== "string") throw new Error("Árbol GitHub inválido.");
  const commit = await gitRequest("commits", "POST", { message, tree: tree.sha, parents: [revision], committer: { name: config.committerName, email: config.committerEmail } });
  if (typeof commit.sha !== "string") throw new Error("Commit GitHub inválido.");
  await gitRequest(`refs/heads/${encodeURIComponent(config.branch)}`, "PATCH", { sha: commit.sha, force: false });
  hostedReads.clear();
}
