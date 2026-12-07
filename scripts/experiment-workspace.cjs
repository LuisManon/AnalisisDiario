const fs = require("node:fs");
const path = require("node:path");
function assertFixtureTree(root) {
  for (const name of fs.readdirSync(root)) {
    const file=path.join(root,name),stat=fs.lstatSync(file);
    if(stat.isSymbolicLink())throw new Error("Enlaces simbólicos no permitidos en fixtures experimentales.");
    if(stat.isFile() && stat.nlink!==1)throw new Error("Enlaces duros no permitidos en fixtures experimentales.");
    if(stat.isDirectory())assertFixtureTree(file);
  }
}
exports.assertFixtureTree=assertFixtureTree;
exports.enterExperimentWorkspace = function enterExperimentWorkspace() {
  const project = path.resolve(__dirname, "..");
  const requested = process.env.ANALISIS_EXPERIMENT_ROOT;
  if (!requested || !path.isAbsolute(requested) || !process.permission) throw new Error("Experimentos bloqueados: utiliza run-isolated-experiment con un fixture externo y permisos Node.");
  const root = fs.realpathSync(requested);
  if (root === project || root.startsWith(project + path.sep)) throw new Error("Un experimento no puede usar el checkout operativo.");
  for (const name of ["data/results.json", "data/la-primera-results.json", "data/super-kino-results.json"]) {
    if (process.permission.has("fs.read", path.join(project, name)) || process.permission.has("fs.write", path.join(project, name))) throw new Error("Los permisos permiten acceso a históricos operativos.");
  }
  assertFixtureTree(root);
  if (fs.readFileSync(path.join(root, ".analisis-experiment-fixture"), "utf8").trim() !== "analisis-experiment-fixture-v1") throw new Error("Fixture experimental no identificado.");
  process.chdir(root);
  return root;
};
