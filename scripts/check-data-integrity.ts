import path from "node:path";
import { auditDataDirectory } from "../lib/data-audit.ts";

const result = await auditDataDirectory(path.join(process.cwd(), "data"));
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
