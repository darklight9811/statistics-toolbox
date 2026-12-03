/** Sample size, confidence interval and hypothesis tests (course unit 4). Pure math. */
import { invNorm } from '#/features/normal-probability/domain'
import { normCdf } from './normal'
import { tCdf, tInv } from './t'

export type Sample = { n: number; mean: number; sd: number }
export type Alternative = 'two' | 'less' | 'greater'

export function summarize(values: number[]): Sample {
  const n = values.length
  if (n < 2) throw new Error('Insira pelo menos 2 números')
  const mean = values.reduce((a, b) => a + b, 0) / n
  return { n, mean, sd: Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) }
}

const need = (ok: boolean, message: string) => {
  if (!ok) throw new Error(message)
}

// the course tables round these (1.65 / 1.96 / 2.58)
const TABLE_Z: Record<string, number> = { '0.1': 1.65, '0.05': 1.96, '0.01': 2.58 }

/** Positive critical value leaving `alpha` in one or both tails; t when `df` is given, else z. */
export function critical(alpha: number, twoSided: boolean, df?: number) {
  need(alpha > 0 && alpha < 0.5, 'Nível de significância inválido')
  const p = 1 - (twoSided ? alpha / 2 : alpha)
  if (df !== undefined) return tInv(p, df)
  return (twoSided ? TABLE_Z[String(+alpha.toFixed(4))] : undefined) ?? invNorm(p)
}

/** Minimum sample size. `p`+`e` for a proportion, `sigma`+`e` for a mean; `N` makes the population finite. */
export function sampleSize(o: { confidence: number; e: number; p?: number; sigma?: number; N?: number }) {
  need(o.e > 0, 'A margem de erro deve ser maior que zero')
  need(o.N === undefined || o.N > 1, 'A população deve ter mais de 1 elemento')
  const z = critical(1 - o.confidence, true)
  let n0: number
  if (o.sigma !== undefined) {
    need(o.sigma > 0, 'O desvio padrão deve ser maior que zero')
    n0 = ((z * o.sigma) / o.e) ** 2
  } else {
    need(o.p !== undefined && o.p > 0 && o.p < 1, 'A proporção deve estar entre 0 e 1')
    need(o.e < 1, 'A margem de erro da proporção deve ser menor que 1')
    n0 = (z ** 2 * o.p! * (1 - o.p!)) / o.e ** 2
  }
  const corrected = o.N === undefined ? n0 : n0 / (1 + (n0 - 1) / o.N)
  // the tolerance keeps float noise from rounding an exact integer up
  return { z, n0, n: Math.ceil(corrected - 1e-9) }
}

/** Interval for the mean: z when the population sigma is known, otherwise Student's t. */
export function confidenceInterval(s: Sample, confidence: number, sigma?: number, N?: number) {
  need(s.n >= 2 && s.sd >= 0 && (sigma === undefined || sigma > 0), 'Informe n ≥ 2 e desvios positivos')
  need(N === undefined || N >= s.n, 'A população não pode ser menor que a amostra')
  const df = sigma === undefined ? s.n - 1 : undefined
  const crit = critical(1 - confidence, true, df)
  const finite = N !== undefined && s.n / N >= 0.05
  const margin = ((crit * (sigma ?? s.sd)) / Math.sqrt(s.n)) * (finite ? Math.sqrt((N - s.n) / (N - 1)) : 1)
  return { df, crit, finite, margin, low: s.mean - margin, high: s.mean + margin }
}

function decide(stat: number, alpha: number, alt: Alternative, df?: number) {
  need(Number.isFinite(stat), 'Sem variação nos dados: não é possível testar')
  const cdf = (x: number) => (df === undefined ? normCdf(x) : tCdf(x, df))
  const p = alt === 'two' ? 2 * cdf(-Math.abs(stat)) : alt === 'less' ? cdf(stat) : cdf(-stat)
  return { stat, df, p, crit: critical(alpha, alt === 'two', df), reject: p < alpha, z: df === undefined }
}

/** H0: μ = mu0. z when sigma is known, otherwise t. */
export function oneSampleTest(s: Sample, mu0: number, alpha: number, alt: Alternative, sigma?: number) {
  need(s.n >= 2 && s.sd >= 0 && (sigma === undefined || sigma > 0), 'Informe n ≥ 2 e desvios positivos')
  const stat = (s.mean - mu0) / ((sigma ?? s.sd) / Math.sqrt(s.n))
  return decide(stat, alpha, alt, sigma === undefined ? s.n - 1 : undefined)
}

/** H0: μ1 = μ2, independent samples with equal variances (known common sigma → z, else pooled t). */
export function twoSampleTest(a: Sample, b: Sample, alpha: number, alt: Alternative, sigma?: number) {
  need(a.n >= 2 && b.n >= 2 && a.sd >= 0 && b.sd >= 0 && (sigma === undefined || sigma > 0), 'Informe n ≥ 2 e desvios positivos nas duas amostras')
  const df = a.n + b.n - 2
  const s = sigma ?? Math.sqrt(((a.n - 1) * a.sd ** 2 + (b.n - 1) * b.sd ** 2) / df)
  const stat = (a.mean - b.mean) / (s * Math.sqrt(1 / a.n + 1 / b.n))
  return decide(stat, alpha, alt, sigma === undefined ? df : undefined)
}

/** Paired t test: one-sample test of the differences against 0. */
export function pairedTest(a: number[], b: number[], alpha: number, alt: Alternative) {
  need(a.length === b.length, 'Amostras pareadas precisam ter a mesma quantidade de valores')
  const diff = summarize(a.map((v, i) => v - b[i]))
  return { diff, ...oneSampleTest(diff, 0, alpha, alt) }
}
