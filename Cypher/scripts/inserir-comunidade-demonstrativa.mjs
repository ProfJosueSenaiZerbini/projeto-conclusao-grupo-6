import fs from "node:fs";
import path from "node:path";
import { caminhoBancoCypher, conexaoInternaCypher, inicializarBancoCypher, fecharBancoCypher } from "../src/app/models/bancoDados.ts";
import { popularComunidadeDemonstrativa } from "../src/app/models/comunidadeDemonstrativa.ts";

if (process.env.NODE_ENV === "production") throw Error("Use somente um banco de ensaio.");
if (!process.argv[2]) throw Error("Escolha um banco existente: npm run demo:comunidade -- data/cypher.sqlite");
process.env.CYPHER_DB_PATH = path.resolve(process.argv[2]);
const banco = caminhoBancoCypher();
if (!fs.existsSync(banco)) throw Error("Banco de ensaio não encontrado. Use demo:restaurar para uma base nova.");
inicializarBancoCypher();
try {
  const db = conexaoInternaCypher();
  const aplicada = db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo='seed' AND id='comunidade-2026-12-v1'").get();
  if (!aplicada) {
    const pasta = path.join(path.dirname(banco), "backups");
    fs.mkdirSync(pasta, { recursive: true });
    await db.backup(path.join(pasta, "antes-comunidade-" + Date.now() + ".sqlite"));
  }
  console.log(JSON.stringify(popularComunidadeDemonstrativa()));
} finally {
  fecharBancoCypher();
}
