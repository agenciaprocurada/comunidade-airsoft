import { correspondeAosFiltros, parseLimitePreco } from "../lib/filtros-achados";

let encerrar: (() => void) | undefined;

function iniciarFiltros() {
  encerrar?.();
  const form = document.querySelector<HTMLFormElement>("[data-achados-filtros]");
  const nome = form?.querySelector<HTMLInputElement>("#achados-filtro-nome");
  const minimo = form?.querySelector<HTMLInputElement>("#achados-filtro-min");
  const maximo = form?.querySelector<HTMLInputElement>("#achados-filtro-max");
  const contador = form?.querySelector<HTMLElement>("[data-achados-contador]");
  const erro = form?.querySelector<HTMLElement>("#achados-filtro-erro");
  const vazio = form?.querySelector<HTMLElement>("[data-achados-sem-resultados]");
  if (!form || !nome || !minimo || !maximo || !contador || !erro || !vazio) return;
  const controle = new AbortController();
  const { signal } = controle;

  const aplicar = () => {
    if (!form.isConnected) return;
    const min = parseLimitePreco(minimo.value);
    const max = parseLimitePreco(maximo.value);
    const invertido = min.valido && max.valido && min.centavos !== null && max.centavos !== null && min.centavos > max.centavos;
    const mensagem = !min.valido
      ? "Informe um preço mínimo válido, como 99,90. A faixa não foi aplicada."
      : !max.valido
        ? "Informe um preço máximo válido, como 99,90. A faixa não foi aplicada."
        : invertido
          ? "O preço mínimo deve ser menor ou igual ao máximo. A faixa não foi aplicada."
          : "";
    if (erro.textContent !== mensagem) erro.textContent = mensagem;
    erro.hidden = !mensagem;
    minimo.setAttribute("aria-invalid", String(!min.valido || invertido));
    maximo.setAttribute("aria-invalid", String(!max.valido || invertido));

    const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-achados-lista] > [data-achado-card]"));
    let exibidos = 0;
    for (const card of cards) {
      const textoPreco = card.dataset.preco?.trim() ?? "";
      const valor = textoPreco ? Number(textoPreco) : NaN;
      const preco = Number.isFinite(valor) && valor >= 0 ? valor : null;
      // Enquanto a faixa é inválida, o nome continua funcionando. Não transforma
      // um erro de digitação em um resultado vazio nem altera os dados do card.
      const visivel = correspondeAosFiltros(card.dataset.nome ?? "", preco, nome.value,
        !mensagem && min.valido ? min.centavos : null,
        !mensagem && max.valido ? max.centavos : null);
      card.hidden = !visivel;
      if (visivel) exibidos++;
    }
    const textoContador = `Exibindo ${exibidos} de ${cards.length}`;
    if (contador.textContent !== textoContador) contador.textContent = textoContador;
    vazio.hidden = Boolean(mensagem) || cards.length === 0 || exibidos > 0;
  };

  form.addEventListener("input", aplicar, { signal });
  form.addEventListener("submit", (evento) => { evento.preventDefault(); aplicar(); }, { signal });
  form.addEventListener("reset", (evento) => {
    evento.preventDefault();
    nome.value = "";
    minimo.value = "";
    maximo.value = "";
    aplicar();
  }, { signal });
  document.addEventListener("achados:atualizada", aplicar, { signal });
  encerrar = () => { controle.abort(); encerrar = undefined; };
  aplicar();
  form.hidden = false;
}

iniciarFiltros();
document.addEventListener("astro:page-load", iniciarFiltros);
document.addEventListener("astro:before-swap", () => encerrar?.());
