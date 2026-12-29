import { z } from "zod";

/** O que a pessoa informa no formulário. */
export const Preferencias = z.object({
  estilo: z.enum(["feminino", "masculino", "neutro"]),
  comprimento: z.enum(["tanto_faz", "manter", "pode_encurtar", "quer_alongar"]),
  manutencao: z.enum(["baixa", "media", "alta"]),
  cor: z.enum(["sem_cor", "sutil", "aberto"]),
  descoloracao: z.boolean(),
  observacoes: z.string().trim().max(500),
});
export type Preferencias = z.infer<typeof Preferencias>;

export const PedidoAnalise = z.object({
  consentimento: z.literal(true),
  preferencias: Preferencias,
  fotos: z
    .array(z.object({ angulo: z.enum(["frente", "perfil", "cabelo", "extra"]), dados: z.base64().min(100) }))
    .min(3)
    .max(6),
});
export type PedidoAnalise = z.infer<typeof PedidoAnalise>;

const Confianca = z.enum(["alta", "media", "baixa"]);

export const Analise = z.object({
  fotos_suficientes: z.boolean().describe("false se não der para avaliar com segurança o rosto E o cabelo, ou se as fotos forem de pessoas diferentes"),
  orientacao_fotos: z.string().nullable().describe("Se insuficientes: quais fotos refazer e como. Caso contrário, null"),
  rosto: z
    .object({
      formato: z.enum(["oval", "redondo", "quadrado", "retangular", "coracao", "triangular", "diamante"]),
      confianca: Confianca,
      explicacao: z.string().describe("O que nas proporções visíveis leva a esse formato, 1-2 frases"),
      proporcoes: z.string().describe("Relação entre testa, meio do rosto e queixo, e largura versus comprimento, 1-2 frases"),
      valorizar: z.array(z.string()).describe("2 a 4 traços a destacar, frases curtas"),
      objetivo_visual: z.string().describe("O que o corte deve fazer pelas proporções, em 1 frase"),
    })
    .nullable()
    .describe("null apenas se fotos_suficientes for false"),
  cabelo: z
    .object({
      curvatura: z.enum(["liso", "ondulado", "cacheado", "crespo", "nao_identificado"]),
      subtipo: z.enum(["1A", "1B", "1C", "2A", "2B", "2C", "3A", "3B", "3C", "4A", "4B", "4C"]).nullable(),
      confianca: Confianca,
      espessura: z.enum(["fino", "medio", "grosso", "nao_identificado"]),
      densidade: z.enum(["baixa", "media", "alta", "nao_identificado"]),
      comprimento: z.string(),
      cor_atual: z.string(),
      observacoes: z.string().describe("Volume, caimento, linha do cabelo e aparência dos fios, sem diagnóstico, 1-2 frases"),
    })
    .nullable(),
  coloracao: z
    .object({
      subtom: z.enum(["quente", "frio", "neutro", "nao_identificado"]),
      contraste: z.enum(["baixo", "medio", "alto"]),
      confianca: Confianca,
      explicacao: z.string().describe("1 frase, citando a influência da iluminação"),
    })
    .nullable(),
});
export type Analise = z.infer<typeof Analise>;

const comTendencia = {
  tendencia: z.boolean().describe("true somente se a pesquisa fornecida mostrar isso em alta"),
  fontes: z.array(z.int()).describe("Números das fontes da pesquisa que sustentam a tendência; vazio se nenhuma"),
};

export const Recomendacao = z.object({
  resumo: z.string().describe("Direção geral do visual, 2-3 frases, falando com a pessoa (você)"),
  cortes: z
    .array(
      z.object({
        nome: z.string(),
        descricao: z.string().describe("Como o corte fica, 1-2 frases"),
        por_que: z.string().describe("Por que harmoniza com este rosto e este cabelo, 2-3 frases"),
        pedir_no_salao: z.string().describe("Instrução técnica pronta para mostrar ao profissional: comprimentos, camadas, franja, laterais, nuca"),
        manutencao: z.string().describe("Frequência de retoque e esforço diário, 1 frase"),
        como_arrumar: z.string().describe("Finalização em casa, 1-2 frases"),
        ...comTendencia,
      }),
    )
    .describe("Exatamente 3 opções realmente distintas, da mais indicada para a menos indicada"),
  cores: z
    .array(
      z.object({
        nome: z.string(),
        hex: z.string().describe("Cor aproximada do resultado, formato #RRGGBB"),
        tecnica: z.string(),
        por_que: z.string().describe("1-2 frases"),
        manutencao: z.string().describe("1 frase"),
        exige_descoloracao: z.boolean(),
        ...comTendencia,
      }),
    )
    .describe("2 ou 3 opções; lista vazia se a pessoa não quer cor"),
  barba: z.string().nullable().describe("Sugestão de barba, só se houver barba visível ou a pessoa pedir; senão null"),
  sobrancelha: z.string().nullable(),
  cuidados: z.array(z.string()).describe("3 a 5 cuidados para este tipo de cabelo"),
  evitar: z.array(z.object({ o_que: z.string(), por_que: z.string() })).describe("1 a 3 itens"),
});
export type Recomendacao = z.infer<typeof Recomendacao>;

export type Fonte = { n: number; titulo: string; url: string };
export type Tendencias = { texto: string; fontes: Fonte[] };

export type Evento =
  | { tipo: "etapa"; etapa: "analise" | "tendencias" | "recomendacao" }
  | { tipo: "analise"; analise: Analise }
  | { tipo: "resultado"; recomendacao: Recomendacao; fontes: Fonte[]; pesquisa_ok: boolean; demo: boolean }
  | { tipo: "refazer_fotos"; mensagem: string }
  | { tipo: "erro"; mensagem: string };
