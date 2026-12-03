/** Student's t distribution (Numerical Recipes: regularized incomplete beta). */

// Lanczos approximation of ln Γ(x)
export function lnGamma(x: number) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5)
  let s = 1.000000000190015
  for (const k of c) s += k / ++y
  return -tmp + Math.log((2.5066282746310005 * s) / x)
}

// continued fraction for the incomplete beta (modified Lentz)
function betaCf(x: number, a: number, b: number) {
  const tiny = 1e-30
  const safe = (v: number) => (Math.abs(v) < tiny ? tiny : v)
  let c = 1
  let d = 1 / safe(1 - ((a + b) * x) / (a + 1))
  let h = d
  for (let m = 1; m <= 200; m++) {
    for (const num of [
      (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)),
      (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1)),
    ]) {
      d = 1 / safe(1 + num * d)
      c = safe(1 + num / c)
      h *= d * c
    }
    if (Math.abs(d * c - 1) < 3e-12) break
  }
  return h
}

export function incBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? (front * betaCf(x, a, b)) / a : 1 - (front * betaCf(1 - x, b, a)) / b
}

export function tCdf(t: number, df: number) {
  const tail = 0.5 * incBeta(df / (df + t * t), df / 2, 0.5)
  return t >= 0 ? 1 - tail : tail
}

/** Quantile by bisection; p in (0.5, 1). */
export function tInv(p: number, df: number) {
  let lo = 0, hi = 1000
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (tCdf(mid, df) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
