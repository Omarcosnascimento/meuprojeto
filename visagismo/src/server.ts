import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { executarDemo } from "./demo.ts";
import { ehJpeg } from "./regras.ts";
import { PedidoAnalise, type Evento } from "./tipos.ts";
import { executar, mensagemDeErro } from "./visagista.ts";

const caminho = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

export function criarApp(fluxo: (p: PedidoAnalise, s: AbortSignal) => AsyncGenerator<Evento>, limitePorHora = 10) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  app.use(express.static(caminho("public")));
  app.use("/fonte", express.static(caminho("node_modules/@fontsource-variable/bricolage-grotesque/files")));

  // Cada análise custa dinheiro na API: o limite evita abuso se o app for publicado.
  const limite = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: limitePorHora,
    legacyHeaders: false,
    message: { mensagem: "Você atingiu o limite de análises por hora. Tente mais tarde." },
  });

  app.post("/api/analise", limite, express.json({ limit: "15mb" }), async (req, res) => {
    const pedido = PedidoAnalise.safeParse(req.body);
    if (!pedido.success || !pedido.data.fotos.every((f) => ehJpeg(f.dados))) {
      res.status(400).json({ mensagem: "Envie de 3 a 6 fotos válidas e aceite o uso das imagens." });
      return;
    }
    const aborto = new AbortController();
    res.on("close", () => aborto.abort());
    res.set({ "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    const enviar = (e: Evento) => res.write(JSON.stringify(e) + "\n");
    try {
      for await (const evento of fluxo(pedido.data, aborto.signal)) enviar(evento);
    } catch (e) {
      if (aborto.signal.aborted) return;
      console.error("Falha na análise:", e instanceof Error ? e.message : e);
      enviar({ tipo: "erro", mensagem: mensagemDeErro(e) });
    }
    res.end();
  });

  app.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const grande = err.status === 413;
    res.status(err.status ?? 500).json({ mensagem: grande ? "As fotos são grandes demais." : "Não foi possível ler o pedido." });
  });
  return app;
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync(caminho(".env"))) process.loadEnvFile(caminho(".env"));
  const demo = process.argv.includes("--demo");
  const host = process.env.HOST || "127.0.0.1";
  const servidor = criarApp(demo ? executarDemo : executar).listen(Number(process.env.PORT || 3000), host, (erro?: Error) => {
    if (erro) {
      console.error("Não foi possível iniciar:", erro.message);
      process.exit(1);
    }
    console.log(`Visagismo ${demo ? "(demonstração) " : ""}em http://localhost:${(servidor.address() as AddressInfo).port}`);
  });
}
