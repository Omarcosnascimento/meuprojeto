// Pesquisa feita em 29/12/2026, usada quando a pessoa não tem pesquisa na web nesta página.
export const DATA = "29/12/2026";
const cea = ["C&A Blog", "https://blog.cea.com.br/corte-de-cabelo-feminino-para-2027/"];
const blonde = ["The Blonde Concept", "https://theblondeconcept.com.br/cortes-de-cabelo-feminino-2027/"];
const visagio = ["Visagio", "https://visagio.app.br/tendencias-de-cabelo-2027/"];
const anaMaria = ["Revista Ana Maria", "https://revistaanamaria.com.br/dicas-de-beleza/cortes-de-cabelo-2027/"];
const alcides = ["Don Alcides", "https://blog.donalcides.com.br/cortes-de-cabelo-masculino/"];
const roopil = ["Roopil", "https://www.roopil.com/blog/tendencias-cortes-masculinos-2027-barbeiros"];
const black = ["Black House", "https://blackhousebarber.com.br/blog/cortes-masculinos-2027/"];
const parigi = ["Ítalo Parigi", "https://www.italoparigi.com/post/cortes-cabelo-cacheado-2027"];
const loreal = ["L'Oréal Paris", "https://www.loreal-paris.com.br/cores-de-cabelo-2027"];
const coco = ["The Blonde Concept", "https://theblondeconcept.com.br/tendencias-de-cor-de-cabelo-2027/"];
const terra = ["Terra", "https://www.terra.com.br/vida-e-estilo/autocuidado/cores-de-cabelo-para-2027-personalizacao-e-brilho-renovam-tons-classicos,49f2fb9423d741b77c7bc4a1b32c95d16z3pw1t1.html"];
const perfect = ["Perfect Corp", "https://www.perfectcorp.com/pt/consumer/blog/hair/hair-color-trends"];
const pandami = ["Pandami", "https://pandami.com.br/blog/cores-de-cabelo-tendencias"];

const item = (nome, descricao, fonte) => ({ nome, descricao, titulo: fonte[0], url: fonte[1] });

const feminino = [
  item("Soft bob e long bob", "bobs de contorno suave", cea),
  item("Butterfly cut e shaggy", "camadas que realçam volume e textura em cabelos cacheados e crespos", cea),
  item("Bixie", "meio-termo entre pixie e bob", blonde),
  item("Franja cortina e microfranja", "franjas em destaque", visagio),
  item("Comprimentos médios", "ganham espaço, com os longos ainda em alta", anaMaria),
];
const masculino = [
  item("Crop texturizado", "topo curto e picotado, franja curta para a frente, laterais em degradê; disfarça entradas", alcides),
  item("Low taper", "degradê baixo só na nuca e nas costeletas; serve para liso, ondulado e crespo", roopil),
  item("Burst fade", "degradê em semicírculo ao redor da orelha; para mullet, cacheado ou crespo", alcides),
  item("Cabelo médio com movimento", "shaggy ou flow, para ondas e cachos", alcides),
  item("Mullet suave", "frente e laterais curtas, nuca longa", black),
  item("Clássico na tesoura", "laterais sem pele aparente e risca suave", black),
  item("Buzz cut com degradê", "topo bem curto; combina com entradas avançadas", roopil),
];
const cachos = [
  item("Bob cacheado em camadas", "entre o queixo e os ombros, com camadas internas; tipos 2C a 4A", parigi),
  item("Franja cacheada", "franja de cachos cortada a seco", parigi),
  item("Curto com volume no topo", "laterais curtas e comprimento em cima; tipos 3A a 4C, qualquer gênero", parigi),
  item("Camadas longas em cachos", "abaixo dos ombros; tipos 2B a 3C", parigi),
];
const cores = [
  item("Castanho com reflexos achocolatados e espresso", "castanhos profundos", loreal),
  item("Loiro mel e caramelo", "tons quentes", loreal),
  item("Canela, castanho bambi e mechas caramelo", "castanhos quentes", perfect),
  item("Loiro coco", "loiro claro e luminoso, sem o gelado do platinado", coco),
  item("Preto profundo e luminoso", "preto de efeito aveludado", terra),
  item("Cobre e cereja (cherry coke)", "ruivos e avermelhados", pandami),
];

export function tendenciasSalvas(estilo, curvatura) {
  return [
    ...(estilo === "masculino" ? [] : feminino),
    ...(estilo === "feminino" ? [] : masculino),
    ...(curvatura === "liso" ? [] : cachos),
    ...cores,
  ];
}
