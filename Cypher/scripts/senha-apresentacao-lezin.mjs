import { gerarHashSenha, verificarSenha } from "../src/app/models/autenticacaoCypher.ts";

export async function prepararSenhaLezin(db) {
  const id = "demo-catalogo-lezin.demo";
  const email = "lezin.apresentacao@example.test";
  const nova = "1234567890";
  const conta = db.prepare(
    "SELECT u.email, u.senha_hash FROM usuarios u JOIN perfis p ON p.usuario_id=u.id JOIN catalogo_cena c ON c.id=u.id AND c.tipo='perfil' AND c.chave='perfil:lezin' AND c.ficcional=1 WHERE u.id=? AND u.tipo_conta='profissional' AND p.identificador='@lezin'"
  ).get(id);
  if (!conta) throw Error("O perfil de ensaio @lezin não está disponível nesse catálogo.");
  if (conta.email === null && conta.senha_hash === null) {
    const hash = await gerarHashSenha(nova);
    db.prepare("UPDATE usuarios SET email=?, senha_hash=? WHERE id=? AND email IS NULL AND senha_hash IS NULL").run(email, hash, id);
  } else if (conta.email === email && conta.senha_hash && await verificarSenha("CypherDemo!2026", conta.senha_hash)) {
    const hash = await gerarHashSenha(nova);
    db.prepare("UPDATE usuarios SET senha_hash=? WHERE id=? AND email=? AND senha_hash=?").run(hash, id, email, conta.senha_hash);
  }
}
