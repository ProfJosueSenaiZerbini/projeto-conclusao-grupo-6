(() => {
  const seletor = "audio[controls]";
  const criados = new WeakSet();
  let atual = null;
  const avisarReproducao = audio => {
    if (!(audio instanceof HTMLAudioElement) || audio.paused) return;
    if (atual && atual !== audio) atual.pause();
    atual = audio;
  };
  document.addEventListener("play", e => avisarReproducao(e.target), true);
  document.addEventListener("cypher:audio-play", e => avisarReproducao(e.detail));
  const tempo = segundos => {
    if (!Number.isFinite(segundos) || segundos < 0) return "—:—";
    const inteiro = Math.floor(segundos);
    const min = Math.floor(inteiro / 60);
    const resto = String(inteiro % 60).padStart(2, "0");
    return min < 60 ? min + ":" + resto : Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0") + ":" + resto;
  };
  const svg = conteudo => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + conteudo + '</svg>';
  const play = svg('<path fill="currentColor" d="M8 5v14l11-7z"/>');
  const pause = svg('<path fill="currentColor" d="M7 5h4v14H7zm6 0h4v14h-4z"/>');
  const caixa = '<path d="M11 5 6 9H3v6h3l5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>';
  const volume = svg(caixa + '<path d="M15 9q3 3 0 6m3-9q6 6 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>');
  const mudo = svg(caixa + '<path d="m15 10 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>');
  const velocidades = [0.75, 1, 1.25, 1.5, 2];

  function preparar(audio) {
    if (criados.has(audio)) return;
    criados.add(audio);
    const player = document.createElement("div");
    const chat = audio.hasAttribute("data-cy-audio-chat");
    player.className = "cy-audio " + (chat ? "cy-audio-chat" : "cy-audio-full");
    player.setAttribute("role", "group");
    player.innerHTML = '<button class="cy-audio-trigger" type="button" data-au-play aria-label="Reproduzir">' + play + '</button>' +
      '<div class="cy-audio-main"><div class="cy-audio-meta">' + (chat ? '' : '<span class="cy-audio-sign" aria-hidden="true">CY<span></span></span>') + '<span data-au-clock></span></div>' +
      '<input type="range" min="0" max="1" step="any" value="0" data-au-seek aria-label="Posição do áudio" disabled></div>' +
      (chat ? '' : '<div class="cy-audio-extra"><button class="cy-audio-icon" type="button" data-au-mute aria-label="Silenciar">' + volume + '</button>' +
      '<input type="range" min="0" max="1" step="0.01" value="1" data-au-volume aria-label="Volume">' +
      '<select data-au-rate aria-label="Velocidade de reprodução">' +
      velocidades.map(v => '<option value="' + v + '">' + String(v).replace(".", ",") + '×</option>').join("") +
      '</select></div>') + '<p class="cy-audio-error" role="status" hidden></p>';
    const botao = player.querySelector("[data-au-play]");
    const barra = player.querySelector("[data-au-seek]");
    const relogio = player.querySelector("[data-au-clock]");
    const silencio = player.querySelector("[data-au-mute]");
    const ganho = player.querySelector("[data-au-volume]");
    const velocidade = player.querySelector("[data-au-rate]");
    const status = player.querySelector(".cy-audio-error");
    const erro = mensagem => { status.textContent = mensagem; status.hidden = !mensagem; };
    const preenchimento = (el, n) => el.style.setProperty("--cy-range-progresso", Math.max(0, Math.min(100, n)) + "%");
    const contexto = () => {
      player.hidden = audio.hidden;
      player.setAttribute("aria-label", audio.getAttribute("aria-label") || "Reprodutor de áudio");
      botao.disabled = !(audio.getAttribute("src") || audio.querySelector("source[src]"));
    };
    let estavaTocando, estavaMudo;
    const atualizar = () => {
      const tocando = !audio.paused && !audio.ended;
      const silenciado = audio.muted || audio.volume === 0;
      if (estavaTocando !== tocando) {
        estavaTocando = tocando;
        player.classList.toggle("cy-audio-tocando", tocando);
        botao.innerHTML = tocando ? pause : play;
        botao.setAttribute("aria-label", tocando ? "Pausar" : "Reproduzir");
      }
      if (silencio && estavaMudo !== silenciado) {
        estavaMudo = silenciado;
        silencio.innerHTML = silenciado ? mudo : volume;
        silencio.setAttribute("aria-label", silenciado ? "Ativar som" : "Silenciar");
      }
      const duracao = audio.duration;
      const podeBuscar = Number.isFinite(duracao) && duracao > 0;
      const ponto = Math.max(0, audio.currentTime || 0);
      barra.disabled = !podeBuscar;
      barra.max = podeBuscar ? duracao : 1;
      barra.value = podeBuscar ? ponto : 0;
      barra.setAttribute("aria-valuetext", tempo(ponto));
      preenchimento(barra, podeBuscar ? ponto / duracao * 100 : 0);
      if (ganho && velocidade) {
        ganho.value = silenciado ? 0 : audio.volume;
        preenchimento(ganho, Number(ganho.value) * 100);
        velocidade.value = String(audio.playbackRate);
      }
      relogio.textContent = tempo(ponto) + " / " + tempo(duracao);
    };
    let tentativa = 0;
    botao.addEventListener("click", async () => {
      const atual = ++tentativa;
      if (!audio.paused && !audio.ended) { audio.pause(); return; }
      erro("");
      try { await audio.play(); }
      catch (e) { if (atual === tentativa && e?.name !== "AbortError") erro("Não foi possível reproduzir este áudio."); }
    });
    barra.addEventListener("input", () => { if (!barra.disabled) audio.currentTime = Number(barra.value); });
    silencio?.addEventListener("click", () => {
      if (audio.volume === 0) { audio.volume = 0.65; audio.muted = false; }
      else audio.muted = !audio.muted;
    });
    ganho?.addEventListener("input", () => { audio.volume = Number(ganho.value); audio.muted = false; });
    velocidade?.addEventListener("change", () => { audio.playbackRate = Number(velocidade.value); });
    for (const nome of ["timeupdate", "durationchange", "loadedmetadata", "play", "pause", "ended", "volumechange", "ratechange", "emptied"]) audio.addEventListener(nome, atualizar);
    audio.addEventListener("playing", () => erro(""));
    audio.addEventListener("error", () => { atualizar(); if (!botao.disabled) erro("Áudio indisponível. Tente reproduzir novamente."); });
    const alteracoes = new MutationObserver(lista => {
      if (lista.some(r => r.attributeName === "src")) { tentativa++; erro(""); }
      contexto(); atualizar();
    });
    alteracoes.observe(audio, { attributes: true, attributeFilter: ["hidden", "src", "aria-label"] });
    audio.after(player);
    contexto();
    atualizar();
    audio.setAttribute("data-cy-audio-enhanced", "");
  }
  const observar = no => {
    if (no.nodeType !== 1) return;
    if (no.matches(seletor)) preparar(no);
    no.querySelectorAll(seletor).forEach(preparar);
  };
  observar(document.documentElement);
  new MutationObserver(registros => {
    for (const r of registros) for (const node of r.addedNodes) observar(node);
  }).observe(document.body, { childList: true, subtree: true });
})();
