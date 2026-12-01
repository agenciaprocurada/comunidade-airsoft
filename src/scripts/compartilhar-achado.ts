import { ehLoja, formatarPreco, ROTULO_LOJA, type Oferta } from "../lib/achados";
import { gerarTextoCompartilhamento, linkWhatsApp } from "../lib/compartilhar-achado";

type OfertaCompartilhavel = Pick<Oferta, "loja" | "url" | "preco">;
type DadosCompartilhamento = { nome: string; inicial: number; ofertas: OfertaCompartilhavel[] };
type Dialogo = {
  elemento: HTMLDialogElement;
  produto: HTMLElement;
  loja: HTMLSelectElement;
  lojas: HTMLElement;
  lojaUnica: HTMLElement;
  mensagem: HTMLTextAreaElement;
  copiar: HTMLButtonElement;
  whatsapp: HTMLAnchorElement;
  aviso: HTMLElement;
};

let dialogo: Dialogo | null = null;
let dadosAtuais: DadosCompartilhamento | null = null;
let origem: HTMLButtonElement | null = null;
let overflowAnterior = "";

function lerDados(botao: HTMLButtonElement): DadosCompartilhamento | null {
  try {
    const dados = JSON.parse(botao.dataset.achadoCompartilhar ?? "");
    if (typeof dados.nome !== "string" || !Array.isArray(dados.ofertas) || dados.ofertas.length === 0) return null;
    if (!dados.ofertas.every((o: OfertaCompartilhavel) => o && ehLoja(o.loja) && typeof o.url === "string" && o.url.length > 0 && (o.preco === null || (typeof o.preco === "number" && Number.isFinite(o.preco))))) return null;
    return { nome: dados.nome, ofertas: dados.ofertas, inicial: Number.isInteger(dados.inicial) && dados.inicial >= 0 && dados.inicial < dados.ofertas.length ? dados.inicial : 0 };
  } catch { return null; }
}

function atualizarMensagem() {
  if (!dialogo || !dadosAtuais) return;
  const oferta = dadosAtuais.ofertas[Number(dialogo.loja.value)];
  if (!oferta) return;
  const mensagem = gerarTextoCompartilhamento(dadosAtuais.nome, oferta);
  dialogo.mensagem.value = mensagem;
  dialogo.whatsapp.href = linkWhatsApp(mensagem);
  dialogo.lojaUnica.textContent = `Loja: ${ROTULO_LOJA[oferta.loja]}`;
  dialogo.aviso.textContent = "";
}

