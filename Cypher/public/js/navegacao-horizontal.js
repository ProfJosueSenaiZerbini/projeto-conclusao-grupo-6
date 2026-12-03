(() => {
  const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  // CSS hover may stick after a tap on hybrid devices. Track mouse input explicitly.
  function iniciarHover(carrossel) {
    const mostrarSetas = event =>
      carrossel.classList.toggle("dc-mouse-over", event.pointerType === "mouse");
    carrossel.addEventListener("pointerenter", mostrarSetas);
    carrossel.addEventListener("pointermove", mostrarSetas, { passive: true });
    carrossel.addEventListener("pointerdown", mostrarSetas, { passive: true });
    carrossel.addEventListener("pointerleave", () =>
      carrossel.classList.remove("dc-mouse-over")
    );
  }
  function iniciarTrilho(rail) {
    const nav = rail.querySelector(".dc-rail-nav");
    const previous = nav?.querySelector(".dc-rail-prev");
    const next = nav?.querySelector(".dc-rail-next");
    const track = previous && document.getElementById(previous.getAttribute("aria-controls"));
    const progress = nav?.querySelector(".dc-rail-progress > span");
    if (!track || !previous || !next || !rail.contains(track)) return;

    const tolerance = 2;
    let queuedTarget;
    let settleTimer;
    let frame;
    const limit = () => Math.max(0, track.scrollWidth - track.clientWidth);
    const clamp = value => Math.min(limit(), Math.max(0, value));
    const resetTarget = () => {
      queuedTarget = undefined;
      clearTimeout(settleTimer);
    };

    function update() {
      const max = limit();
      const position = clamp(track.scrollLeft);
      const canGoBack = position > tolerance;
      const canGoOn = position < max - tolerance;
      const focused = document.activeElement;
      nav.hidden = max <= tolerance;
      if (nav.hidden) track.removeAttribute("aria-description");
      else track.setAttribute("aria-description", "Use as setas do teclado para navegar pelos itens.");
      // Preserve keyboard focus before a control becomes unavailable at either end.
      if (focused === previous && !canGoBack) {
        if (canGoOn) next.disabled = false;
        (canGoOn ? next : track).focus({ preventScroll: true });
      } else if (focused === next && !canGoOn) {
        if (canGoBack) previous.disabled = false;
        (canGoBack ? previous : track).focus({ preventScroll: true });
      }
      previous.disabled = !canGoBack;
      next.disabled = !canGoOn;
      if (!progress || nav.hidden) return;
      const visible = track.clientWidth / track.scrollWidth;
      progress.style.width = (visible * 100) + "%";
      progress.style.left = (position / max * (1 - visible) * 100) + "%";
    }
    function scheduleUpdate() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }
    function scrollTo(target) {
      queuedTarget = clamp(target);
      clearTimeout(settleTimer);
      const reduced = movimentoReduzido.matches;
      track.scrollTo({ left: queuedTarget, behavior: reduced ? "instant" : "smooth" });
      if (reduced) {
        resetTarget();
        update();
      } else {
        settleTimer = setTimeout(resetTarget, 650);
      }
    }
    function move(direction, byItem = false) {
      const position = queuedTarget ?? clamp(track.scrollLeft);
      const rect = track.getBoundingClientRect();
      const padding = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      const starts = [0, ...Array.from(track.children, item =>
        clamp(item.getBoundingClientRect().left - rect.left + track.scrollLeft - track.clientLeft - padding)
      ), limit()];
      const ahead = starts.filter(start => direction * (start - position) > tolerance);
      if (!ahead.length) return;
      const candidates = direction > 0 ? ahead : ahead.reverse();
      const onePage = Math.max(0, track.clientWidth - padding * 2);
      scrollTo(byItem ? candidates[0] : (
        candidates.filter(start => Math.abs(start - position) <= onePage + tolerance).at(-1) ?? candidates[0]
      ));
    }

    previous.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    rail.addEventListener("keydown", event => {
      if (![track, previous, next].includes(event.target) ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) ||
          limit() <= tolerance) return;
      event.preventDefault();
      if (event.key === "Home" || event.key === "End") scrollTo(event.key === "Home" ? 0 : limit());
      else move(event.key === "ArrowRight" ? 1 : -1, true);
    });
    track.addEventListener("scroll", scheduleUpdate, { passive: true });
    track.addEventListener("scrollend", () => { resetTarget(); update(); });
    track.addEventListener("pointerdown", resetTarget, { passive: true });
    track.addEventListener("wheel", resetTarget, { passive: true });
    const observer = window.ResizeObserver ? new ResizeObserver(scheduleUpdate) : null;
    observer?.observe(track);
    const resized = () => { resetTarget(); scheduleUpdate(); };
    window.addEventListener("resize", resized, { passive: true });
    update();
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resized);
      resetTarget();
      cancelAnimationFrame(frame);
    };
  }

  const ativos = new Map();
  function atualizarTrilhos() {
    for (const [no, limpar] of ativos) {
      if (!no.isConnected) { limpar?.(); ativos.delete(no); }
    }
    document.querySelectorAll(".dc-rail, .dc-feature").forEach(no => {
      if (ativos.has(no)) return;
      iniciarHover(no);
      ativos.set(no, no.matches(".dc-rail") ? iniciarTrilho(no) : undefined);
    });
  }
  document.addEventListener("cypher:atualizar-trilhos", atualizarTrilhos);
  atualizarTrilhos();
})();
