// Motor da página publicada no Claude: usa a conta de quem abre, sem servidor nem chave.
import { ESQUEMAS } from "./esquemas.js";
import { PEDIDO_ANALISE, ROTULO, SISTEMA, pedidoRecomendacao, pedidoTendencias } from "./prompts.js";
import { aplicarRegras } from "./regras.js";
import { DATA, tendenciasSalvas } from "./tendencias.js";

export const SALVAR = {
  rotulo: "Copiar resultado",
  acao: (artigo) => navigator.clipboard.writeText(artigo.innerText).then(() => "Copiado", () => "Não foi possível copiar"),
};
export const verificarAcesso = () => "";

const visivel = (mensagem) => Object.assign(new Error(mensagem), { visivel: true });
const MENSAGENS = {
  not_granted: "Você precisa permitir que a página use o Claude. Recarregue a página e aceite o pedido.",
  sampling_disabled: "O Claude não está disponível para a sua conta nesta página.",
  images_unavailable: "Não é possível enviar fotos ao Claude por aqui. Abra o link no navegador, com a sua conta Claude.",
  image_rejected: "Uma das fotos não foi aceita. Troque por outra.",
  rate_limited: "Você atingiu o limite de uso do Claude por enquanto. Tente mais tarde.",
  session_expired: "A sua sessão expirou. Entre de novo na sua conta Claude.",
  refused: "Não foi possível analisar estas fotos. Tente outras, só com o seu rosto e cabelo.",
};
function traduzir(e, signal) {
  if (signal.aborted || e?.code === "cancelled") return new DOMException("Cancelado", "AbortError");
  if (e?.visivel) return e;
  console.error("Claude:", e?.code, e?.message);
  return visivel(MENSAGENS[e?.code] ?? "A análise não terminou como esperado. Tente novamente em instantes.");
}

/** Confere a resposta contra o JSON Schema gerado de src/tipos.ts (só o que ele usa). */
export function confere(v, s) {
  if (s.anyOf) return s.anyOf.some((o) => confere(v, o));
  if (s.enum) return s.enum.includes(v);
  return [s.type].flat().some((tipo) => {
    if (tipo === "null") return v === null;
    if (tipo === "array") return Array.isArray(v) && v.every((x) => confere(x, s.items));
    if (tipo === "integer") return Number.isInteger(v);
    if (tipo === "object") return v !== null && typeof v === "object" && s.required.every((k) => k in v && confere(v[k], s.properties[k]));
    return typeof v === tipo;
  });
}

async function estruturado(sample, esquema, pedido, opcoes) {
  const texto = `${SISTEMA}\n\n${pedido}\n\nResponda somente com um objeto JSON que siga este JSON Schema, com todos os campos e os valores de enum escritos exatamente assim:\n${JSON.stringify(esquema)}`;
  const v = await sample.json(texto, opcoes);
  if (!confere(v, esquema)) throw visivel("O Claude respondeu fora do formato esperado. Tente novamente.");
  return v;
}

function paraBlob({ dados }) {
  return new Blob([Uint8Array.from(atob(dados), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}

/** Numera as fontes e escreve a lista no mesmo formato que o servidor usa. */
function numerar(itens) {
  const fontes = [];
  const linhas = itens.map((i) => {
    let f = fontes.find((x) => x.url === i.url);
    if (!f) fontes.push((f = { n: fontes.length + 1, titulo: i.titulo, url: i.url }));
    return `- ${i.nome}: ${i.descricao} [${f.n}]`;
  });
  return { texto: linhas.join("\n"), fontes };
}

const limpar = (u) => u.replace(/[?#].*$/, "").replace(/\/$/, "");

async function pesquisar(sample, limites, estilo, curvatura, signal) {
  const salvas = { ...numerar(tendenciasSalvas(estilo, curvatura)), nota: `Tendências pesquisadas em ${DATA}.` };
  if (!limites.webSearch) return salvas;
  try {
    const { text, sources = [] } = await sample(
      `${pedidoTendencias(estilo, curvatura)}\n\nTermine com um array JSON, sem nada depois: [{"nome": "...", "descricao": "...", "url": "https://..."}], em que url é a página da pesquisa que sustenta o item.`,
      { webSearch: true, signal, cache: { gcTime: 24 * 60 * 60 * 1000 } },
    );
    const lista = JSON.parse(text.slice(text.indexOf("[{"), text.lastIndexOf("]") + 1));
    // Só vale item cuja página apareceu mesmo na pesquisa.
    const itens = lista.flatMap((i) => {
      const f = sources.find((s) => /^https?:\/\//.test(s.url) && limpar(s.url) === limpar(String(i.url)));
      return f ? [{ nome: String(i.nome), descricao: String(i.descricao), titulo: f.title || new URL(f.url).hostname, url: f.url }] : [];
    });
    return itens.length >= 4 ? { ...numerar(itens), nota: "Tendências pesquisadas agora na web." } : salvas;
  } catch (e) {
    if (signal.aborted) throw e;
    console.warn("Pesquisa ao vivo falhou; usando a pesquisa salva.", e?.code ?? e);
    return salvas;
  }
}

export async function* executar({ fotos, preferencias }, signal) {
  try {
    yield { tipo: "etapa", etapa: "analise" };
    const sample = await window.claude?.use("sample");
    if (!sample) throw visivel("Para analisar, abra esta página no claude.ai, com a sua conta Claude.");
    const limites = await sample.limits();
    if (!limites.images) throw { code: "images_unavailable" };
    const usadas = fotos.slice(0, limites.images.maxCount);
    if (usadas.length < 3) throw { code: "images_unavailable" };

    const ordem = usadas.map((f, i) => `Foto ${i + 1}: ${ROTULO[f.angulo]}`).join("\n");
    const analise = await estruturado(sample, ESQUEMAS.analise, `${ordem}\n\n${PEDIDO_ANALISE}`, { images: usadas.map(paraBlob), signal });
    if (!analise.fotos_suficientes || !analise.rosto || !analise.cabelo) {
      yield { tipo: "refazer_fotos", mensagem: analise.orientacao_fotos ?? "Envie fotos mais nítidas, com o rosto e o cabelo bem visíveis." };
      return;
    }
    yield { tipo: "analise", analise };

    yield { tipo: "etapa", etapa: "tendencias" };
    const { nota, ...tendencias } = await pesquisar(sample, limites, preferencias.estilo, analise.cabelo.curvatura, signal);

    yield { tipo: "etapa", etapa: "recomendacao" };
    const bruta = await estruturado(sample, ESQUEMAS.recomendacao, pedidoRecomendacao(analise, preferencias, tendencias), { signal });
    yield { tipo: "resultado", ...aplicarRegras(bruta, tendencias, preferencias), pesquisa_ok: true, demo: false, nota };
  } catch (e) {
    throw traduzir(e, signal);
  }
}
