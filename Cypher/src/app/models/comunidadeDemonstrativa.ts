import { conexaoInternaCypher, criarContaCypher } from "./bancoDados.js";
import { comunidadeDemo as exemplos } from "./curadoriaComunidadeDemo.js";
import { exigirAlvoInteracao, exigirContaInteracao } from "./interacoesConteudo.js";
import { podeIniciarConversa } from "./contatosOportunidades.js";

export const idPerfilComunidadeDemo = (chave: string) => "demo-comunidade-" + chave;
const lote = "comunidade-2026-12-v1";
const base = Date.UTC(2026, 10, 27, 12);
const data = (minutos: number) => base + minutos * 60_000;
const dataSql = (minutos: number) => new Date(data(minutos)).toISOString().slice(0, 19).replace("T", " ");

export function popularComunidadeDemonstrativa() {
  const db = conexaoInternaCypher();
  return db.transaction(() => {
    if (db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo='seed' AND id=?").get(lote))
      return { aplicada: false };
    const noAcervo = db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo=? AND id=? AND ficcional=1");
    const referenciaCatalogo = db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo=? AND id=?");
    const registrar = db.prepare("INSERT INTO catalogo_cena(tipo,id,chave,ficcional,dados_json,versao,atualizado_em) VALUES(?,?,?,1,?,1,?)");
    if (!noAcervo.get("perfil", exemplos.quarteirao))
      throw Error("A carga social exige o catálogo de ensaio da Cypher.");
    const atores = new Map<string, string>([["quarteirao", exemplos.quarteirao]]);
    for (const perfil of exemplos.perfis) {
      const id = idPerfilComunidadeDemo(perfil.chave);
      // Não reutiliza nenhum usuário, nome reservado ou perfil local preexistente.
      criarContaCypher({
        id, email: null, senhaHash: null, tipoConta: "profissional",
        nome: perfil.nome, vulgo: perfil.nome, nomePublico: true,
        identificador: perfil.handle, categorias: [...perfil.categorias],
        funcao: perfil.categorias.join(" · "), iniciais: perfil.iniciais,
      });
      const criada = dataSql(-110);
      db.prepare("UPDATE usuarios SET criado_em=?, atualizado_em=?, email_confirmado_em=? WHERE id=?").run(criada, criada, criada, id);
      db.prepare("UPDATE perfis SET biografia=?, cidade=?, localizacao_publica=1, criado_em=?, atualizado_em=?, identificador_alterado_em=?, ultima_alteracao_categorias_em=? WHERE usuario_id=?")
        .run(perfil.bio, perfil.cidade, criada, criada, criada, criada, id);
      db.prepare("UPDATE identificadores_usuario SET reservado_em=? WHERE usuario_id=?").run(criada, id);
      db.prepare("UPDATE profissoes_usuario SET selecionada_em=?, atualizada_em=? WHERE usuario_id=?").run(criada, criada, id);
      registrar.run("perfil", id, "perfil:" + id, JSON.stringify({ contexto: "Personagem fictício de ensaio.", lote }), data(-110));
      atores.set(perfil.chave, id);
    }
    function autor(chave: string) {
      const id = atores.get(chave);
      if (!id) throw Error("Autor inválido na curadoria: " + chave);
      exigirContaInteracao(id);
      return id;
    }
    function alvo(ator: string, chave: keyof typeof exemplos.alvos) {
      const [tipo, id] = exemplos.alvos[chave];
      const item = exigirAlvoInteracao(ator, tipo, id);
      if (!referenciaCatalogo.get(tipo, id) || (item.dono !== "demo-organizacao-eventos" && !noAcervo.get("perfil", item.dono)))
        throw Error("Alvo fora da demo: " + id);
      return item;
    }

    const comentario = db.prepare("INSERT INTO comentarios_conteudo(id,autor_id,objeto_tipo,objeto_id,texto,criado_em,chave_envio) VALUES(?,?,?,?,?,?,?)");
    for (const [chave, pessoa, item, minuto, texto] of exemplos.comentarios) {
      const ator = autor(pessoa);
      const { tipo, id } = alvo(ator, item);
      const chaveEnvio = "demo-comunidade-comentario-" + chave;
      comentario.run(chaveEnvio, ator, tipo, id, texto, data(minuto), chaveEnvio);
    }

    const reagir = db.prepare("INSERT INTO interacoes_conteudo(usuario_id,acao,objeto_tipo,objeto_id,criado_em) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING");
    const curtirObra = db.prepare("INSERT INTO curtidas_obras(usuario_id,obra_id,criado_em) VALUES(?,?,?) ON CONFLICT DO NOTHING");
    // Salvar eventos na demo não agenda avisos para usuários/e-mails.
    const salvarEvento = db.prepare("INSERT INTO eventos_acompanhamentos(usuario_id,evento_id,salvo,criada_em,lembrar24,lembrar_dia) VALUES(?,?,1,?,0,0) ON CONFLICT DO NOTHING");
    const seguir = db.prepare("INSERT INTO profissionais_seguidos(seguidor_id,profissional_id,criado_em) VALUES(?,?,?) ON CONFLICT DO NOTHING");
    let curtidas = 0, salvamentos = 0, seguidores = 0, mensagens = 0;
    Object.entries(exemplos.reacoes).forEach(([chave, acoes], indice) => {
      const ator = autor(chave);
      (["curtir", "salvar"] as const).forEach(acao => {
        acoes[acao].forEach((item, i) => {
          const { tipo, id, dono } = alvo(ator, item);
          if (dono === ator) throw Error("Interação própria na curadoria: " + id);
          const minuto = 48 + indice * 173 + i * (166 + indice * 13) + (acao === "salvar" ? 49 : 0);
          if (acao === "curtir") {
            curtidas += (tipo === "obra" ? curtirObra.run(ator, id, dataSql(minuto)) : reagir.run(ator, acao, tipo, id, dataSql(minuto))).changes;
          } else {
            salvamentos += (tipo === "evento" ? salvarEvento.run(ator, id, data(minuto)) : reagir.run(ator, acao, tipo, id, dataSql(minuto))).changes;
          }
        });
      });
    });
    Object.entries(exemplos.seguidores).forEach(([chave, destinos], grupo) => {
      const ator = autor(chave);
      destinos.forEach((destino, i) => {
        const id = atores.get(destino) ?? destino;
        if (id === ator || !noAcervo.get("perfil", id)) throw Error("Seguidor inválido na curadoria: " + destino);
        exigirAlvoInteracao(ator, "perfil", id);
        seguidores += seguir.run(ator, id, dataSql(130 + grupo * 257 + i * 219)).changes;
      });
    });

    const conversa = db.prepare("INSERT INTO conversas(id,participante_a,participante_b,contexto,criada_em) VALUES(?,?,?,'Conversa direta',?)");
    const mensagem = db.prepare("INSERT INTO mensagens(id,conversa_id,autor_id,texto,chave,criada_em) VALUES(?,?,?,?,?,?)");
    const leitura = db.prepare("INSERT INTO mensagens_leituras(mensagem_id,lida_em) VALUES(?,?)");
    for (const fio of exemplos.conversas) {
      const dupla = fio.dupla.map(autor);
      if (!podeIniciarConversa(dupla[0], dupla[1]) || !podeIniciarConversa(dupla[1], dupla[0]))
        throw Error("Conversa indisponível na curadoria: " + fio.chave);
      const id = "demo-comunidade-conversa-" + fio.chave;
      conversa.run(id, ...[...dupla].sort(), dataSql(fio.inicio));
      fio.falas.forEach(([minuto, texto], i) => {
        const mid = id + "-" + (i + 1);
        mensagem.run(mid, id, dupla[i % 2], texto, mid, dataSql(fio.inicio + minuto));
        mensagens++;
        if (i < fio.ler) {
          const proxima = fio.falas[i + 1]?.[0];
          leitura.run(mid, dataSql(fio.inicio + (proxima ?? minuto + 5)));
        }
      });
    }
    registrar.run("seed", lote, "seed:" + lote, "{}", base);
    return { aplicada: true, perfis: exemplos.perfis.length, comentarios: exemplos.comentarios.length,
      curtidas, salvamentos, seguidores, conversas: exemplos.conversas.length, mensagens };
  }).immediate();
}
