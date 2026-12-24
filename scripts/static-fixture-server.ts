import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

// Test infrastructure only: real exported assets and isolated, read-only JSON fixtures.
const [fixture, output] = process.argv.slice(2);
if (!fixture || !output || !await fs.readFile(path.join(fixture, ".e2e-fixture"), "utf8")) throw new Error("Falta el fixture aislado.");
const types: Record<string,string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const server = http.createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method ?? "")) { response.writeHead(405); response.end(); return; }
  const url = new URL(request.url ?? "/", "http://127.0.0.1:3185");
  const root = url.pathname.startsWith("/data/") ? fixture : output;
  let filename: string;
  try { filename = path.resolve(root, `.${decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)}`); }
  catch { response.writeHead(400); response.end(); return; }
  if (!filename.startsWith(path.resolve(root) + path.sep)) { response.writeHead(403); response.end(); return; }
  try {
    const body = await fs.readFile(filename);
    response.writeHead(200, { "Content-Type": types[path.extname(filename)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch { response.writeHead(404); response.end(); }
});
server.listen(3185, "127.0.0.1");
process.on("SIGTERM", () => server.close());
process.on("SIGINT", () => server.close());
