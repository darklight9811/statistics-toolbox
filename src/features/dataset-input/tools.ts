/** The course units (UC Estatística Aplicada) that organise menu, home page and documentation. */
export const UNITS = [
  { id: 1, title: 'Introdução e estatística descritiva', intro: 'População e amostra, tipos de variáveis e as medidas de posição e dispersão.' },
  { id: 2, title: 'Distribuição de frequência', intro: 'Classes, frequências, histograma, polígono, ogiva, média, mediana e moda.' },
  { id: 3, title: 'Distribuição normal', intro: 'Curva normal, escore z, normalidade, assimetria, curtose, box-plot e capacidade do processo.' },
  { id: 4, title: 'Amostragem, intervalo de confiança e teste de hipóteses', intro: 'Tamanho da amostra, estimativa por intervalo e decisão com testes z e t.' },
  { id: 5, title: 'Análise de variância e qui-quadrado', intro: 'Comparação de três ou mais médias (ANOVA e Tukey) e associação entre variáveis categóricas.' },
] as const

/** The app's tools, in menu order: used by the drawer in ToolLayout and by the home page. */
export const TOOLS = [
  { unit: 2, to: '/histogram', icon: '📊', label: 'Histograma', desc: 'Tabela de frequências, polígono, ogiva e estatísticas descritivas.' },
  { unit: 3, to: '/probability-distribution', icon: '🔔', label: 'Distribuição de probabilidade', desc: 'Curva normal ajustada, probabilidade entre valores e regra 68-95-99,7.' },
  { unit: 3, to: '/normal-probability', icon: '📉', label: 'Gráfico probabilístico normal', desc: 'Verifique visualmente se os dados seguem uma distribuição normal.' },
  { unit: 3, to: '/box-plot', icon: '📦', label: 'Box-plot', desc: 'Compare a distribuição de várias entradas lado a lado.' },
  { unit: 3, to: '/process-capability', icon: '🏭', label: 'Capacidade do processo', desc: 'Cp, Cpk, Pp, Ppk, nível sigma e PPM com limites LIE/LSE ajustáveis.' },
  { unit: 4, to: '/sample-size', icon: '🎲', label: 'Tamanho da amostra', desc: 'Quantos elementos coletar para estimar uma proporção ou uma média.' },
  { unit: 4, to: '/confidence-interval', icon: '↔️', label: 'Intervalo de confiança', desc: 'Intervalo para a média com z (σ conhecido) ou t de Student.' },
  { unit: 4, to: '/hypothesis-test', icon: '⚖️', label: 'Teste de hipóteses', desc: 'Testes z e t: uma amostra, duas independentes ou pareadas.' },
  { unit: 5, to: '/anova', icon: '🧮', label: 'Análise de variância (ANOVA)', desc: 'Compare as médias de vários grupos, com a tabela ANOVA e o teste de Tukey.' },
  { unit: 5, to: '/chi-square', icon: '🔲', label: 'Teste qui-quadrado', desc: 'Verifique se há associação entre variáveis categóricas.' },
] as const
