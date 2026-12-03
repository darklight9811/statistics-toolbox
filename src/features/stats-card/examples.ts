import { anova, chiSquare } from '#/shared/anova'
import { confidenceInterval, oneSampleTest, sampleSize } from '#/shared/inference'
import { modeKind, modes } from '#/shared/describe'
import { computeBoxPlot } from '../box-plot/domain'
import { computeHistogram } from '../histogram/domain'
import { normCdf } from '#/shared/normal'
import { computeNormalProbability } from '../normal-probability/domain'
import { computeCapability } from '../process-capability/domain'

const f = (x: number) => String(+x.toFixed(4))
/** Values as a LaTeX list: all of them, or the first and last few with an ellipsis. */
const terms = (a: number[], sep: string, fn: (v: number) => string = f) =>
  a.length <= 6 ? a.map(fn).join(sep) : `${a.slice(0, 3).map(fn).join(sep)}${sep}\\dots${sep}${fn(a[a.length - 1])}`

/** Every statistic of the app for one dataset, in the shape the worked examples need. */
export function computeAllStats(values: number[], bins: number, lie?: number, lse?: number) {
  if (values.length < 2) return null
  const hist = computeHistogram(values, bins)
  const h = hist.stats
  const box = computeBoxPlot([{ label: '', values }]).summaries[0]
  const np = values.length >= 3 ? computeNormalProbability(values) : null
  const s = [...values].sort((a, b) => a - b)
  // capability needs limits: without any, the example uses x̄ ± 4s so it always has something to show
  const given = lie !== undefined || lse !== undefined
  const spec = given ? { lie: lie ?? null, lse: lse ?? null } : { lie: +(h.mean - 4 * h.sd).toFixed(2), lse: +(h.mean + 4 * h.sd).toFixed(2) }
  let cap: ReturnType<typeof computeCapability> | null = null
  try {
    cap = computeCapability(values, bins, spec.lie, spec.lse)
  } catch {
    // sd = 0 or inverted limits: capability examples are simply unavailable
  }
  return { ...h, modes: hist.modes, iqr: box.iqr, outliers: box.outliers, np, s, manualBins: bins > 0, cap, spec, specGiven: given, values }
}

type All = NonNullable<ReturnType<typeof computeAllStats>>

