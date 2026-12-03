import path from "node:path";
import type { Request, Response, NextFunction } from "express";
import * as m from "../models/midiasPublicacoes.js";
import { capaVisualPublicacao } from "../models/capasPublicacoes.js";
import * as r from "../models/representacoes.js";
import { ErroInteracao } from "../models/interacoesConteudo.js";
import { carregarEstudio, gravarEstudio, salvarSeloPerfil } from "../models/seloPerfil.js";
const ator = (res: Response) => res.locals.usuario.id as string;
const render = (res: Response, dados: object) =>
  res.render("pages/midias-representacao", {
    title: "Mídias e representação",
    path: "/perfil",
    stylesheet: "midias-representacao",
    erro: "",
    ...dados,
  });
export const seguro =
  (fn: (req: Request, res: Response) => unknown) =>
  (req: Request, res: Response, next: NextFunction) => {
    try {
      return fn(req, res);
    } catch (e) {
      if (e instanceof ErroInteracao) {
        res.status(e.status);
        if (req.is("application/octet-stream") || req.get("Accept") === "application/json")
          return res.json({ erro: e.message });
        return render(res, { tela: "erro", erro: e.message });
      }
      next(e);
    }
  };
export function preparar(req: Request, res: Response, next: NextFunction) {
  if (res.locals.usuario && res.locals.usuario.tipoConta !== "administrativo") {
    // A mesma imagem serve o cabeçalho e as duas navegações. Resolva uma vez por página.
    let avatar: string | undefined;
    res.locals.avatarUsuario = () => {
      if (avatar === undefined) avatar = m.fotoPerfilVisivel(ator(res), ator(res));
      return avatar;
    };
    res.locals.capaUsuario = (tipo: string, id: string) => {
      try {
        if (tipo === "perfil") return m.fotoPerfilVisivel(ator(res), id);
        if (tipo === "obra" || tipo === "beat") return capaVisualPublicacao(ator(res), tipo, id);
        const mid = m.capaPublicacao(ator(res), tipo, id);
        return mid ? "/midias-de-publicacao/" + mid : "";
      } catch {
        return "";
      }
    };
    res.locals.midiasUsuario = (tipo: string, id: string) => {
      try {
        return m.listarMidiasPublicacoes(ator(res), tipo, id);
      } catch {
        return [];
      }
    };
  }
  next();
}
export function midias(req: Request, res: Response) {
  m.gerirMidias(ator(res), req.params.tipo, req.params.id);
  return render(res, {
    tela: "midias",
    tipo: req.params.tipo,
    id: req.params.id,
    arquivos: m.listarMidiasPublicacoes(
      ator(res),
      req.params.tipo,
      req.params.id
    ),
  });
}
export function salvarSelo(req: Request, res: Response) {
  try {
    salvarSeloPerfil(ator(res), req.body);
    const resultado = req.body.acao === "retirar" ? "retirado" : "salvo";
    return res.redirect(303, `/perfil?editar=1&secao=selo&selo=${resultado}#profile-editor-selo`);
  } catch (erro) {
    if (erro instanceof ErroInteracao && erro.status !== 403)
      return res.redirect(303, "/perfil?editar=1&secao=selo&erro=selo_invalido#profile-editor-selo");
    throw erro;
  }
}
export function estudioSelo(req: Request, res: Response) {
  res.set("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") return res.json(carregarEstudio(ator(res)));
    gravarEstudio(ator(res), req.body?.acao, req.body?.composicao);
    return res.json({ sucesso: true });
  } catch (e) {
    if (e instanceof ErroInteracao) return res.status(e.status).json({ erro: e.message });
    throw e;
  }
}
export function upload(req: Request, res: Response) {
  if (req.params.tipo !== "perfil" && req.get("X-Midia-Autorizada") !== "sim")
    throw new ErroInteracao(
      "Confirme que você tem autorização para compartilhar este arquivo."
    );
  let nome = "";
  try {
    nome = decodeURIComponent(req.get("x-file-name") || "");
  } catch {
    throw new ErroInteracao("Nome de arquivo inválido.");
  }
  const id = m.salvarMidiaPublicacao(
    ator(res),
    req.params.tipo,
    req.params.id,
    String(req.query.finalidade),
    nome,
    req.body
  );
  return res.status(201).json({ id });
}
export function arquivo(req: Request, res: Response) {
  const mid = m.arquivoPublicacao(ator(res), req.params.id);
  res.set({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (mid.finalidade === "texto") res.attachment(mid.nome);
  res.type(mid.mime);
  return res.sendFile(path.resolve(m.pastaMidiasPublicacoes(), mid.id));
}
export function retirar(req: Request, res: Response) {
  const mid = m.arquivoPublicacao(ator(res), req.params.id);
  m.retirarMidiaPublicacao(ator(res), req.params.id);
  if (req.get("Accept") === "application/json") return res.status(204).end();
  return res.redirect(
    303,
    "/publicacoes/" +
      mid.objeto_tipo +
      "/" +
      encodeURIComponent(mid.objeto_id) +
      "/midias"
  );
}
export function representacoes(req: Request, res: Response) {
  return render(res, {
    title: "Representação profissional",
    path: "/representacoes",
    tela: "representacoes",
    itens: r.listarRepresentacoes(ator(res)),
    destinatario:
      typeof req.query.destinatario === "string" ? req.query.destinatario : "",
  });
}
export function convidar(req: Request, res: Response) {
  r.convidarRepresentacao(ator(res), req.body);
  return res.redirect(303, "/representacoes");
}
export function responder(req: Request, res: Response) {
  r.responderRepresentacao(ator(res), req.params.id, req.body);
  return res.redirect(303, "/representacoes");
}
