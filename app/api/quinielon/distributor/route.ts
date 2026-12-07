import { handleQuinielonGet, handleQuinielonPost } from "../../../../lib/server/quinielon-service";
import { workerWriteDenial } from "../../../../lib/write-access";
export const runtime = "nodejs";
export const GET = (request: Request) => handleQuinielonGet(request);
export function POST(request: Request) {
  const denial = workerWriteDenial(request); return denial ?? handleQuinielonPost(request);
}