/** Worked example of how `key` is obtained from the data: one LaTeX formula per line, numbers substituted and simplified. */
export function statExample(key: string, a: All): string | null {
  const { n, s, mean, sd, q1, q3, iqr } = a
  const sum = s.reduce((x, y) => x + y, 0)
  const total = (v: number[]) => v.reduce((x, y) => x + y, 0)
  /** a number in parentheses when negative, so substitutions read correctly */
  const g = (x: number) => (x < 0 ? `(${f(x)})` : f(x))
  const sorted = `\\text{dados ordenados: } ${terms(s, ',\\ ')}`
  const meanSteps = [`\\bar{x} = \\frac{\\sum x_i}{n} = \\frac{${terms(s, '+')}}{${n}}`, `\\bar{x} = \\frac{${f(sum)}}{${n}} = ${f(mean)}`]
  const deviations = s.map((v) => v - mean)
  const quartile = (name: string, p: number, q: number) => {
    const h = 1 + (n - 1) * p, k = Math.floor(h), fr = h - k
    const head = [sorted, `h = 1 + p\\,(n-1) = 1 + ${p}\\cdot (${n}-1)`, `h = 1 + ${p}\\cdot ${n - 1} = 1 + ${f((n - 1) * p)} = ${f(h)}`]
    if (fr === 0) return [...head, `\\text{posição inteira: } ${name} = x_{(${k})} = ${f(q)}`].join('\n')
    return [
      ...head,
      `\\text{entre as posições ${k} e ${k + 1}: } x_{(${k})} = ${f(s[k - 1])},\\quad x_{(${k + 1})} = ${f(s[k])}`,
      `${name} = x_{(${k})} + ${f(fr)}\\,\\left(x_{(${k + 1})} - x_{(${k})}\\right)`,
      `${name} = ${f(s[k - 1])} + ${f(fr)}\\,(${f(s[k])} - ${g(s[k - 1])})`,
      `${name} = ${f(s[k - 1])} + ${f(fr)}\\cdot ${f(s[k] - s[k - 1])} = ${f(s[k - 1])} + ${f(fr * (s[k] - s[k - 1]))} = ${f(q)}`,
    ].join('\n')
  }
  switch (key) {
    case 'n':
      return `\\text{dados informados: } ${terms(a.values, ',\\ ')}\n${sorted}\n\\text{contando os valores: } n = ${n}`
    case 'min':
      return `\\text{dados informados: } ${terms(a.values, ',\\ ')}\n${sorted}\n\\text{o primeiro da lista ordenada: } x_{\\min} = x_{(1)} = ${f(a.min)}`
    case 'max':
      return `\\text{dados informados: } ${terms(a.values, ',\\ ')}\n${sorted}\n\\text{o último da lista ordenada: } x_{\\max} = x_{(n)} = x_{(${n})} = ${f(a.max)}`
    case 'mean':
      return meanSteps.join('\n')
    case 'median':
      return quartile('\\tilde{x}', 0.5, a.median)
    case 'q1':
      return quartile('Q_1', 0.25, q1)
    case 'q3':
      return quartile('Q_3', 0.75, q3)
    case 'iqr':
      return [quartile('Q_1', 0.25, q1), quartile('Q_3', 0.75, q3).split('\n').slice(1).join('\n'), '\\mathrm{IQR} = Q_3 - Q_1', `\\mathrm{IQR} = ${f(q3)} - ${g(q1)} = ${f(iqr)}`].join('\n')
    case 'outliers': {
      const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr
      const out = s.filter((v) => v < lo || v > hi)
      return [
        sorted,
        `Q_1 = ${f(q1)},\\quad Q_3 = ${f(q3)}`,
        `\\mathrm{IQR} = Q_3 - Q_1 = ${f(q3)} - ${g(q1)} = ${f(iqr)}`,
        `1.5\\,\\mathrm{IQR} = 1.5\\cdot ${f(iqr)} = ${f(1.5 * iqr)}`,
        `\\text{limite inferior} = Q_1 - 1.5\\,\\mathrm{IQR} = ${f(q1)} - ${f(1.5 * iqr)} = ${f(lo)}`,
        `\\text{limite superior} = Q_3 + 1.5\\,\\mathrm{IQR} = ${f(q3)} + ${f(1.5 * iqr)} = ${f(hi)}`,
        `\\text{fora de } [${f(lo)};\\ ${f(hi)}]\\text{: } ${out.length ? terms(out, ',\\ ') : '\\text{nenhum}'} \\Rightarrow ${out.length} \\text{ atípico(s)}`,
      ].join('\n')
    }
    case 'variance':
    case 'sd': {
      const squares = deviations.map((d) => d ** 2)
      const ss = total(squares)
      return [
        ...meanSteps,
        'd_i = x_i - \\bar{x}',
        // on its own line: with the label it is wider than the page
        terms(s, ',\\ ', (v) => `${f(v)} - ${g(mean)} = ${f(v - mean)}`),
        `d_i^2\\text{: } ${terms(squares, ',\\ ')}`,
        `\\sum (x_i-\\bar{x})^2 = ${terms(squares, '+')} = ${f(ss)}`,
        `s^2 = \\frac{\\sum (x_i-\\bar{x})^2}{n-1} = \\frac{${f(ss)}}{${n}-1}`,
        `s^2 = \\frac{${f(ss)}}{${n - 1}} = ${f(a.variance)}`,
        ...(key === 'sd' ? [`s = \\sqrt{s^2} = \\sqrt{${f(a.variance)}} = ${f(sd)}`] : []),
      ].join('\n')
    }
    case 'skew':
    case 'kurt': {
      if (sd === 0) return '\\text{Sem variação nos dados: o valor é 0.}'
      const power = key === 'skew' ? 3 : 4
      const z = deviations.map((d) => d / sd)
      const powers = z.map((v) => v ** power)
      const acc = total(powers)
      const name = key === 'skew' ? 'g_1' : 'g_2'
      return [
        ...meanSteps,
        `s = \\sqrt{\\frac{\\sum (x_i-\\bar{x})^2}{n-1}} = \\sqrt{\\frac{${f(total(deviations.map((d) => d ** 2)))}}{${n - 1}}} = ${f(sd)}`,
        `z_i = \\frac{x_i - \\bar{x}}{s}\\text{: } ${terms(z, ',\\ ')}`,
        `z_i^${power}\\text{: } ${terms(powers, ',\\ ')}`,
        `\\sum z_i^${power} = ${terms(powers, '+', g)} = ${f(acc)}`,
        ...(key === 'skew'
          ? [`${name} = \\frac{1}{n}\\sum z_i^3 = \\frac{${f(acc)}}{${n}} = ${f(a.skew)}`]
          : [`\\frac{1}{n}\\sum z_i^4 = \\frac{${f(acc)}}{${n}} = ${f(acc / n)}`, `${name} = ${f(acc / n)} - 3 = ${f(a.kurt)}`]),
      ].join('\n')
    }
    case 'binWidth':
      return [
        `x_{\\min} = ${f(a.min)},\\quad x_{\\max} = ${f(a.max)},\\quad k = ${a.bins}`,
        `\\text{amplitude} = x_{\\max}-x_{\\min} = ${f(a.max)} - ${g(a.min)} = ${f(a.max - a.min)}`,
        `h = \\frac{\\text{amplitude}}{k} = \\frac{${f(a.max - a.min)}}{${a.bins}} = ${f(a.binWidth)}`,
      ].join('\n')
    case 'bins':
      return a.manualBins
        ? `k = ${a.bins}\\quad\\text{(definido por você; com 0 usa-se Sturges)}`
        : [
            `n = ${n}`,
            `k = 1 + 3.3 \\log_{10} n = 1 + 3.3 \\log_{10} ${n}`,
            `\\log_{10} ${n} = ${f(Math.log10(n))}`,
            `k = 1 + 3.3 \\cdot ${f(Math.log10(n))} = 1 + ${f(3.3 * Math.log10(n))} = ${f(1 + 3.3 * Math.log10(n))}`,
            `\\text{arredondando: } k = ${a.bins}`,
          ].join('\n')
    case 'r':
    case 'ad':
    case 'p':
    case 'outside': {
      const np = a.np
      if (!np) return '\\text{Este gráfico precisa de pelo menos 3 valores.}'
      const st = np.stats, pts = np.points, p0 = pts[0], last = pts[n - 1]
      const position = (i: number, p: number, z: number) => `p_{${i}} = \\frac{${i}-0.375}{${n}+0.25} = ${f(p)},\\quad z_{${i}} = \\Phi^{-1}(${f(p)}) = ${f(z)}`
      if (sd === 0) return '\\text{Sem variação nos dados: não é possível calcular.}'
      if (key === 'r') {
        const zMean = total(pts.map((q) => q.z)) / n
        const sxz = total(pts.map((q) => (q.x - mean) * (q.z - zMean)))
        const sxx = total(pts.map((q) => (q.x - mean) ** 2))
        const szz = total(pts.map((q) => (q.z - zMean) ** 2))
        return [
          sorted,
          position(1, p0.p, p0.z),
          position(n, last.p, last.z),
          `\\bar{x} = ${f(mean)},\\quad \\bar{z} = ${f(zMean)}`,
          `S_{xz} = \\sum (x_i-\\bar{x})(z_i-\\bar{z}) = ${f(sxz)}`,
          `S_{xx} = \\sum (x_i-\\bar{x})^2 = ${f(sxx)},\\quad S_{zz} = \\sum (z_i-\\bar{z})^2 = ${f(szz)}`,
          `r = \\frac{S_{xz}}{\\sqrt{S_{xx}\\,S_{zz}}} = \\frac{${f(sxz)}}{\\sqrt{${f(sxx)}\\cdot ${f(szz)}}} = ${f(st.r)}`,
        ].join('\n')
      }
      const adSteps = () => {
        const F = s.map((v) => Math.min(1 - 1e-12, Math.max(1e-12, normCdf((v - mean) / sd))))
        const parts = F.map((v, i) => (2 * i + 1) * (Math.log(v) + Math.log(1 - F[n - 1 - i])))
        return [
          `\\bar{x} = ${f(mean)},\\quad s = ${f(sd)}`,
          `F(x_{(1)}) = \\Phi\\!\\left(\\frac{${f(s[0])} - ${g(mean)}}{${f(sd)}}\\right) = ${f(F[0])},\\quad F(x_{(${n})}) = ${f(F[n - 1])}`,
          `S_1 = 1\\cdot\\left[\\ln ${f(F[0])} + \\ln(1 - ${f(F[n - 1])})\\right] = ${f(parts[0])}`,
          `S_i = (2i-1)\\left[\\ln F(x_{(i)}) + \\ln\\left(1-F(x_{(${n}+1-i)})\\right)\\right]`,
          `\\text{valores de } S_i\\text{: } ${terms(parts, ',\\ ')}`,
          `\\sum S_i = ${f(total(parts))}`,
          `A^2 = -n - \\frac{\\sum S_i}{n} = -${n} - \\frac{${f(total(parts))}}{${n}} = ${f(st.ad)}`,
        ]
      }
      if (key === 'ad') return adSteps().join('\n')
      if (key === 'p') {
        const factor = 1 + 0.75 / n + 2.25 / (n * n)
        const adj = st.ad * factor
        const formula =
          adj >= 0.6 ? 'e^{1.2937 - 5.709A^* + 0.0186A^{*2}}'
          : adj >= 0.34 ? 'e^{0.9177 - 4.279A^* - 1.38A^{*2}}'
          : adj >= 0.2 ? '1 - e^{-8.318 + 42.796A^* - 59.938A^{*2}}'
          : '1 - e^{-13.436 + 101.14A^* - 223.73A^{*2}}'
        return [
          ...adSteps(),
          `\\text{correção: } 1+\\frac{0.75}{${n}}+\\frac{2.25}{${n}^2} = ${f(factor)}`,
          `A^* = ${f(st.ad)}\\cdot ${f(factor)} = ${f(adj)}`,
          `p = ${formula}\\quad\\text{(fórmula para este valor de } A^* \\text{)}`,
          `p = ${st.p < 0.001 ? '< 0.001' : f(st.p)}`,
          st.p < 0.05 ? '\\text{p < 0,05: há evidência contra a normalidade.}' : '\\text{p ≥ 0,05: não há evidência contra a normalidade.}',
        ].join('\n')
      }
      const fit = mean + sd * p0.z
      const half = (1.959964 * sd * Math.sqrt(1 + (p0.z * p0.z) / 2)) / Math.sqrt(n)
      return [
        `\\bar{x} = ${f(mean)},\\quad s = ${f(sd)}`,
        position(1, p0.p, p0.z),
        `\\text{reta: } \\bar{x} + s\\,z_1 = ${f(mean)} + ${f(sd)}\\cdot ${g(p0.z)} = ${f(fit)}`,
        `\\text{margem} = 1.96\\cdot ${f(sd)}\\cdot\\frac{\\sqrt{1+(${f(p0.z)})^2/2}}{\\sqrt{${n}}} = ${f(half)}`,
        `\\text{limites do 1º ponto: } [${f(fit - half)};\\ ${f(fit + half)}]`,
        `x_{(1)} = ${f(p0.x)}\\text{ está ${Math.abs(p0.x - fit) > half ? 'fora' : 'dentro'}; repete-se para cada ponto}`,
        `\\text{pontos fora: } ${st.outside} \\text{ de } ${n}`,
      ].join('\n')
    }
    case 'mode': {
      const m = modes(s)
      const counts = [...new Set(s)].map((v) => [v, s.filter((x) => x === v).length] as const).sort((x, y) => y[1] - x[1])
      return [
        sorted,
        `\\text{repetições: } ${counts.slice(0, 6).map(([v, c]) => `${f(v)} \\to ${c}\\times`).join(',\\ ')}${counts.length > 6 ? ',\\ \\dots' : ''}`,
        `\\text{maior número de repetições: } ${counts[0][1]}`,
        `${m.length ? `Mo = ${terms(m, ',\\ ')}` : '\\text{nenhum valor se destaca}'}\\quad\\text{(${modeKind(m)})}`,
      ].join('\n')
    }
    case 'meanDev': {
      const abs = deviations.map(Math.abs)
      return [
        ...meanSteps,
        '|x_i-\\bar{x}|',
        terms(s, ',\\ ', (v) => `|${f(v)}-${g(mean)}| = ${f(Math.abs(v - mean))}`),
        `\\sum |x_i-\\bar{x}| = ${terms(abs, '+')} = ${f(total(abs))}`,
        `DM = \\frac{\\sum |x_i-\\bar{x}|}{n} = \\frac{${f(total(abs))}}{${n}} = ${f(total(abs) / n)}`,
      ].join('\n')
    }
    case 'cv':
      return mean === 0
        ? '\\text{Média zero: o CV não é definido.}'
        : [
            ...meanSteps,
            `s = \\sqrt{\\frac{\\sum (x_i-\\bar{x})^2}{n-1}} = \\sqrt{\\frac{${f(total(deviations.map((d) => d ** 2)))}}{${n - 1}}} = ${f(sd)}`,
            `CV = \\frac{s}{|\\bar{x}|} = \\frac{${f(sd)}}{|${f(mean)}|} = ${f(sd / Math.abs(mean))}`,
            `\\text{em porcentagem: } ${f(sd / Math.abs(mean))} \\times 100 = ${f((sd / Math.abs(mean)) * 100)}\\%`,
          ].join('\n')
    case 'n0':
    case 'nSample': {
      // sample size is planned before collecting data, so the example is fixed
      const r = sampleSize({ confidence: 0.95, p: 0.5, e: 0.05, N: 1000 })
      const bottom = 1 + (r.n0 - 1) / 1000
      return [
        '\\text{Exemplo: 95\\%, p = 0,5, erro de 5\\%, N = 1000}',
        '\\text{95\\% de confiança} \\Rightarrow z = 1.96',
        'n_0 = \\frac{z^2\\,p\\,(1-p)}{e^2} = \\frac{1.96^2 \\cdot 0.5 \\cdot (1-0.5)}{0.05^2}',
        `n_0 = \\frac{3.8416 \\cdot 0.25}{0.0025} = \\frac{0.9604}{0.0025} = ${f(r.n0)}`,
        ...(key === 'nSample'
          ? [
              `n = \\frac{n_0}{1 + \\frac{n_0 - 1}{N}} = \\frac{${f(r.n0)}}{1 + \\frac{${f(r.n0 - 1)}}{1000}}`,
              `n = \\frac{${f(r.n0)}}{${f(bottom)}} = ${f(r.n0 / bottom)}`,
              `\\text{arredondando para cima: } n = ${r.n}`,
            ]
          : []),
      ].join('\n')
    }
    case 'crit':
    case 'margin':
    case 'ciLow':
    case 'ciHigh':
    case 'df': {
      const ci = confidenceInterval({ n, mean, sd }, 0.95)
      const lines = [`n = ${n}`, `gl = n - 1 = ${n} - 1 = ${n - 1}`]
      if (key === 'df') return lines.join('\n')
      lines.push('\\text{95\\% de confiança} \\Rightarrow \\alpha = 0.05,\\quad \\alpha/2 = 0.025', `t_{0.025,\;${n - 1}} = ${f(ci.crit)}\\quad\\text{(tabela t de Student)}`)
      if (key === 'crit') return lines.join('\n')
      const se = sd / Math.sqrt(n)
      lines.push(
        ...meanSteps,
        `s = ${f(sd)},\\quad \\sqrt{n} = \\sqrt{${n}} = ${f(Math.sqrt(n))}`,
        `\\frac{s}{\\sqrt{n}} = \\frac{${f(sd)}}{${f(Math.sqrt(n))}} = ${f(se)}`,
        `E = t\\cdot\\frac{s}{\\sqrt{n}} = ${f(ci.crit)} \\cdot ${f(se)} = ${f(ci.margin)}`,
      )
      if (key === 'ciLow') lines.push(`\\bar{x} - E = ${f(mean)} - ${f(ci.margin)} = ${f(ci.low)}`)
      if (key === 'ciHigh') lines.push(`\\bar{x} + E = ${f(mean)} + ${f(ci.margin)} = ${f(ci.high)}`)
      return lines.join('\n')
    }
    case 'stat':
    case 'pTest': {
      if (sd === 0) return '\\text{Sem variação nos dados: não é possível testar.}'
      const mu0 = Math.round(a.median)
      const t = oneSampleTest({ n, mean, sd }, mu0, 0.05, 'two')
      const se = sd / Math.sqrt(n)
      const lines = [
        `\\text{Exemplo: } H_0\\text{: } \\mu = ${mu0},\\quad H_1\\text{: } \\mu \\ne ${mu0}`,
        ...meanSteps,
        `s = ${f(sd)},\\quad n = ${n}`,
        `\\text{erro padrão} = \\frac{s}{\\sqrt{n}} = \\frac{${f(sd)}}{${f(Math.sqrt(n))}} = ${f(se)}`,
        `t = \\frac{\\bar{x} - \\mu_0}{s/\\sqrt{n}} = \\frac{${f(mean)} - ${g(mu0)}}{${f(se)}}`,
        `t = \\frac{${f(mean - mu0)}}{${f(se)}} = ${f(t.stat)}`,
      ]
      if (key === 'pTest')
        lines.push(
          `gl = ${n} - 1 = ${n - 1}`,
          `p = 2\\,P(T > |${f(t.stat)}|) = 2\\cdot ${f(t.p / 2)} = ${f(t.p)}`,
          t.reject ? '\\text{p < 0,05: rejeita } H_0' : '\\text{p ≥ 0,05: não rejeita } H_0',
        )
      return lines.join('\n')
    }
    case 's2e':
    case 's2d':
    case 'f':
    case 'fCrit':
    case 'q':
    case 'dms': {
      // ANOVA needs several groups, so the example is fixed
      const r = anova([[1, 2, 3], [2, 3, 4], [5, 6, 7]], 0.05)
      const head = '\\text{Exemplo: grupos (1, 2, 3), (2, 3, 4) e (5, 6, 7)}'
      const means = '\\bar{x}_1 = \\frac{6}{3} = 2,\\quad \\bar{x}_2 = \\frac{9}{3} = 3,\\quad \\bar{x}_3 = \\frac{18}{3} = 6'
      const e = [
        means,
        `\\bar{x} = \\frac{6+9+18}{9} = ${f(r.grand)}`,
        `SQ_e = \\sum n_j(\\bar{x}_j-\\bar{x})^2 = 3(2-${f(r.grand)})^2 + 3(3-${f(r.grand)})^2 + 3(6-${f(r.grand)})^2 = ${f(r.ssBetween)}`,
        `S_e^2 = \\frac{SQ_e}{k-1} = \\frac{${f(r.ssBetween)}}{3-1} = ${f(r.s2e)}`,
      ]
      const d = [
        's_1^2 = \\frac{(1-2)^2+(2-2)^2+(3-2)^2}{2} = 1,\\quad s_2^2 = 1,\\quad s_3^2 = 1',
        `SQ_d = \\sum (n_j-1)\\,s_j^2 = 2\\cdot 1 + 2\\cdot 1 + 2\\cdot 1 = ${f(r.ssWithin)}`,
        `S_d^2 = \\frac{SQ_d}{N-k} = \\frac{${f(r.ssWithin)}}{9-3} = ${f(r.s2d)}`,
      ]
      const q = [`k = 3,\\quad N - k = ${r.df2},\\quad \\alpha = 0.05`, `q_{0.05}\\,(3,\; ${r.df2}) = ${f(r.q)}`]
      const ratio = `F = \\frac{S_e^2}{S_d^2} = \\frac{${f(r.s2e)}}{${f(r.s2d)}} = ${f(r.f)}`
      const root = Math.sqrt(r.s2d / 3)
      const lines = {
        s2e: e,
        s2d: [means, ...d],
        f: [...e, ...d, ratio],
        fCrit: [`gl_1 = k-1 = ${r.df1},\\quad gl_2 = N-k = ${r.df2}`, `F_{0.05}\\,(${r.df1},\; ${r.df2}) = ${f(r.fCrit)}`, ...e, ...d, ratio, `${f(r.f)} ${r.reject ? '>' : '\\le'} ${f(r.fCrit)} \\Rightarrow \\text{${r.reject ? 'rejeita' : 'não rejeita'} } H_0`],
        q,
        dms: [
          ...d,
          ...q,
          `DMS = q\\,\\sqrt{\\frac{S_d^2}{n}} = ${f(r.q)}\\,\\sqrt{\\frac{${f(r.s2d)}}{3}}`,
          `DMS = ${f(r.q)} \\cdot ${f(root)} = ${f(r.pairs[0].dms)}`,
          `|\\bar{x}_1 - \\bar{x}_3| = |2 - 6| = 4 > ${f(r.pairs[0].dms)} \\Rightarrow \\text{diferem}`,
        ],
      }[key]
      return [head, ...lines].join('\n')
    }
    case 'chi2':
    case 'chiCrit': {
      const r = chiSquare([[10, 20], [20, 10]], 0.05)
      const head = '\\text{Exemplo: tabela 2×2 com linhas (10, 20) e (20, 10)}'
      const steps =
        key === 'chi2'
          ? [
              '\\text{totais das linhas: } 30,\\ 30\\quad \\text{das colunas: } 30,\\ 30\\quad \\text{geral: } 60',
              'E = \\frac{\\text{total da linha}\\times\\text{total da coluna}}{\\text{total geral}} = \\frac{30 \\times 30}{60} = 15',
              '\\frac{(10-15)^2}{15} + \\frac{(20-15)^2}{15} + \\frac{(20-15)^2}{15} + \\frac{(10-15)^2}{15}',
              `\\frac{25}{15} + \\frac{25}{15} + \\frac{25}{15} + \\frac{25}{15} = 4 \\cdot ${f(25 / 15)}`,
              `\\chi^2 = ${f(r.chi2)}`,
            ]
          : ['gl = (\\text{linhas}-1)(\\text{colunas}-1) = (2-1)(2-1) = 1', '\\alpha = 0.05', `\\chi^2_{0.05,\;1} = ${f(r.chiCrit)}\\quad\\text{(tabela qui-quadrado)}`]
      return [head, ...steps].join('\n')
    }
    case 'sigmaLevel':
    case 'inExp':
    case 'spec':
    case 'sigmaWithin':
    case 'cp':
    case 'cpk':
    case 'pp':
    case 'ppk':
    case 'outObs':
    case 'outExp':
    case 'ppm':
      return capabilityExample(key, a)
  }
  return null
}

