import "./compartilhar-achado";

const INTERVALO = 60_000;
let ultimaConsulta = Date.now();
let consultando = false;
let timer: ReturnType<typeof setInterval> | undefined;

function listaEstruturada(doc: Document): HTMLScriptElement | undefined {
  return Array.from(doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'))
    .find((script) => {
      try { return JSON.parse(script.textContent ?? "null")?.["@type"] === "ItemList"; }
      catch { return false; }
    });
}

function emUso(vitrine: HTMLElement): boolean {
  const ativo = document.activeElement;
  const editandoOuTeclado = ativo?.matches(":focus-visible, input, select, textarea, [contenteditable='true']");
  return Boolean(document.querySelector("dialog[open]")) || Boolean(editandoOuTeclado && (
    vitrine.contains(ativo) || document.querySelector("[data-achados-cabecalho]")?.contains(ativo)
  ));
}

async function atualizar() {
  const vitrine = document.querySelector<HTMLElement>("#achados-vitrine");
  if (!vitrine || consultando || document.visibilityState !== "visible" ||
    Date.now() - ultimaConsulta < INTERVALO || emUso(vitrine)) return;

  consultando = true;
  ultimaConsulta = Date.now();
  try {
    const resposta = await fetch(window.location.href, {
      cache: "no-store", credentials: "same-origin", redirect: "error",
      headers: { Accept: "text/html" }, signal: AbortSignal.timeout(12_000),
    });
    if (!resposta.ok || !resposta.headers.get("content-type")?.includes("text/html")) return;
    const pagina = new DOMParser().parseFromString(await resposta.text(), "text/html");
    const nova = pagina.querySelector<HTMLElement>("#achados-vitrine");
    if (!nova || nova.dataset.achadosCarregado !== "true" ||
      !/^\d+$/.test(nova.dataset.achadosTotal ?? "") ||
      nova.querySelectorAll("[data-achado-card]").length !== Number(nova.dataset.achadosTotal) ||
      !nova.dataset.achadosVersao || nova.dataset.achadosVersao === vitrine.dataset.achadosVersao ||
      !vitrine.isConnected || document.visibilityState !== "visible" || emUso(vitrine)) return;

    // Os comportamentos de compartilhamento são delegados ao documento.
    // Scripts da resposta não são executados ao trocar os cards.
    nova.querySelectorAll("script").forEach((script) => script.remove());
    vitrine.replaceChildren(...Array.from(nova.childNodes, (no) => document.importNode(no, true)));
    vitrine.dataset.achadosVersao = nova.dataset.achadosVersao;
    vitrine.dataset.achadosTotal = nova.dataset.achadosTotal;

    const cabecalho = document.querySelector("[data-achados-cabecalho]");
    const novoCabecalho = pagina.querySelector("[data-achados-cabecalho]");
    if (cabecalho && novoCabecalho) {
      cabecalho.replaceChildren(...Array.from(novoCabecalho.childNodes, (no) => document.importNode(no, true)));
    }

    const listaAtual = listaEstruturada(document);
    const novaLista = listaEstruturada(pagina);
    if (novaLista) {
      const copia = document.importNode(novaLista, true);
      if (listaAtual) listaAtual.replaceWith(copia);
      else document.head.append(copia);
    } else listaAtual?.remove();

    const robots = document.querySelector('meta[name="robots"]');
    const novosRobots = pagina.querySelector('meta[name="robots"]');
    if (novosRobots) {
      const copia = document.importNode(novosRobots, true);
      if (robots) robots.replaceWith(copia);
      else document.head.append(copia);
    } else robots?.remove();

    // Os filtros ficam fora da área substituída e reaplicam seus valores
    // à nova lista antes de ela ser apresentada ao visitante.
    document.dispatchEvent(new CustomEvent("achados:atualizada"));
  } catch {
    // Mantém a lista atual em falhas de rede; a próxima consulta tentará de novo.
  } finally { consultando = false; }
}

function acompanhar() {
  if (!timer) timer = setInterval(() => { void atualizar(); }, INTERVALO);
  void atualizar();
}

acompanhar();
document.addEventListener("visibilitychange", () => { if (!document.hidden) void atualizar(); });
document.addEventListener("close", () => { void atualizar(); }, true);
window.addEventListener("pageshow", acompanhar);
window.addEventListener("pagehide", () => { if (timer) clearInterval(timer); timer = undefined; });
