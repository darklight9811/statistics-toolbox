/** One-way ANOVA with Tukey's test, and the chi-square test of association (course unit 5). Pure math. */
import { summarize } from './inference'
import { normCdf } from './normal'
import { incBeta, lnGamma } from './t'

/** Value where an increasing `cdf` reaches `p`, by bisection over positive numbers. */
function quantile(cdf: (x: number) => number, p: number) {
  let lo = 0, hi = 1
  while (cdf(hi) < p && hi < 1e9) hi *= 2
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (cdf(mid) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export const fCdf = (f: number, d1: number, d2: number) => (f <= 0 ? 0 : incBeta((d1 * f) / (d1 * f + d2), d1 / 2, d2 / 2))

/** Chi-square CDF: regularized lower incomplete gamma (series, or continued fraction in the upper tail). */
export function chiCdf(x: number, df: number) {
  if (x <= 0) return 0
  const a = df / 2, h = x / 2
  const front = Math.exp(-h + a * Math.log(h) - lnGamma(a))
  if (h < a + 1) {
    let term = 1 / a, sum = term
    for (let n = 1; n < 500 && term > sum * 1e-14; n++) sum += term *= h / (a + n)
    return sum * front
  }
  let b = h + 1 - a, c = 1e300, d = 1 / b, q = d
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a)
    b += 2
    d = 1 / (an * d + b || 1e-300)
    c = b + an / c || 1e-300
    q *= d * c
    if (Math.abs(d * c - 1) < 1e-14) break
  }
  return 1 - front * q
}

/** Studentized range CDF (Tukey), by midpoint integration over the pooled sd and the normal. */
export function rangeCdf(q: number, k: number, df: number) {
  const range = (w: number) => {
    let sum = 0
    for (let i = 0; i < 160; i++) {
      const z = -8 + (i + 0.5) * 0.1
      sum += Math.exp((-z * z) / 2) * (normCdf(z) - normCdf(z - w)) ** (k - 1)
    }
    return (k * sum * 0.1) / Math.sqrt(2 * Math.PI)
  }
  // density of s = sqrt(chi2_df / df)
  const lo = Math.max(0, 1 - 8 / Math.sqrt(df)), hi = 1 + 8 / Math.sqrt(df)
  const step = (hi - lo) / 120
  const norm = Math.log(2) + (df / 2) * Math.log(df / 2) - lnGamma(df / 2)
  let sum = 0
  for (let i = 0; i < 120; i++) {
    const s = lo + (i + 0.5) * step
    sum += Math.exp(norm + (df - 1) * Math.log(s) - (df * s * s) / 2) * range(q * s)
  }
  return sum * step
}

/** Tabulated q of Tukey's test. */
export const tukeyQ = (alpha: number, k: number, df: number) => quantile((q) => rangeCdf(q, k, df), 1 - alpha)

export function anova(groups: number[][], alpha: number) {
  const k = groups.length
  if (k < 2) throw new Error('Marque pelo menos 2 grupos')
  const summaries = groups.map(summarize)
  const N = summaries.reduce((a, g) => a + g.n, 0)
  const grand = groups.flat().reduce((a, b) => a + b, 0) / N
  const ssBetween = summaries.reduce((a, g) => a + g.n * (g.mean - grand) ** 2, 0)
  const ssWithin = summaries.reduce((a, g) => a + (g.n - 1) * g.sd ** 2, 0)
  const df1 = k - 1, df2 = N - k
  const s2e = ssBetween / df1, s2d = ssWithin / df2
  if (!(s2d > 0)) throw new Error('Sem variação dentro dos grupos: não é possível testar')
  const f = s2e / s2d
  const p = 1 - fCdf(f, df1, df2)
  const q = tukeyQ(alpha, k, df2)
  // every pair of means against the minimum significant difference (Tukey-Kramer when sizes differ)
  const pairs = summaries.flatMap((a, i) =>
    summaries.slice(i + 1).map((b, j) => {
      const dms = q * Math.sqrt((s2d / 2) * (1 / a.n + 1 / b.n))
      const diff = Math.abs(a.mean - b.mean)
      return { i, j: i + 1 + j, diff, dms, differs: diff > dms }
    }),
  )
  return { summaries, N, grand, ssBetween, ssWithin, df1, df2, s2e, s2d, f, fCrit: quantile((x) => fCdf(x, df1, df2), 1 - alpha), p, reject: p < alpha, q, pairs }
}

/** Test of association on a contingency table of observed counts. */
export function chiSquare(table: number[][], alpha: number) {
  const rows = table.length, cols = table[0]?.length ?? 0
  if (rows < 2 || cols < 2) throw new Error('A tabela precisa de pelo menos 2 linhas e 2 colunas')
  if (table.some((r) => r.length !== cols)) throw new Error('Todas as linhas precisam ter a mesma quantidade de colunas')
  if (table.flat().some((v) => !Number.isInteger(v) || v < 0)) throw new Error('Use contagens: números inteiros, sem negativos')
  const rowTotals = table.map((r) => r.reduce((a, b) => a + b, 0))
  const colTotals = table[0].map((_, j) => table.reduce((a, r) => a + r[j], 0))
  if ([...rowTotals, ...colTotals].includes(0)) throw new Error('Nenhuma linha ou coluna pode somar zero')
  const total = rowTotals.reduce((a, b) => a + b, 0)
  const expected = table.map((_, i) => colTotals.map((c) => (rowTotals[i] * c) / total))
  const chi2 = table.reduce((a, r, i) => a + r.reduce((x, o, j) => x + (o - expected[i][j]) ** 2 / expected[i][j], 0), 0)
  const df = (rows - 1) * (cols - 1)
  const p = 1 - chiCdf(chi2, df)
  return { expected, rowTotals, colTotals, total, chi2, df, chiCrit: quantile((x) => chiCdf(x, df), 1 - alpha), p, reject: p < alpha }
}
