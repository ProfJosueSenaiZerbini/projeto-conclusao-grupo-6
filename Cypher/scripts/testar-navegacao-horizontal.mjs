import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

class No extends EventTarget {
  attrs = new Map();
  hidden = true;
  isConnected = true;
  disabled = false;
  scrollWidth = 900;
  clientWidth = 300;
  scrollLeft = 0;
  clientLeft = 0;
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  contains() { return true; }
  matches(x) { return x === ".dc-rail"; }
  getBoundingClientRect() { return { left: 0 }; }
  scrollTo({ left }) { this.scrollLeft = left; }
  focus() {}
}
function criar() {
  const rail = new No(), track = new No(), nav = new No();
  const prev = new No(), next = new No(), progress = { style: {} };
  let mouse = false;
  rail.classList = { toggle: (_, valor) => { mouse = valor; }, remove: () => { mouse = false; } };
  rail.querySelector = () => nav;
  nav.querySelector = q => ({ ".dc-rail-prev": prev, ".dc-rail-next": next, ".dc-rail-progress > span": progress }[q]);
  prev.setAttribute("aria-controls", "trilho");
  track.children = Array.from({ length: 9 }, (_, i) => ({ getBoundingClientRect: () => ({ left: i * 100 - track.scrollLeft }) }));
  return { rail, track, nav, prev, next, mouse: () => mouse };
}

const janela = new EventTarget(), doc = new EventTarget();
let atual = criar(), observacoes = 0, listenersDeResize = 0;
janela.matchMedia = () => ({ matches: true });
janela.ResizeObserver = class {
  observe() { observacoes++; }
  disconnect() { observacoes--; }
};
const registrar = janela.addEventListener.bind(janela);
const remover = janela.removeEventListener.bind(janela);
janela.addEventListener = (nome, fn, opcoes) => { if (nome === "resize") listenersDeResize++; registrar(nome, fn, opcoes); };
janela.removeEventListener = (nome, fn, opcoes) => { if (nome === "resize") listenersDeResize--; remover(nome, fn, opcoes); };
doc.querySelectorAll = () => [atual.rail];
doc.getElementById = () => atual.track;
vm.runInNewContext(fs.readFileSync("public/js/navegacao-horizontal.js", "utf8"), {
  window: janela, document: doc, ResizeObserver: janela.ResizeObserver,
  getComputedStyle: () => ({ scrollPaddingLeft: "0" }),
  setTimeout, clearTimeout, requestAnimationFrame: cb => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
});
const evento = (no, tipo, propriedades = {}) => {
  const e = new Event(tipo, { cancelable: true });
  for (const [nome, valor] of Object.entries(propriedades)) Object.defineProperty(e, nome, { value: valor });
  no.dispatchEvent(e);
  return e;
};
assert.equal(atual.nav.hidden, false);
assert.equal(atual.prev.disabled, true);
assert.equal(atual.next.disabled, false);
assert.equal(atual.mouse(), false);
evento(atual.rail, "pointerenter", { pointerType: "mouse" });
assert.equal(atual.mouse(), true);
evento(atual.next, "click");
assert.equal(atual.track.scrollLeft, 300);
assert.equal(atual.prev.disabled, false);
evento(atual.rail, "pointerleave");
assert.equal(atual.mouse(), false);
evento(atual.rail, "pointerenter", { pointerType: "touch" });
assert.equal(atual.mouse(), false);
assert.ok(evento(atual.rail, "keydown", { key: "End", target: atual.track }).defaultPrevented);
assert.equal(atual.track.scrollLeft, 600);
assert.equal(atual.next.disabled, true);
evento(atual.rail, "keydown", { key: "Home", target: atual.track });
assert.equal(atual.track.scrollLeft, 0);
atual.rail.isConnected = false;
atual = criar();
evento(doc, "cypher:atualizar-trilhos");
evento(doc, "cypher:atualizar-trilhos");
assert.equal(observacoes, 1);
assert.equal(listenersDeResize, 1);
evento(atual.next, "click");
assert.equal(atual.track.scrollLeft, 300);
console.log("OK: hover exclusivo do mouse, navegação por direção e teclado, trilho reiniciado após filtros sem duplicar eventos.");
