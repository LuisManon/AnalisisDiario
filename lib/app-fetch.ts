/** The worker keeps its HTTP APIs; a static build reads only public JSON. */
export async function appFetch(input: string, init?: RequestInit): Promise<Response> {
  const base = process.env.NEXT_PUBLIC_STATIC_DATA_BASE;
  if (!base) return fetch(input, init);
  reader ??= import("./static-reader.ts").then(module => module.createStaticReader(base));
  return (await reader)(input, init);
}
let reader: Promise<(input: string, init?: RequestInit) => Promise<Response>> | undefined;