function capabilityExample(key: string, a: All): string {
  const { cap, spec, n, mean, sd, values } = a
  if (!cap) return '\\text{Sem variação nos dados ou limites invertidos: não é possível calcular.}'
  const { lie, lse } = spec
  const st = cap.stats
  const lim = `LIE = ${lie === null ? '\\text{—}' : f(lie)},\\quad LSE = ${lse === null ? '\\text{—}' : f(lse)}`
  const note = a.specGiven ? [] : ['\\text{(limites de exemplo: } \\bar{x} \\pm 4s \\text{)}']
  const w = st.sigmaWithin
  const mr = values.slice(1).map((v, i) => Math.abs(v - values[i]))
  const mrSum = mr.reduce((x, y) => x + y, 0)
  const meanLine = `\\bar{x} = \\frac{${terms(values, '+')}}{${n}} = ${f(mean)}`
  const withinSteps = [
    `MR_i = |x_i - x_{i-1}|\\text{: } ${terms(mr, ',\\ ')}`,
    `\\overline{MR} = \\frac{${terms(mr, '+')}}{${n - 1}} = \\frac{${f(mrSum)}}{${n - 1}} = ${f(mrSum / (n - 1))}`,
    `\\hat{\\sigma}_w = \\frac{\\overline{MR}}{1.128} = \\frac{${f(mrSum / (n - 1))}}{1.128} = ${f(w)}`,
  ]
  const overallStep = `s = \\sqrt{\\frac{\\sum (x_i-\\bar{x})^2}{n-1}} = ${f(sd)}`
  const width = (pre: 'C' | 'P', sigma: number, sym: string) => {
    if (lie === null || lse === null) return []
    return [
      `${pre}_p = \\frac{LSE-LIE}{6\\,${sym}} = \\frac{${f(lse)}-(${f(lie)})}{6\\cdot ${f(sigma)}}`,
      `${pre}_p = \\frac{${f(lse - lie)}}{${f(6 * sigma)}} = ${f((lse - lie) / (6 * sigma))}`,
    ]
  }
  // one ratio per informed limit, then the smaller one
  const centred = (pre: 'C' | 'P', sigma: number, result: number) => {
    const sides = [
      ...(lse === null ? [] : [{ name: `${pre}_{pu}`, top: `${f(lse)}-(${f(mean)})`, gap: lse - mean }]),
      ...(lie === null ? [] : [{ name: `${pre}_{pl}`, top: `${f(mean)}-(${f(lie)})`, gap: mean - lie }]),
    ]
    return [
      ...sides.map((x) => `${x.name} = \\frac{${x.top}}{3\\cdot ${f(sigma)}} = \\frac{${f(x.gap)}}{${f(3 * sigma)}} = ${f(x.gap / (3 * sigma))}`),
      `${pre}_{pk} = \\min(${sides.map((x) => f(x.gap / (3 * sigma))).join(',\\ ')}) = ${f(result)}`,
    ]
  }
  const zs = [lie === null ? null : (lie - mean) / sd, lse === null ? null : (lse - mean) / sd]
  const tails = [zs[0] === null ? null : normCdf(zs[0]), zs[1] === null ? null : 1 - normCdf(zs[1])]
  const expected = [
    meanLine,
    overallStep,
    ...(zs[0] === null ? [] : [`z_{LIE} = \\frac{${f(lie!)} - (${f(mean)})}{${f(sd)}} = ${f(zs[0])},\\quad P(X<LIE) = \\Phi(${f(zs[0])}) = ${f(tails[0]!)}`]),
    ...(zs[1] === null ? [] : [`z_{LSE} = \\frac{${f(lse!)} - (${f(mean)})}{${f(sd)}} = ${f(zs[1])},\\quad P(X>LSE) = 1-\\Phi(${f(zs[1])}) = ${f(tails[1]!)}`]),
    `P(\\text{fora}) = ${tails.filter((t) => t !== null).map((t) => f(t)).join(' + ')} = ${f(st.outExp)}`,
  ]
  const out = values.filter((v) => (lie !== null && v < lie) || (lse !== null && v > lse))
  const counted = [lim, `\\text{valores: } ${terms(values, ',\\ ')}`, `\\text{valores fora: } ${out.length ? terms(out, ',\\ ') : '\\text{nenhum}'}`]
  const lines = (() => {
    switch (key) {
      case 'spec':
        return [...counted, `${n - out.length} \\text{ dentro e } ${out.length} \\text{ fora, de } ${n}`]
      case 'sigmaWithin':
        return ['\\text{na ordem em que foram medidos:}', `${terms(values, ',\\ ')}`, ...withinSteps]
      case 'cp':
        return lie !== null && lse !== null ? [lim, ...withinSteps, ...width('C', w, '\\hat{\\sigma}_w')] : ['\\text{O Cp exige os dois limites (LIE e LSE).}']
      case 'cpk':
        return [lim, meanLine, ...withinSteps, ...centred('C', w, st.cpk)]
      case 'pp':
        return lie !== null && lse !== null ? [lim, meanLine, overallStep, ...width('P', sd, 's')] : ['\\text{O Pp exige os dois limites (LIE e LSE).}']
      case 'ppk':
        return [lim, meanLine, overallStep, ...centred('P', sd, st.ppk)]
      case 'sigmaLevel':
        return [lim, meanLine, ...withinSteps, ...centred('C', w, st.cpk), `Z = 3 \\times C_{pk} = 3 \\times ${f(st.cpk)} = ${f(st.sigmaLevel)}`]
      case 'inExp':
        return [lim, ...expected, `P(\\text{dentro}) = 1 - ${f(st.outExp)} = ${f(st.inExp)} = ${f(st.inExp * 100)}\\%`]
      case 'outObs':
        return [...counted, `\\frac{\\text{fora}}{n} = \\frac{${out.length}}{${n}} = ${f(st.outObs)} = ${f(st.outObs * 100)}\\%`]
      case 'outExp':
        return [lim, ...expected, `\\text{em porcentagem: } ${f(st.outExp * 100)}\\%`]
      default: // ppm
        return [lim, ...expected, `\\mathrm{PPM} = 10^6 \\times ${f(st.outExp)} = ${Math.round(st.ppm)}`]
    }
  })()
  return [...note, ...lines].join('\n')
}

/** Small random dataset for examples when no entry is open. */
export const randomValues = () => Array.from({ length: 10 }, () => 1 + Math.floor(Math.random() * 30))
