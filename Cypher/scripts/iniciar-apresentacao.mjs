import path from "node:path";
import { prepararConversasLezin } from "./conversas-apresentacao-lezin.mjs";
import { prepararCatalogoInicialCypher } from "../src/app/models/catalogoInicial.ts";
import { conexaoInternaCypher } from "../src/app/models/bancoDados.ts";
import { prepararSenhaLezin } from "./senha-apresentacao-lezin.mjs";

if (process.env.NODE_ENV === "production" || process.argv.length > 2)
  throw Error("A apresentação é local. Use npm run demo, sem argumentos.");

const pasta = path.resolve(process.env.NODE_ENV === "test" && process.env.CYPHER_TEST_DEMO_DIR || "data/apresentacao");
Object.assign(process.env, {
  CYPHER_DB_PATH: path.join(pasta, "cypher.sqlite"),
  CYPHER_ENV_FILE: path.join(pasta, ".env.local"),
  CYPHER_MEDIA_DIR: path.join(pasta, "midias"),
  CYPHER_EMAIL_DIR: path.join(pasta, "emails"),
  CYPHER_EMAIL_TRANSPORT: "local",
  CYPHER_BIND_HOST: "127.0.0.1",
  CYPHER_SEED_CATALOG: "1",
  CYPHER_MP_ENV: "",
  CYPHER_MP_ACCESS_TOKEN: "",
  CYPHER_MP_WEBHOOK_SECRET: "",
  CYPHER_PUBLIC_ORIGIN: "",
  CYPHER_PUBLIC_URL: "",
});
delete process.env.CYPHER_SUPER_ADMIN_EMAIL;
delete process.env.CYPHER_SUPER_ADMIN_PASSWORD;

prepararCatalogoInicialCypher();
await prepararSenhaLezin(conexaoInternaCypher());
prepararConversasLezin();
console.log("Apresentação local da Cypher. Conta de ensaio baseada no catálogo: @lezin. Senha inicial no README.");
await import("../src/aplicacao.ts");
