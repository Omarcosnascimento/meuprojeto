import { setTimeout as esperar } from "node:timers/promises";
import { aplicarRegras } from "./regras.ts";
import type { Evento, PedidoAnalise } from "./tipos.ts";

/** Resultado fixo para conhecer a tela sem chave. Não olha as fotos enviadas. */
export async function* executarDemo(pedido: PedidoAnalise, signal: AbortSignal): AsyncGenerator<Evento> {
  const pausa = () => esperar(900, undefined, { signal });
  yield { tipo: "etapa", etapa: "analise" };
  await pausa();
  yield {
    tipo: "analise",
    analise: {
      fotos_suficientes: true,
      orientacao_fotos: null,
      rosto: {
        formato: "coracao",
        confianca: "alta",
        explicacao: "A testa é a parte mais larga e o contorno afina de forma suave até o queixo.",
        proporcoes: "Os três terços têm altura parecida; o comprimento é um pouco maior que a largura.",
        valorizar: ["Maçãs do rosto marcadas", "Queixo delicado", "Olhar em evidência"],
        objetivo_visual: "Levar volume para a altura do queixo e suavizar a largura da testa.",
      },
      cabelo: {
        curvatura: "ondulado", subtipo: "2B", confianca: "media", espessura: "medio", densidade: "alta",
        comprimento: "Abaixo dos ombros", cor_atual: "Castanho médio",
        observacoes: "Ondas em S a partir do meio do comprimento, com mais volume nas pontas.",
      },
      coloracao: { subtom: "quente", contraste: "medio", confianca: "media", explicacao: "Tons dourados na pele, embora a luz do ambiente possa influenciar." },
    },
  };
  yield { tipo: "etapa", etapa: "tendencias" };
  await pausa();
  yield { tipo: "etapa", etapa: "recomendacao" };
  await pausa();
  const semFonte = { tendencia: false, fontes: [] };
  const r = aplicarRegras(
    {
      resumo: "Seu rosto pede movimento na altura do queixo e leveza na testa. As suas ondas já entregam esse volume; o corte só precisa colocá-lo no lugar certo.",
      cortes: [
        {
          nome: "Long bob em camadas com franja cortina", descricao: "Comprimento na clavícula, com camadas longas e franja aberta ao meio.",
          por_que: "A franja suaviza a testa e as camadas abrem na linha do queixo, equilibrando o contorno. As ondas dão corpo sem esforço.",
          pedir_no_salao: "Base reta na clavícula. Camadas longas a partir do queixo, sem desfiar demais as pontas. Franja cortina começando na altura do nariz e descendo até as maçãs.",
          manutencao: "Retoque a cada 8 a 10 semanas; franja a cada 4.", como_arrumar: "Creme leve no cabelo úmido, amasse as ondas e seque com difusor.", ...semFonte,
        },
        {
          nome: "Camadas longas em U", descricao: "Mantém o comprimento e cria movimento da altura do queixo para baixo.",
          por_que: "Preserva o tamanho e soma volume onde o rosto afina. Distribui melhor a densidade do seu cabelo.",
          pedir_no_salao: "Manter o comprimento, base em U suave. Primeira camada no queixo, mechas frontais emoldurando o rosto.",
          manutencao: "Retoque a cada 12 semanas.", como_arrumar: "Leave-in e secagem natural.", ...semFonte,
        },
        {
          nome: "Chanel na altura do queixo", descricao: "Curto, com textura e risca lateral.",
          por_que: "A linha do corte cria largura exatamente no queixo. A risca lateral quebra a simetria da testa.",
          pedir_no_salao: "Base na linha do queixo, 1 cm mais longa na frente. Camadas internas para reduzir peso. Nuca limpa.",
          manutencao: "Retoque a cada 6 semanas.", como_arrumar: "Spray de sal nas ondas e finalize com os dedos.", ...semFonte,
        },
      ],
      cores: [
        { nome: "Castanho mel", hex: "#8a5a32", tecnica: "Tonalizante", por_que: "Aquece o tom atual e conversa com o subtom quente.", manutencao: "Reaplicar a cada 6 semanas.", exige_descoloracao: false, ...semFonte },
        { nome: "Mechas caramelo", hex: "#b57a45", tecnica: "Mechas finas ao redor do rosto", por_que: "Leva luz para os olhos e para as maçãs.", manutencao: "Matização a cada 2 meses.", exige_descoloracao: true, ...semFonte },
      ],
      barba: null,
      sobrancelha: "Mantenha o arco suave e o desenho natural.",
      cuidados: ["Hidratação semanal", "Protetor térmico antes do secador", "Desembaraçar úmido, das pontas para a raiz"],
      evitar: [{ o_que: "Volume concentrado no topo", por_que: "Alarga visualmente a parte de cima do rosto." }],
    },
    { texto: "", fontes: [] },
    pedido.preferencias,
  );
  yield { tipo: "resultado", ...r, pesquisa_ok: false, demo: true };
}