function criarDialogo(): Dialogo {
  if (dialogo?.elemento.isConnected) return dialogo;
  const elemento = document.createElement("dialog");
  elemento.className = "achado-share-dialog";
  elemento.id = "compartilhar-achado-dialog";
  elemento.setAttribute("aria-labelledby", "achado-share-title");
  elemento.setAttribute("aria-describedby", "achado-share-description");
  // Somente marcação fixa. Nome, ofertas e URLs entram por textContent/value.
  elemento.innerHTML = `
    <div class="achado-share-content">
      <div class="achado-share-header">
        <div>
          <h2 id="achado-share-title" class="achado-share-title">Compartilhar achado</h2>
          <p class="achado-share-product" data-share-product></p>
        </div>
        <button type="button" class="achado-share-close" data-share-close aria-label="Fechar compartilhamento">×</button>
      </div>
      <p id="achado-share-description" class="achado-share-description">Confira a mensagem antes de compartilhar este achado da Comunidade AIRSOFT.</p>
      <div class="achado-share-store" data-share-stores>
        <label for="achado-share-store" class="achado-share-label">Loja para compartilhar</label>
        <select id="achado-share-store" data-share-store></select>
      </div>
      <p class="achado-share-single-store" data-share-single-store></p>
      <label for="achado-share-message" class="achado-share-label">Mensagem para compartilhar</label>
      <textarea id="achado-share-message" data-share-message rows="9" readonly wrap="soft"></textarea>
      <div class="achado-share-actions">
        <button type="button" class="achado-share-action achado-share-copy" data-share-copy>Copiar mensagem</button>
        <a class="achado-share-action achado-share-whatsapp" data-share-whatsapp data-astro-prefetch="false" target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div>
      <p class="achado-share-status" data-share-status role="status" aria-live="polite" aria-atomic="true"></p>
      <p class="achado-share-note">O WhatsApp abre com a mensagem pronta. Você escolhe para quem enviar.</p>
    </div>`;
  document.body.append(elemento);
  const achar = <T extends Element>(seletor: string) => elemento.querySelector<T>(seletor)!;
  const criado: Dialogo = {
    elemento, produto: achar("[data-share-product]"), loja: achar("[data-share-store]"), lojas: achar("[data-share-stores]"),
    lojaUnica: achar("[data-share-single-store]"), mensagem: achar("[data-share-message]"), copiar: achar("[data-share-copy]"),
    whatsapp: achar("[data-share-whatsapp]"), aviso: achar("[data-share-status]"),
  };
  achar<HTMLButtonElement>("[data-share-close]").addEventListener("click", () => elemento.close());
  elemento.addEventListener("cancel", event => { event.preventDefault(); elemento.close(); });
  elemento.addEventListener("close", () => {
    document.documentElement.style.overflow = overflowAnterior;
    if (origem?.isConnected) origem.focus({ preventScroll: true });
    criado.aviso.textContent = "";
  });
  let iniciouFora = false;
  const fora = (event: MouseEvent) => {
    const r = elemento.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  };
  elemento.addEventListener("pointerdown", event => { iniciouFora = event.target === elemento && fora(event); });
  elemento.addEventListener("click", event => {
    if (iniciouFora && event.target === elemento && fora(event)) elemento.close();
    iniciouFora = false;
  });
  criado.loja.addEventListener("change", atualizarMensagem);
  criado.copiar.addEventListener("click", async () => {
    const mensagem = criado.mensagem.value;
    criado.copiar.disabled = true;
    try {
      await navigator.clipboard.writeText(mensagem);
      if (elemento.open && criado.mensagem.value === mensagem) criado.aviso.textContent = "Mensagem copiada.";
    } catch {
      if (elemento.open && criado.mensagem.value === mensagem) {
        criado.mensagem.focus({ preventScroll: true });
        criado.mensagem.select();
        criado.mensagem.setSelectionRange(0, mensagem.length);
        criado.aviso.textContent = "Não foi possível copiar automaticamente. O texto está selecionado; use Copiar no seu dispositivo.";
      }
    } finally { criado.copiar.disabled = false; }
  });
  dialogo = criado;
  return criado;
}

document.addEventListener("click", event => {
  if (!(event.target instanceof Element)) return;
  const botao = event.target.closest<HTMLButtonElement>("button[data-achado-compartilhar]");
  if (!botao) return;
  const dados = lerDados(botao);
  if (!dados) return;
  event.preventDefault();
  const atual = criarDialogo();
  dadosAtuais = dados;
  origem = botao;
  atual.produto.textContent = dados.nome;
  atual.loja.replaceChildren(...dados.ofertas.map((oferta, i) => {
    const option = document.createElement("option");
    option.value = String(i);
    const preco = formatarPreco(oferta.preco);
    option.textContent = `${ROTULO_LOJA[oferta.loja]}${preco ? ` · ${preco}` : ""}`;
    return option;
  }));
  atual.loja.value = String(dados.inicial);
  atual.lojas.hidden = dados.ofertas.length < 2;
  atual.lojaUnica.hidden = dados.ofertas.length > 1;
  atualizarMensagem();
  botao.setAttribute("aria-controls", atual.elemento.id);
  if (!atual.elemento.open) {
    overflowAnterior = document.documentElement.style.overflow;
    atual.elemento.showModal();
    document.documentElement.style.overflow = "hidden";
  }
  (dados.ofertas.length > 1 ? atual.loja : atual.mensagem).focus({ preventScroll: true });
});

document.addEventListener("astro:before-swap", () => { if (dialogo?.elemento.open) dialogo.elemento.close(); });
