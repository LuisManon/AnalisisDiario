import ts from "typescript";
import path from "node:path";
import { createHash } from "node:crypto";
export type ArchitecturePolicy = { schemaVersion: number; experiments: string[]; rawWriteModules: Record<string,string>; pureModules: string[]; protectedAlgorithms: Record<string,Record<string,string>> };
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export function algorithmFingerprints(file: string, text: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const result: Record<string,string> = {module:hash(text)};
  for (const node of source.statements) {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) result[`function:${node.name.text}`] = hash(node.getText(source));
    if (ts.isVariableStatement(node)) for (const variable of node.declarationList.declarations) if (ts.isIdentifier(variable.name) && variable.initializer) result[`constant:${variable.name.text}`] = hash(variable.initializer.getText(source));
  }
  return result;
}
/** Static structural checks, not a sandbox for hostile JavaScript or a replacement for runtime guards. */
export function auditArchitecture(files: ReadonlyMap<string,string>, policy: ArchitecturePolicy) {
  const issues: string[] = [];
  for (const [file,text] of files) {
    if (!/\.(?:tsx?|mjs|cjs|js)$/.test(file) || file.startsWith("tests/")) continue;
    const source = ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
    const imports = new Map<string,string>();
    const edges: string[] = [];
    for (const node of source.statements) if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const name = node.moduleSpecifier.text; edges.push(name);
      const clause = node.importClause;
      if (clause?.name) imports.set(clause.name.text,name);
      if (clause?.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) imports.set(clause.namedBindings.name.text,name);
        else for (const binding of clause.namedBindings.elements) imports.set(binding.name.text,`${name}:${binding.propertyName?.text ?? binding.name.text}`);
      }
    }
    if (file.startsWith("components/") && edges.some(e => /^(node:|fs|child_process|next\/server)/.test(e) || /(?:data-file-store|github-data-store|local-data-store|server\/)/.test(e))) issues.push(`${file}: presentación importa infraestructura de servidor.`);
    if (policy.pureModules.includes(file) && edges.some(e => /^(node:fs|node:child_process|fs|next|react)/.test(e) || /(?:-store|server\/)/.test(e))) issues.push(`${file}: dominio puro depende de infraestructura.`);
    const rootName = (expression:ts.Expression):string => ts.isIdentifier(expression)?expression.text:ts.isPropertyAccessExpression(expression)||ts.isElementAccessExpression(expression)?rootName(expression.expression):"";
    for(const statement of source.statements)if(ts.isVariableStatement(statement))for(const decl of statement.declarationList.declarations)if(ts.isIdentifier(decl.name)&&decl.initializer&&ts.isCallExpression(decl.initializer)&&ts.isIdentifier(decl.initializer.expression)&&decl.initializer.expression.text==="require"&&decl.initializer.arguments[0]&&ts.isStringLiteral(decl.initializer.arguments[0]))imports.set(decl.name.text,decl.initializer.arguments[0].text);
    const mutating = /^(?:writeFile(?:Sync)?|appendFile(?:Sync)?|rename(?:Sync)?|unlink(?:Sync)?|rm(?:Sync)?|mkdir(?:Sync)?|copyFile(?:Sync)?|write(?:Sync)?|truncate(?:Sync)?|ftruncate(?:Sync)?|createWriteStream|link(?:Sync)?|symlink(?:Sync)?)$/;
    let hasWrite = false;
    let hasNetwork = false;
    const dangerousCalls = new Set(["getOrCreatePortfolio","getKinoPortfolio","syncKinoNeighborPortfolio","writeResults","writeKinoResults","writeLaPrimeraResults","publishPortfolioIndexes","fetchRemoteResults","fetchLatestKinoResults","fetchLaPrimeraResultsSince"]);
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node)) {
        const call = node.expression;
        const name = ts.isPropertyAccessExpression(call) ? call.name.text : ts.isElementAccessExpression(call) && call.argumentExpression && ts.isStringLiteral(call.argumentExpression) ? call.argumentExpression.text : ts.isIdentifier(call) ? (imports.get(call.text)?.split(":").at(-1) ?? call.text) : "";
        const fsCall = /^(?:node:)?fs(?:\/promises)?(?::|$)/.test(imports.get(rootName(call)) ?? "");
        if (mutating.test(name) && (name!=="write" && name!=="writeSync" || fsCall) && !/^process\.(?:stdout|stderr)\./.test(call.getText(source))) hasWrite = true;
        if (fsCall && ["open","openSync"].includes(name)) {
          const flags=node.arguments[1];
          if (!flags || !ts.isStringLiteral(flags) || !["r","rs"].includes(flags.text)) hasWrite=true;
        }
        if (name==="fetch" || name==="request" && /(?:http|https|net)\./.test(call.getText(source))) hasNetwork=true;
        if (ts.isElementAccessExpression(call) && (!call.argumentExpression || !ts.isStringLiteral(call.argumentExpression)) && fsCall) issues.push(`${file}: acceso dinámico a filesystem no permitido.`);
        if (file.startsWith("components/") && ts.isIdentifier(call) && ["require","eval"].includes(call.text)) issues.push(`${file}: ejecución dinámica no permitida en presentación.`);
      }
      ts.forEachChild(node,visit);
    }
    visit(source);
    const experimental = policy.experiments.includes(path.posix.basename(file)) && file.startsWith("scripts/");
    if (hasWrite && !experimental && !Object.hasOwn(policy.rawWriteModules,file)) issues.push(`${file}: escritura directa fuera de adaptador/fixture/experimento inventariado.`);
    if (experimental) {
      if (hasNetwork || /(?:node:)(?:http|https|net|dns)/.test(text)) issues.push(`${file}: un experimento no puede acceder a red.`);
      if (/\b(?:symlink|link|eval|Function)(?:Sync)?\s*\(/.test(text)) issues.push(`${file}: capacidad dinámica o enlaces no permitidos en experimentos.`);
      const guard = text.indexOf("enterExperimentWorkspace();");
      const firstRead = text.search(/(?:readFileSync|readFile)\s*\(/);
      if (guard < 0 || (firstRead >= 0 && guard > firstRead)) issues.push(`${file}: experimento sin barrera antes de leer entradas.`);
    }
    if (file.startsWith("app/api/") && /\/route\.[jt]sx?$/.test(file)) {
      const handlers: Array<{name:string;body:ts.Node}> = [];
      for (const node of source.statements) {
        if (ts.isFunctionDeclaration(node) && node.name && node.body) handlers.push({name:node.name.text,body:node.body});
        if (ts.isVariableStatement(node)) for(const declaration of node.declarationList.declarations) if(ts.isIdentifier(declaration.name)&&declaration.initializer&&(ts.isArrowFunction(declaration.initializer)||ts.isFunctionExpression(declaration.initializer))) handlers.push({name:declaration.name.text,body:declaration.initializer.body});
      }
      for(const handler of handlers){
        const body=handler.body.getText(source);
        if(handler.name==="POST") {
          const canonical=/^(?:\{\s*)const\s+(\w+)\s*=\s*workerWriteDenial\(request\)\s*;/.exec(body);
          const denied=canonical?.[1];
          const tail=canonical?body.slice(canonical[0].length).trimStart():"";
          const compact=tail.replace(/\s+/g,"");
          const returns=denied && (compact.startsWith(`if(${denied})return${denied};`) || compact.startsWith(`return${denied}??`));
          if(!canonical || !returns || !/(?:^|\/)write-access(?:\.ts)?:workerWriteDenial$/.test(imports.get("workerWriteDenial")??""))issues.push(`${file}: POST sin autorización previa o sin devolver rechazo.`);
        }
        if(handler.name==="GET"){
          const scan=(node:ts.Node)=>{if(ts.isCallExpression(node)){const call=node.expression;const name=ts.isIdentifier(call)?(imports.get(call.text)?.split(":").at(-1)??call.text):ts.isPropertyAccessExpression(call)?call.name.text:"";if(dangerousCalls.has(name)||/^write/.test(name))issues.push(`${file}: GET invoca mutación o importación: ${name}.`);}ts.forEachChild(node,scan);};scan(handler.body);
        }
      }
      if (edges.some(e=>/(remote-|buildKinoSnapshot|\/game)/.test(e)) && /export (?:async )?function GET/.test(text) && !/workerWriteDenial/.test(text)) issues.push(`${file}: lectura HTTP acoplada a generación/importación sin frontera.`);
    }
  }
  for(const file of Object.keys(policy.rawWriteModules))if(!files.has(file))issues.push(`${file}: excepción de escritura sin módulo.`);
  for (const [file,expected] of Object.entries(policy.protectedAlgorithms)) {
    const actual = algorithmFingerprints(file,files.get(file) ?? "");
    for (const [name,fingerprint] of Object.entries(expected)) if (actual[name] !== fingerprint) issues.push(`${file}: algoritmo protegido cambió: ${name}. Requiere autorización y baseline revisado.`);
  }
  return { ok: issues.length === 0, issues };
}
