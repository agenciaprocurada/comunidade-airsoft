import { CARROSSEL_MOSTRA, embaralhar } from "../lib/achados";

const INTERVALO = 60_000;
let encerrar: (() => void) | undefined;

function acompanhar() {
  encerrar?.();
  const caixas = Array.from(document.querySelectorAll<HTMLElement>(".carrossel-achados[data-vitrine-versao]"));
  if (!caixas.length) return;

  const controle = new AbortController();
  const { signal } = controle;
  let consultando = false;
  const atualizadores: (() => void)[] = [];
  const observador = new ResizeObserver(() => atualizadores.forEach((atualizar) => atualizar()));

  for (const caixa of caixas) {
    const trilho = caixa.querySelector<HTMLElement>("[data-trilho]");
    if (!trilho) continue;
    const setas = caixa.querySelectorAll<HTMLButtonElement>("[data-seta]");
    const atualizar = () => {
      const fim = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 2;
      const rola = trilho.scrollWidth > trilho.clientWidth + 2;
      for (const seta of setas) {
        seta.hidden = !rola || (Number(seta.dataset.seta) < 0 ? trilho.scrollLeft <= 2 : fim);
      }
    };
    for (const seta of setas) {
      seta.addEventListener("click", () => {
        trilho.scrollBy({ left: Number(seta.dataset.seta) * trilho.clientWidth * 0.9, behavior: "smooth" });
      }, { signal });
    }
    trilho.addEventListener("scroll", atualizar, { passive: true, signal });
    observador.observe(trilho);
    atualizadores.push(atualizar);
    atualizar();
  }

  async function renovar() {
    if (consultando || document.hidden || signal.aborted) return;
    consultando = true;
    const pedido = new AbortController();
    const prazo = setTimeout(() => pedido.abort(), 12_000);
    const cancelar = () => pedido.abort();
    signal.addEventListener("abort", cancelar, { once: true });
    try {
      const resposta = await fetch("/api/achados/vitrine", {
        cache: "no-store", credentials: "omit", redirect: "error",
        headers: { Accept: "text/html" }, signal: pedido.signal,
      });
      if (!resposta.ok || !resposta.headers.get("content-type")?.includes("text/html")) return;
      const pagina = new DOMParser().parseFromString(await resposta.text(), "text/html");
      const nova = pagina.querySelector<HTMLElement>('[data-vitrine-carregada="true"] .carrossel-achados[data-vitrine-versao]');
      const novoTrilho = nova?.querySelector("[data-trilho]");
      if (!nova || !novoTrilho || signal.aborted || document.hidden) return;
      // Nunca executa scripts da resposta. Os controles ficam no DOM original,
      // e Compartilhar já atende os novos botões por delegação ao documento.
      novoTrilho.querySelectorAll("script").forEach((script) => script.remove());
      for (const caixa of caixas) {
        const foco = document.activeElement;
        const emUso = foco instanceof HTMLElement && caixa.contains(foco) &&
          foco.matches(':focus-visible, input, textarea, select, [contenteditable="true"]');
        if (!caixa.isConnected || caixa.dataset.vitrineVersao === nova.dataset.vitrineVersao ||
          emUso || document.querySelector("dialog[open]")) continue;
        const trilho = caixa.querySelector<HTMLElement>("[data-trilho]");
        if (!trilho) continue;
        const itens = embaralhar(Array.from(novoTrilho.children, (item) => document.importNode(item, true) as HTMLElement));
        itens.forEach((item, indice) => { item.hidden = indice >= CARROSSEL_MOSTRA; });
        trilho.replaceChildren(...itens);
        trilho.scrollLeft = 0;
        caixa.hidden = itens.length === 0;
        const recipiente = caixa.closest<HTMLElement>("[data-carrossel-container]");
        if (recipiente) recipiente.hidden = caixa.hidden;
        caixa.dataset.vitrineVersao = nova.dataset.vitrineVersao;
      }
      atualizadores.forEach((atualizar) => atualizar());
    } catch {
      // Falhas transitórias preservam os cards; a próxima consulta tenta de novo.
    } finally {
      clearTimeout(prazo);
      signal.removeEventListener("abort", cancelar);
      consultando = false;
    }
  }

  const timer = setInterval(() => { void renovar(); }, INTERVALO);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void renovar(); }, { signal });
  encerrar = () => {
    controle.abort();
    clearInterval(timer);
    observador.disconnect();
    encerrar = undefined;
  };
  void renovar();
}

acompanhar();
document.addEventListener("astro:page-load", acompanhar);
document.addEventListener("astro:before-swap", () => encerrar?.());
window.addEventListener("pageshow", (evento) => { if (evento.persisted) acompanhar(); });
window.addEventListener("pagehide", () => encerrar?.());
