/** Falas ficcionais da apresentação. Não fazem parte do catálogo comum. */
import { conexaoInternaCypher } from "../src/app/models/bancoDados.ts";
import { podeIniciarConversa } from "../src/app/models/contatosOportunidades.ts";

const lezin = "demo-catalogo-lezin.demo";
const lote = "lezin-conversas-v1";
const conversas = [
  {
    id: "perfil-e-creditos", com: "demo-cx-estudio-quarteirao", dia: "2026-11-29",
    falas: [
      ["18:06", "estudio", "Tô montando um recorte do catálogo pra apresentar seu trabalho. Começo pelo disco Profetiza ou pelo LMC Vol.1?"],
      ["18:14", "lezin", "Abre no Profetiza, com o disco inteiro. Aí usa o LMC Vol.1 pra mostrar que um EP tem outra proposta, não como se fosse uma faixa do álbum."],
      ["18:19", "estudio", "E a participação em Jay Jay? Se jogar no mesmo bloco, parece que a faixa é sua."],
      ["18:24", "lezin", "Deixa em Participações. Puxa pelo disco do Jotapê e mostra ali que entrei como feat, sem confundir autoria com crédito."],
      ["18:42", "estudio", "Boa. Na hora eu abro os créditos antes de voltar pro seu perfil. Assim dá pra ver de onde veio a informação."],
    ],
    ultimasNaoLidas: 1,
  },
  {
    id: "ordem-do-set", com: "demo-comunidade-fita", dia: "2026-12-01",
    falas: [
      ["20:11", "fita", "Tô testando uma ordem de set de ensaio com faixas de Profetiza. Você abre com Mustang ou prefere deixar ela pra segunda entrada?"],
      ["20:17", "lezin", "Deixaria Mustang pra segunda. E segura um respiro antes de Sem dor, Sem ganho, sem tocar uma colada na outra."],
      ["20:21", "fita", "Vou testar com uns segundos de pausa antes. Você quer uma base por baixo da fala nesse meio?"],
      ["20:29", "lezin", "Primeiro testa sem base. Se ficar morto a gente põe uma cama leve, mas sem brigar com a voz."],
      ["20:48", "fita", "Fechado. Levo as duas ordens anotadas pro ensaio e a gente escolhe ouvindo, não no papel."],
    ],
    ultimasNaoLidas: 0,
  },
  {
    id: "arte-de-divulgacao", com: "demo-comunidade-iris", dia: "2026-12-02",
    falas: [
      ["16:20", "iris", "Pra peça que aponta pro LMC Vol.1, pensei em usar a capa sem recortar e diagramar os nomes de Sold Out, Go Girl e Longe do lado. Você quer o tracklist na arte ou na legenda?"],
      ["16:36", "lezin", "Na legenda. No formato de story o texto pequeno some. Deixa o nome do EP e um espaço pro link."],
      ["17:01", "iris", "Beleza. Vou fazer primeiro a versão vertical e testar no celular. A quadrada pode ficar pro feed."],
      ["17:12", "lezin", "Manda só a vertical por agora. Se o título respirar, a gente fecha o outro tamanho depois."],
      ["17:38", "iris", "Combinado. Vou te mostrar a prévia antes de colocar qualquer coisa no ar."],
    ],
    ultimasNaoLidas: 1,
  },
];

export function prepararConversasLezin() {
  const db = conexaoInternaCypher();
  db.transaction(() => {
    if (db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo='seed' AND id=?").get(lote)) return;
    const reserva = db.prepare("SELECT 1 FROM catalogo_cena WHERE tipo='perfil' AND id=? AND ficcional=1");
    if (!reserva.get(lezin)) return;
    const consultar = db.prepare("SELECT id FROM conversas WHERE contexto='Conversa direta' AND participante_a=? AND participante_b=?");
    const inserirConversa = db.prepare("INSERT INTO conversas(id,participante_a,participante_b,contexto,criada_em) VALUES(?,?,?,'Conversa direta',?)");
    const inserirMensagem = db.prepare("INSERT INTO mensagens(id,conversa_id,autor_id,texto,chave,criada_em) VALUES(?,?,?,?,?,?)");
    const lerMensagem = db.prepare("INSERT INTO mensagens_leituras(mensagem_id,lida_em) VALUES(?,?)");
    for (const fio of conversas) {
      if (!reserva.get(fio.com) || !podeIniciarConversa(lezin, fio.com) || !podeIniciarConversa(fio.com, lezin))
        continue;
      const [a,b] = [lezin, fio.com].sort();
      // Não misture um roteiro fictício a conversas já iniciadas pelo usuário.
      if (consultar.get(a,b)) continue;
      const data = hora => fio.dia + " " + hora + ":00";
      const cid = "demo-apresentacao-lezin-" + fio.id;
      inserirConversa.run(cid,a,b,data(fio.falas[0][0]));
      for (const [i,[hora,de,texto]] of fio.falas.entries()) {
        const mid = cid + "-" + (i + 1);
        inserirMensagem.run(mid,cid,de === "lezin" ? lezin : fio.com,texto,mid,data(hora));
        if (i < fio.falas.length - fio.ultimasNaoLidas)
          lerMensagem.run(mid,data(fio.falas[i+1]?.[0] ?? hora));
      }
    }
    db.prepare("INSERT INTO catalogo_cena(tipo,id,chave,ficcional,dados_json,versao,atualizado_em) VALUES('seed',?,?,1,'{}',1,?)")
      .run(lote,"seed:" + lote,Date.now());
  }).immediate();
}
