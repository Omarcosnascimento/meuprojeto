import type { Fonte, Preferencias, Recomendacao, Tendencias } from "./tipos.ts";

/** Confere a assinatura do arquivo: o navegador sempre envia JPEG já redimensionado. */
export function ehJpeg(base64: string): boolean {
  const b = Buffer.from(base64.slice(0, 8), "base64");
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

/**
 * Garante em código o que não pode depender só do modelo: "em alta" exige fonte
 * real, e os limites que a pessoa impôs para cor são respeitados.
 */
export function aplicarRegras(
  r: Recomendacao,
  t: Tendencias,
  p: Preferencias,
): { recomendacao: Recomendacao; fontes: Fonte[] } {
  const existentes = new Set(t.fontes.map((f) => f.n));
  const conferir = <T extends { tendencia: boolean; fontes: number[] }>(item: T): T => {
    const fontes = [...new Set(item.fontes)].filter((n) => existentes.has(n));
    const tendencia = item.tendencia && fontes.length > 0;
    return { ...item, tendencia, fontes: tendencia ? fontes : [] };
  };
  const cortes = r.cortes.slice(0, 3).map(conferir);
  const cores =
    p.cor === "sem_cor"
      ? []
      : r.cores
          .filter((c) => p.descoloracao || !c.exige_descoloracao)
          .slice(0, 3)
          .map(conferir)
          .map((c) => ({ ...c, hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#6b5a4e" }));
  const usadas = new Set([...cortes, ...cores].flatMap((i) => i.fontes));
  return { recomendacao: { ...r, cortes, cores }, fontes: t.fontes.filter((f) => usadas.has(f.n)) };
}

type BlocoTexto = { type: string; text?: string; citations?: ReadonlyArray<{ type: string; url?: string; title?: string | null }> | null };

/** Junta os textos da pesquisa e troca as citações da API por marcadores [n]. */
export function extrairTendencias(blocos: readonly BlocoTexto[]): Tendencias {
  const fontes: Fonte[] = [];
  let texto = "";
  for (const b of blocos) {
    if (b.type !== "text" || !b.text) continue;
    texto += b.text;
    const numeros = new Set<number>();
    for (const c of b.citations ?? []) {
      if (c.type !== "web_search_result_location" || !c.url || !/^https?:\/\//.test(c.url)) continue;
      let fonte = fontes.find((f) => f.url === c.url);
      if (!fonte) {
        fonte = { n: fontes.length + 1, titulo: c.title || new URL(c.url).hostname, url: c.url };
        fontes.push(fonte);
      }
      numeros.add(fonte.n);
    }
    if (numeros.size) texto += ` [${[...numeros].join(", ")}]`;
  }
  return { texto: texto.trim(), fontes };
}
