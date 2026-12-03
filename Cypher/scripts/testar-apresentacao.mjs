import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import Database from "better-sqlite3";
import { criarClienteHttp } from "./cliente-http-teste.mjs";

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "cypher-apresentacao-"));
const alvo = path.join(pasta, "cypher.sqlite");
const outro = path.join(pasta, "banco-que-nao-deve-ser-usado.sqlite");
const iniciar = ["--import", "tsx", "scripts/iniciar-apresentacao.mjs"];
let app;
try {
  const socket = net.createServer();
  await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
  const porta = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const base = "http://127.0.0.1:" + porta;
  const ambiente = {
    ...process.env,
    NODE_ENV: "test",
    PORT: String(porta),
    CYPHER_TEST_DEMO_DIR: pasta,
    CYPHER_DB_PATH: outro,
    CYPHER_BIND_HOST: "0.0.0.0",
  };
  const producao = spawnSync(process.execPath, iniciar, {
    env: { ...ambiente, NODE_ENV: "production" }, encoding: "utf8", windowsHide: true,
  });
  assert.notEqual(producao.status, 0);
  assert.match(producao.stderr, /A apresentação é local/);
  assert.equal(fs.existsSync(alvo), false);
  app = spawn(process.execPath, iniciar, { env: ambiente, windowsHide: true, stdio: "inherit" });
  const http = criarClienteHttp(base);
  let pronto = false;
  for (let i = 0; i < 180; i++) {
    try {
      if ((await fetch(base + "/entrar")).ok) { pronto = true; break; }
    } catch {}
    if (app.exitCode !== null) break;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.ok(pronto, "servidor de ensaio iniciou");
  const login = await http(base + "/entrar", {
    method: "POST", redirect: "manual",
    body: new URLSearchParams({ identificador: "lezin", password: "1234567890" }),
  });
  const cookie = login.headers.getSetCookie().find(s => s.startsWith("cypher_session="))?.split(";")[0];
  assert.ok(cookie, "abriu sessão da cópia demonstrativa");
  const perfil = await http(base + "/artistas/lezin?obra=demo-album-profetiza", { headers: { cookie } });
  assert.equal(perfil.status, 200);
  assert.ok((await perfil.text()).includes("Profetiza"));
  const inbox = await http(base + "/mensagens?filtro=amigos", { headers: { cookie } });
  assert.equal(inbox.status, 200);
  const caixa = await inbox.text();
  for (const [slug, trecho] of [
    ["perfil-e-creditos", "como feat"],
    ["ordem-do-set", "Mustang"],
    ["arte-de-divulgacao", "tracklist"],
  ]) {
    const url = "/mensagens/demo-apresentacao-lezin-" + slug;
    assert.ok(caixa.includes(url), "conversa bilateral na caixa de Amigos");
    const conversa = await http(base + url, { headers: { cookie } });
    assert.equal(conversa.status, 200);
    assert.ok((await conversa.text()).includes(trecho));
  }
  const workspace = await http(base + "/espaco-de-trabalho", { headers: { cookie } });
  assert.equal(workspace.status, 200);
  const html = await workspace.text();
  assert.ok((html.match(/\/img\/Rappers\/LEZIN\.jpg/g) || []).length >= 2, "avatar do titular na navegação");
  for (const [nome, capa] of [
    ["Não Perco a Minha Paz", "/img/Albuns/Profetiza-LEZIN.png"],
    ["Jay Jay", "/img/Albuns/ate-a-ultima-rima-JOTAPE.jpg"],
  ]) {
    const card = [...html.matchAll(/<article class="et-card[^>]*>[\s\S]*?<\/article>/g)]
      .find(([artigo]) => artigo.includes("<h3>" + nome + "</h3>"))?.[0] ?? "";
    assert.ok(card.includes('src="' + capa + '"'), "capa no card: " + nome);
    const imagem = await http(base + capa);
    assert.match(imagem.headers.get("content-type"), /^image\//);
    assert.equal(imagem.status, 200);
  }
  assert.equal(fs.existsSync(outro), false, "não reutiliza o banco de desenvolvimento");
  const db = new Database(alvo, { readonly: true });
  try {
    assert.equal(db.pragma("integrity_check", { simple: true }), "ok");
    assert.deepEqual(db.pragma("foreign_key_check"), []);
    assert.equal(db.prepare("SELECT count(*) n FROM usuarios WHERE tipo_conta <> 'administrativo' AND id <> 'demo-organizacao-eventos' AND id NOT IN (SELECT id FROM catalogo_cena WHERE tipo='perfil' AND ficcional=1)").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM mensagens WHERE conversa_id NOT LIKE 'demo-comunidade-conversa-%' AND conversa_id NOT LIKE 'demo-apresentacao-lezin-%'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM midias_publicacoes").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM mensagens_anexos").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM usuarios WHERE senha_hash IS NOT NULL").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) n FROM mensagens WHERE conversa_id LIKE 'demo-apresentacao-lezin-%'").get().n, 15);
    const id = db.prepare("SELECT proprietario_id FROM obras WHERE id='demo-album-profetiza'").get().proprietario_id;
    assert.equal(db.prepare("SELECT email FROM usuarios WHERE id=?").get(id).email, "lezin.apresentacao@example.test");
  } finally {
    db.close();
  }
  console.log("OK: login do perfil de ensaio, catálogo, isolamento do banco e bloqueio em produção.");
} finally {
  if (app && app.exitCode === null && app.signalCode === null) {
    await new Promise(resolve => { app.once("exit", resolve); app.kill(); });
  }
  if (path.dirname(pasta) === path.resolve(os.tmpdir()) && path.basename(pasta).startsWith("cypher-apresentacao-"))
    fs.rmSync(pasta, { recursive: true, force: true });
}
