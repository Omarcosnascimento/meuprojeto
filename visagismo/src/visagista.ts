import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { PEDIDO_ANALISE, ROTULO, SISTEMA, pedidoRecomendacao, pedidoTendencias } from "./prompts.ts";
import { aplicarRegras, extrairTendencias } from "./regras.ts";
import { Analise, Recomendacao, type Evento, type PedidoAnalise, type Preferencias, type Tendencias } from "./tipos.ts";

type Beta = Anthropic.Beta.BetaMessageParam;
type Bloco = Anthropic.Beta.BetaContentBlock;

export class ErroVisivel extends Error {}

const BASE = {
  model: "claude-opus-5-6",
  max_tokens: 16000,
  // Se o modelo principal recusar por engano, a API tenta um alternativo na mesma chamada.
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

const cliente = () => new Anthropic({ timeout: 240_000 });

async function estruturado<S extends z.ZodType>(schema: S, content: string | Anthropic.Beta.BetaContentBlockParam[], signal: AbortSignal): Promise<z.infer<S>> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const r = await cliente().beta.messages.create(
      {
        ...BASE,
        system: SISTEMA,
        output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
        messages: [{ role: "user", content }],
      },
      { signal },
    );
    if (r.stop_reason === "refusal") throw new ErroVisivel("Não foi possível analisar estas fotos. Tente outras, só com o seu rosto e cabelo.");
    // Outros motivos (formato inválido, corte por tamanho) podem dar certo numa segunda chamada.
    if (r.stop_reason !== "end_turn") continue;
    const texto = r.content.findLast((b) => b.type === "text")?.text;
    if (!texto) continue;
    let bruto: unknown;
    try {
      bruto = JSON.parse(texto);
    } catch {
      continue;
    }
    const lido = schema.safeParse(bruto);
    if (lido.success) return lido.data;
  }
  throw new ErroVisivel("A análise não terminou como esperado. Tente novamente em instantes.");
}

function analisar(pedido: PedidoAnalise, signal: AbortSignal): Promise<Analise> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = pedido.fotos.flatMap((f, i) => [
    { type: "text" as const, text: `Foto ${i + 1} (${ROTULO[f.angulo]}):` },
    { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: f.dados } },
  ]);
  content.push({
    type: "text",
    text: PEDIDO_ANALISE,
  });
  return estruturado(Analise, content, signal);
}

// A pesquisa não leva fotos nem dados da pessoa, então pode ser reaproveitada entre usuários.
const cache = new Map<string, { em: number; valor: Tendencias }>();
const VALIDADE = 3 * 24 * 60 * 60 * 1000;

async function pesquisarTendencias(estilo: Preferencias["estilo"], curvatura: string, signal: AbortSignal): Promise<Tendencias> {
  const chave = `${estilo}|${curvatura}`;
  const salvo = cache.get(chave);
  if (salvo && Date.now() - salvo.em < VALIDADE) return salvo.valor;

  const messages: Beta[] = [
    {
      role: "user",
      content: pedidoTendencias(estilo, curvatura),
    },
  ];
  const blocos: Bloco[] = [];
  for (let i = 0; i < 4; i++) {
    const r = await cliente().beta.messages.create(
      {
        ...BASE,
        system: SISTEMA,
        output_config: { effort: "low" },
        tools: [
          {
            type: "web_search_20260318",
            name: "web_search",
            max_uses: 5,
            allowed_callers: ["direct"],
            user_location: { type: "approximate", country: "BR", timezone: "America/Sao_Paulo" },
          },
        ],
        messages,
      },
      { signal },
    );
    blocos.push(...r.content);
    if (r.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: r.content });
      continue;
    }
    if (r.stop_reason !== "end_turn") break;
    const valor = extrairTendencias(blocos);
    if (valor.fontes.length === 0) break;
    cache.set(chave, { em: Date.now(), valor });
    return valor;
  }
  throw new Error("pesquisa sem resultado com fontes");
}

function recomendar(analise: Analise, p: Preferencias, t: Tendencias, signal: AbortSignal): Promise<Recomendacao> {
  return estruturado(Recomendacao, pedidoRecomendacao(analise, p, t), signal);
}

export async function* executar(pedido: PedidoAnalise, signal: AbortSignal): AsyncGenerator<Evento> {
  yield { tipo: "etapa", etapa: "analise" };
  const analise = await analisar(pedido, signal);
  if (!analise.fotos_suficientes || !analise.rosto || !analise.cabelo) {
    yield { tipo: "refazer_fotos", mensagem: analise.orientacao_fotos ?? "Envie fotos mais nítidas, com o rosto e o cabelo bem visíveis." };
    return;
  }
  yield { tipo: "analise", analise };

  yield { tipo: "etapa", etapa: "tendencias" };
  let tendencias: Tendencias = { texto: "", fontes: [] };
  try {
    tendencias = await pesquisarTendencias(pedido.preferencias.estilo, analise.cabelo.curvatura, signal);
  } catch (e) {
    if (signal.aborted) throw e;
    // A recomendação vale mesmo sem tendências; a tela avisa que a pesquisa falhou.
    console.error("Pesquisa de tendências falhou:", e instanceof Error ? e.message : e);
  }

  yield { tipo: "etapa", etapa: "recomendacao" };
  const bruta = await recomendar(analise, pedido.preferencias, tendencias, signal);
  yield { tipo: "resultado", ...aplicarRegras(bruta, tendencias, pedido.preferencias), pesquisa_ok: tendencias.fontes.length > 0, demo: false };
}

export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroVisivel) return e.message;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    return "O app não conseguiu entrar na API do Claude. Confira a chave no arquivo .env.";
  if (e instanceof Anthropic.RateLimitError) return "Muitas análises ao mesmo tempo. Aguarde um minuto e tente de novo.";
  if (e instanceof Anthropic.BadRequestError && /credit/i.test(e.message)) return "A conta da API do Claude está sem créditos.";
  if (e instanceof Anthropic.APIConnectionError) return "Sem conexão com a API do Claude. Verifique a internet e tente de novo.";
  if (e instanceof Anthropic.APIError) return "A API do Claude está instável agora. Tente de novo em instantes.";
  if (e instanceof Error && /authentication|apiKey|credential/i.test(e.message))
    return "Falta configurar a chave da API do Claude. Veja o passo 2 do LEIA-ME.";
  return "Algo deu errado na análise. Tente novamente.";
}
