import fs from "node:fs";
import path from "node:path";
import { conexaoInternaCypher } from "./bancoDados.js";
import { imagemPublicacaoDemo } from "./catalogoDemonstrativo.js";
import { capaPublicacao, pastaMidiasPublicacoes } from "./midiasPublicacoes.js";
import { objetoDisponivel } from "./politicasModeracao.js";
import { pastaMidias, podeVerProjeto, projetoTrabalho } from "./projetosTrabalho.js";

type TipoCapa = "obra" | "beat" | "evento" | "projeto";
type ItensProjeto = ReturnType<typeof projetoTrabalho>["itens"];
const temArquivo = (arquivo: string) => fs.statSync(arquivo, { throwIfNoEntry: false })?.isFile() ?? false;

export function capaVisualPublicacao(
  ator: string,
  tipo: TipoCapa,
  id: string,
  opcoes: { itensProjeto?: ItensProjeto; somenteGaleriaPublica?: boolean } = {}
) {
  const db = conexaoInternaCypher();
  if (!objetoDisponivel(db, tipo, id, ator)) return "";
  if (tipo === "obra" && !db.prepare("SELECT 1 FROM obras WHERE id=? AND (publicada=1 OR proprietario_id=?)").get(id, ator))
    return "";
  const enviada = capaPublicacao(ator, tipo, id);
  if (enviada && temArquivo(path.join(pastaMidiasPublicacoes(), enviada))) {
    return "/midias-de-publicacao/" + encodeURIComponent(enviada);
  }
  if (tipo === "projeto" && podeVerProjeto(ator, id)) {
    const itens = opcoes.itensProjeto ?? projetoTrabalho(ator, id).itens;
    const foto = itens.find(item => item.tipo === "midia" && item.mime.startsWith("image/") &&
      (!opcoes.somenteGaleriaPublica || db.prepare("SELECT 1 FROM midias_trabalho WHERE id=? AND publico=1").get(item.origem_id)) &&
      temArquivo(path.join(pastaMidias(), item.origem_id)));
    if (foto) return foto.url;
  }
  const acervo = imagemPublicacaoDemo(id);
  return acervo && temArquivo(path.join("public", "img", acervo))
    ? "/img/" + acervo.split("/").map(encodeURIComponent).join("/")
    : "";
}
