/** Descriptive measures and course conventions shared by several tools. */

/** Sturges' rule as taught in the course: k = 1 + 3.3·log10(n), rounded. */
export const sturges = (n: number) => Math.round(1 + 3.3 * Math.log10(n))

/** Variance, mean absolute deviation and coefficient of variation (omitted when the mean is 0). */
export function spread(values: number[], mean: number, sd: number) {
  const meanDev = values.reduce((a, v) => a + Math.abs(v - mean), 0) / values.length
  return { variance: sd ** 2, meanDev, ...(mean !== 0 && { cv: sd / Math.abs(mean) }) }
}

/** Most frequent values; empty when every distinct value occurs equally often (amodal). */
export function modes(values: number[]) {
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  // not Math.max(...): spreading a huge set overflows the call stack
  let top = 0
  for (const c of counts.values()) top = Math.max(top, c)
  if ([...counts.values()].every((c) => c === top) && counts.size > 1) return []
  return [...counts].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b)
}

export const modeKind = (m: number[]) => ['amodal', 'modal', 'bimodal'][m.length] ?? 'multimodal'

/** Course classification of the skewness index. */
export function skewKind(g: number) {
  const a = Math.abs(g)
  if (a < 0.5) return 'quase simétrica'
  return `assimetria ${a <= 1 ? 'moderada' : 'forte'} ${g > 0 ? 'à direita (positiva)' : 'à esquerda (negativa)'}`
}

// the course defines mesokurtic as exactly 0; real samples need a tolerance
export const kurtKind = (g: number) => (Math.abs(g) < 0.5 ? 'mesocúrtica' : g > 0 ? 'leptocúrtica' : 'platicúrtica')
