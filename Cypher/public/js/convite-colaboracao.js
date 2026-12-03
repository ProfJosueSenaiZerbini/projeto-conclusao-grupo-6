(() => {
  const form = document.querySelector("[data-co-compose]");
  if (!form) return;
  const painel = form.querySelector("[data-co-picker]");
  const campo = form.elements.destinatario;
  const popup = painel.querySelector("[data-co-popup]");
  const lista = painel.querySelector("[data-co-results]");
  const status = painel.querySelector("[data-co-status]");
  const escolhido = painel.querySelector("[data-co-selected]");
  let opcoes = [], ativo = -1, versao = 0, timer, requisicao;
  campo.setAttribute("role", "combobox");
  campo.setAttribute("aria-autocomplete", "list");
  campo.setAttribute("aria-controls", lista.id);
  campo.setAttribute("aria-expanded", "false");

  function fechar() {
    clearTimeout(timer);
    requisicao?.abort();
    versao++;
    ativo = -1;
    opcoes = [];
    lista.replaceChildren();
    lista.hidden = true;
    popup.hidden = true;
    status.textContent = "";
    campo.setAttribute("aria-expanded", "false");
    campo.removeAttribute("aria-activedescendant");
  }
  function escolher(i) {
    const pessoa = opcoes[i];
    if (!pessoa) return;
    campo.value = pessoa.arroba;
    campo.focus();
    fechar();
    escolhido.textContent = "Convite para " + pessoa.nome + " · " + pessoa.arroba;
    escolhido.hidden = false;
  }
  function destacar(i) {
    ativo = i;
    const filhos = [...lista.children];
    filhos.forEach((el, indice) => el.setAttribute("aria-selected", String(i === indice)));
    const foco = filhos[i];
    if (foco) {
      campo.setAttribute("aria-activedescendant", foco.id);
      foco.scrollIntoView({ block: "nearest" });
    } else campo.removeAttribute("aria-activedescendant");
  }
  function criarOpcao(pessoa, i) {
    const item = document.createElement("li");
    item.id = lista.id + "-" + i;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", "false");
    item.dataset.indice = String(i);
    const avatar = document.createElement("span");
    avatar.className = "co-picker-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = pessoa.iniciais || "@";
    if (typeof pessoa.avatar === "string" && /^\/(?:img\/|midias-de-publicacao\/)/.test(pessoa.avatar)) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = pessoa.avatar;
      img.addEventListener("error", () => img.remove(), { once: true });
      avatar.append(img);
    }
    const texto = document.createElement("span");
    texto.className = "co-picker-person";
    const nome = document.createElement("strong");
    nome.textContent = pessoa.nome;
    const detalhe = document.createElement("small");
    detalhe.textContent = [pessoa.arroba, pessoa.atuacao].filter(Boolean).join(" · ");
    texto.append(nome, detalhe);
    item.append(avatar, texto);
    return item;
  }
  function atualizar() {
    fechar();
    const q = campo.value.trim().replace(/^@/, "").trim();
    if (q.length < 2) return;
    popup.hidden = false;
    status.textContent = "Buscando profissionais…";
    const atual = versao;
    timer = setTimeout(async () => {
      requisicao = new AbortController();
      try {
        const r = await fetch("/colaboracoes/sugestoes?" + new URLSearchParams({ q }), {
          signal: requisicao.signal, headers: { Accept: "application/json" }, cache: "no-store",
        });
        if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) throw Error();
        const data = await r.json();
        if (versao !== atual) return;
        opcoes = Array.isArray(data.itens) ? data.itens : [];
        lista.replaceChildren(...opcoes.map(criarOpcao));
        lista.hidden = opcoes.length === 0;
        campo.setAttribute("aria-expanded", String(opcoes.length > 0));
        status.textContent = opcoes.length
          ? opcoes.length + (opcoes.length === 1 ? " profissional encontrado." : " profissionais encontrados.")
          : "Nenhum profissional encontrado. Tente outro nome ou @.";
      } catch (e) {
        if (versao === atual && e?.name !== "AbortError")
          status.textContent = "Sugestões indisponíveis. Se souber o @ completo, você ainda pode digitá-lo.";
      }
    }, 180);
  }

  campo.addEventListener("input", e => {
    escolhido.hidden = true;
    if (!e.isComposing) atualizar();
  });
  campo.addEventListener("compositionend", atualizar);
  campo.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (e.key === "Escape" && !popup.hidden) { e.preventDefault(); fechar(); return; }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      if (lista.hidden) { if (popup.hidden) atualizar(); return; }
      e.preventDefault();
      destacar(e.key === "ArrowDown" ? Math.min(ativo + 1, opcoes.length - 1) : ativo < 0 ? opcoes.length - 1 : Math.max(ativo - 1, 0));
    } else if (e.key === "Enter" && ativo >= 0 && !lista.hidden) {
      e.preventDefault(); escolher(ativo);
    }
  });
  lista.addEventListener("mousedown", e => { if (e.target.closest("[data-indice]")) e.preventDefault(); });
  lista.addEventListener("click", e => {
    const item = e.target.closest("[data-indice]");
    if (item) escolher(Number(item.dataset.indice));
  });
  document.addEventListener("click", e => { if (!painel.contains(e.target)) fechar(); });
  form.addEventListener("focusin", e => { if (!painel.contains(e.target)) fechar(); });
  campo.addEventListener("focusout", e => { if (e.relatedTarget && !painel.contains(e.relatedTarget)) fechar(); });

  const tipo = form.elements.origem_tipo;
  const origem = form.elements.origem_id;
  const filtrarOrigem = () => {
    for (const option of origem.options) {
      if (!option.value) continue;
      option.disabled = option.hidden = option.dataset.modalidade !== tipo.value;
    }
    if (origem.selectedOptions[0]?.disabled) origem.value = "";
    origem.disabled = !tipo.value;
    origem.required = Boolean(tipo.value);
  };
  tipo.addEventListener("change", filtrarOrigem);
  filtrarOrigem();
})();
