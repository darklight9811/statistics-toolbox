import { computeCapability } from '#/features/process-capability/domain'
import { STATS } from '#/features/stats-card/catalog'
import { computeAllStats, statExample } from '#/features/stats-card/examples'
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { computeBoxPlot } from '#/features/box-plot/domain'
import { computeDistribution, computeRange } from '#/features/probability-distribution/domain'
import { computeNormalProbability, invNorm } from '#/features/normal-probability/domain'
import { computeHistogram } from '#/features/histogram/domain'
import { confidenceInterval, oneSampleTest, pairedTest, sampleSize, summarize, twoSampleTest } from './inference'
import { modes, sturges } from './describe'
import { tCdf, tInv } from './t'
import { anova, chiSquare, tukeyQ } from './anova'
import { folderTree, matches, movedPath, normalizeFolder } from '#/features/dataset-input/folders'
import { parseLegacy } from '#/features/dataset-input/runs'
import { modes as modesOf } from './describe'
import { thin } from './thin'
import { normCdf } from './normal'
import { categoricalColumns, clipboardTable, crosstab, fromSheet, tableToSheet, parseCsv, pasteAt, samples, selectedData, toSheet } from '../features/dataset-input/sheet'

describe('normal helpers', () => {
  it('normCdf matches known values', () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 6)
    expect(normCdf(1.96)).toBeCloseTo(0.975, 3)
  })
  it('invNorm inverts normCdf', () => {
    for (const p of [0.01, 0.25, 0.5, 0.9]) expect(normCdf(invNorm(p))).toBeCloseTo(p, 5)
  })
})

describe('course conventions', () => {
  it('Sturges as in the slides, and modes', () => {
    expect(sturges(80)).toBe(7)
    expect(modes([100, 90, 110, 100, 100, 2500])).toEqual([100])
    expect(modes([1, 2, 3])).toEqual([])
  })
})

describe('inference (examples from the course slides)', () => {
  it('t distribution matches table values', () => {
    expect(tInv(0.975, 9)).toBeCloseTo(2.262, 3)
    expect(tCdf(0, 5)).toBeCloseTo(0.5, 9)
    expect(tCdf(-2.776, 4)).toBeCloseTo(0.025, 4)
  })
  it('sample size', () => {
    expect(sampleSize({ confidence: 0.95, sigma: 6250, e: 500 }).n).toBe(601)
    expect(sampleSize({ confidence: 0.95, p: 0.5, e: 0.05 }).n).toBe(385)
    expect(sampleSize({ confidence: 0.95, p: 0.5, e: 0.05, N: 1000 }).n).toBe(278)
    expect(() => sampleSize({ confidence: 0.95, p: 2, e: 0.05 })).toThrow()
  })
  it('confidence interval', () => {
    const r = confidenceInterval(summarize([9, 8, 12, 7, 9, 6, 11, 6, 10, 9]), 0.95)
    expect(r.low).toBeCloseTo(7.267, 2)
    expect(r.high).toBeCloseTo(10.133, 2)
    expect(confidenceInterval({ n: 100, mean: 500, sd: 0 }, 0.95, 5).margin).toBeCloseTo(0.98, 6)
  })
  it('hypothesis tests reach the slide conclusions', () => {
    expect(oneSampleTest(summarize([8.15, 9.02, 8.52, 8.95, 7.95]), 9, 0.05, 'two').reject).toBe(false)
    expect(oneSampleTest({ n: 10, mean: 16.6, sd: 0 }, 15, 0.05, 'two', 2).reject).toBe(true)
    const cans = oneSampleTest({ n: 64, mean: 1991, sd: 0 }, 2000, 0.05, 'two', 40)
    expect(cans.p).toBeCloseTo(0.0719, 3)
    expect(cans.reject).toBe(false)
    const s = { n: 10, mean: 5, sd: 2 }
    expect(twoSampleTest(s, s, 0.05, 'two').p).toBeCloseTo(1, 6)
    expect(pairedTest([5, 6, 7, 9], [4, 4, 6, 7], 0.05, 'greater').reject).toBe(true)
    expect(() => pairedTest([1, 2], [1], 0.05, 'two')).toThrow()
  })
})

describe('ANOVA and chi-square', () => {
  it('critical values match the printed tables', () => {
    expect(tukeyQ(0.05, 3, 12)).toBeCloseTo(3.773, 2)
    expect(tukeyQ(0.01, 4, 20)).toBeCloseTo(5.02, 1)
  })
  it('one-way ANOVA with Tukey', () => {
    const r = anova([[1, 2, 3], [2, 3, 4], [5, 6, 7]], 0.05)
    expect(r.s2e).toBeCloseTo(13, 9)
    expect(r.s2d).toBeCloseTo(1, 9)
    expect(r.f).toBeCloseTo(13, 9)
    expect(r.fCrit).toBeCloseTo(5.143, 3)
    expect(r.reject).toBe(true)
    expect(r.pairs.map((p) => p.differs)).toEqual([false, true, true])
    expect(() => anova([[1, 2]], 0.05)).toThrow()
  })
  it('chi-square of association', () => {
    const r = chiSquare([[10, 20], [20, 10]], 0.05)
    expect(r.chi2).toBeCloseTo(6.6667, 3)
    expect(r.chiCrit).toBeCloseTo(3.841, 3)
    expect(r.p).toBeCloseTo(0.00982, 4)
    expect(chiSquare([[5, 5, 5], [5, 5, 5]], 0.05).p).toBeCloseTo(1, 9)
    expect(() => chiSquare([[1, 2], [3]], 0.05)).toThrow()
  })
})

describe('entry organisation and large sets', () => {
  const run = (id: number, folder?: string, name = '') => ({ id, name, data: '1 2 3', bins: 0, folder })
  it('builds nested folders and renames paths', () => {
    expect(normalizeFolder(' A / B/ ')).toBe('A/B')
    const tree = folderTree([run(1), run(2, 'A/B'), run(3, 'A')])
    expect(tree.entries.map((r) => r.id)).toEqual([1])
    expect(tree.folders[0].ids).toEqual([2, 3])
    expect(tree.folders[0].folders[0].path).toBe('A/B')
    const withEmpty = folderTree([run(1, 'A')], ['C/D', 'A'])
    expect(withEmpty.folders.map((f) => [f.path, f.ids.length])).toEqual([['A', 1], ['C', 0]])
    expect(withEmpty.folders[1].folders[0].path).toBe('C/D')
    expect(movedPath('A/B', 'A', 'X/Y')).toBe('X/Y/B')
    expect(movedPath('A/B', 'A', '')).toBe('B')
  })
  it('searches ignoring accents and case', () => {
    expect(matches(run(1, 'Fábrica', 'Eixos'), 'fabrica EIX')).toBe(true)
    expect(matches(run(1, 'Fábrica'), 'lab')).toBe(false)
  })
  it('reads the old localStorage format and skips broken entries', () => {
    const text = JSON.stringify({ 'n:1': { versionKey: 'x', data: run(1) }, 'n:2': { data: { id: 'bad' } } })
    expect(parseLegacy(text).map((r) => r.id)).toEqual([1])
    expect(parseLegacy('nope')).toEqual([])
    expect(parseLegacy(null)).toEqual([])
  })
  it('handles huge sets', () => {
    const big = Array.from({ length: 200_000 }, (_, i) => i)
    expect(modesOf(big)).toEqual([])
    expect(computeHistogram(big).stats.n).toBe(200_000)
    expect(computeNormalProbability(big).stats.n).toBe(200_000)
    const t = thin(big)
    expect([t.length, t[0], t.at(-1)]).toEqual([2000, 0, 199_999])
  })
})

describe('box plot', () => {
  it('computes quartiles and outliers', () => {
    const { summaries } = computeBoxPlot([{ label: 'a', values: [1, 2, 3, 4, 5, 100] }])
    expect(summaries[0]).toMatchObject({ n: 6, median: 3.5, q1: 2.25, q3: 4.75, outliers: 1 })
  })
  it('suffixes repeated labels', () => {
    const g = { label: 'x', values: [1, 2] }
    expect(computeBoxPlot([g, g]).summaries.map((s) => s.label)).toEqual(['x', 'x (2)'])
  })
})

describe('probability distribution', () => {
  const d = computeDistribution([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  it('P within ±1σ is about 68%', () => {
    const { mean, sd } = d.stats
    expect(computeRange(d, mean - sd, mean + sd).probability).toBeCloseTo(0.6827, 3)
  })
  it('has the same stats as the histogram', () => {
    const v = [1, 2, 2, 3, 3, 3, 4, 4, 5]
    expect(computeDistribution(v).stats).toMatchObject(computeHistogram(v).stats)
  })
  it('rejects inverted bounds', () => {
    expect(() => computeRange(d, 5, 1)).toThrow()
  })
})

describe('histogram and normal probability', () => {
  it('counts add up to n', () => {
    const h = computeHistogram([1, 2, 2, 3, 3, 3, 4, 4, 5])
    expect(h.bins.reduce((a, b) => a + b.count, 0)).toBe(9)
  })
  it('shares the histogram stats', () => {
    const v = [1, 2, 2, 3, 3, 3, 4, 4, 5]
    const { n, min, max, mean, median, q1, q3, sd, skew, kurt } = computeHistogram(v).stats
    expect(computeNormalProbability(v).stats).toMatchObject({ n, min, max, mean, median, q1, q3, sd, skew, kurt })
  })
  it('needs at least 3 numbers', () => {
    expect(() => computeNormalProbability([1, 2])).toThrow()
  })
})

describe('stat examples', () => {
  const v = [1, 2, 2, 3, 3, 3, 4, 4, 5]
  const all = computeAllStats(v, 0)!
  it('every catalog stat has an example ending in its computed value', () => {
    for (const k of Object.keys(STATS)) expect(statExample(k, all), k).toBeTruthy()
    expect(statExample('mean', all)).toContain(`= ${+all.mean.toFixed(4)}`)
    expect(statExample('q1', all)).toContain(`${+all.q1.toFixed(4)}`)
  })
  it('formulas and examples are valid LaTeX', () => {
    for (const [k, m] of Object.entries(STATS)) {
      expect(() => katex.renderToString(m.formula, { throwOnError: true }), k).not.toThrow()
      for (const line of statExample(k, all)!.split('\n')) expect(() => katex.renderToString(line, { throwOnError: true }), `${k}: ${line}`).not.toThrow()
    }
  })
})

describe('worked examples show the progression', () => {
  it('stay valid for negative values, one-sided limits and a tiny set', () => {
    for (const all of [computeAllStats([-5, -3, -3, -1, 0, 2, 4, 9, 12], 0, -4)!, computeAllStats([1, 2], 0, undefined, 3)!]) {
      for (const k of Object.keys(STATS))
        for (const line of statExample(k, all)!.split('\n')) {
          expect(line, k).not.toMatch(/NaN|undefined|Infinity/)
          expect(() => katex.renderToString(line, { throwOnError: true, strict: 'ignore' }), `${k}: ${line}`).not.toThrow()
        }
    }
  })
  it('have several steps', () => {
    const all = computeAllStats([1, 2, 2, 3, 3, 3, 4, 4, 5], 0)!
    for (const k of ['mean', 'sd', 'q1', 'skew', 'ad', 'cpk', 'ciLow', 'chi2', 'f'])
      expect(statExample(k, all)!.split('\n').length, k).toBeGreaterThan(1)
  })
})

describe('entry as a spreadsheet', () => {
  const table = { data: '1\t4,5\n2\t\n3\t6', columns: ['antes', 'depois'] }
  it('keeps old entries as one column and round-trips tables', () => {
    expect(toSheet({ data: '1 2,5; 3' }).rows).toEqual([['1'], ['2,5'], ['3']])
    expect(fromSheet(toSheet({ data: '1 2' }))).toEqual({ data: '1\n2', columns: undefined })
    expect(fromSheet(toSheet(table))).toEqual(table)
    expect(fromSheet({ names: ['', ''], rows: [['1', ''], ['', '']] })).toEqual({ data: '1', columns: undefined })
  })
  it('picks the chosen column and lists one sample per column', () => {
    expect(selectedData(table)).toBe('1\n2\n3')
    expect(selectedData({ ...table, col: 1 })).toBe('4.5\n6')
    const s = samples([{ id: 1, name: 'A', ...table }])
    expect(s.map((x) => x.label)).toEqual(['A · antes', 'A · depois'])
    expect(s[1].cells[1]).toBeNaN()
  })
  it('counts raw answers into a contingency table', () => {
    const sheet = tableToSheet([['', '', ''], ['id', 'grupo', 'refri'], ...Array.from({ length: 30 }, (_, i) => [String(i), i < 15 ? '1' : '2', i % 3 ? 'Diet' : 'Normal'])])
    const entry = fromSheet(sheet)
    expect(entry.columns).toEqual(['id', 'grupo', 'refri'])
    expect(categoricalColumns(entry).map((c) => c.name)).toEqual(['grupo', 'refri'])
    expect(crosstab(entry, 1, 2)).toEqual({ rowLabels: ['1', '2'], colLabels: ['Diet', 'Normal'], table: [[10, 5], [10, 5]], skipped: 0 })
  })
  it('reads CSV and clipboard text', () => {
    expect(parseCsv('a;"b;c"\r\n1,5;2\r\n')).toEqual([['a', 'b;c'], ['1,5', '2']])
    expect(parseCsv('x,y\n1,2')).toEqual([['x', 'y'], ['1', '2']])
    expect(parseCsv('1,5\n2,5')).toEqual([['1,5'], ['2,5']])
    expect(clipboardTable('7')).toBeUndefined()
    expect(clipboardTable('1 2 3')).toEqual([['1'], ['2'], ['3']])
    expect(pasteAt({ names: [''], rows: [] }, 0, 0, [['h', 'k'], ['1', '2']])).toEqual({ names: ['h', 'k'], rows: [['1', '2']] })
    expect(pasteAt({ names: [''], rows: [['9']] }, 1, 0, [['1', '2']])).toEqual({ names: ['', ''], rows: [['9'], ['1', '2']] })
  })
})

describe('entries backup', () => {
  it('imports a backup file, replacing by id and adding new ones', async () => {
    const { importEntries, serializeEntries } = await import('#/features/dataset-input/backup')
    const { runsCollection } = await import('#/features/dataset-input/runs')
    const file = (text: string) => ({ text: async () => text }) as File
    const n = await importEntries(file(serializeEntries([{ id: 1, name: 'a', data: '1 2 3', bins: 0 }, { id: 2, data: '4 5', bins: 3 }])))
    expect(n).toBe(2)
    await importEntries(file(serializeEntries([{ id: 1, name: 'b', data: '9', bins: 0 }])))
    expect(runsCollection.get(1)?.name).toBe('b')
    expect(runsCollection.has(2)).toBe(true)
    await expect(importEntries(file('{"x":1}'))).rejects.toThrow()
    await expect(importEntries(file('nope'))).rejects.toThrow()
  })
})

describe('process capability', () => {
  const v = [9, 10, 11, 10, 9, 11, 10, 12, 8, 10]
  it('Pp = width / 6s and Ppk equals Pp when centred', () => {
    const { d, stats } = computeCapability(v, 0, d0(v) - 3, d0(v) + 3)
    expect(stats.pp).toBeCloseTo(6 / (6 * d.stats.sd), 6)
    expect(stats.ppk).toBeCloseTo(stats.pp, 6)
  })
  it('one-sided limit gives Cpk but no Cp; expected out of spec is the normal tail', () => {
    const { stats, d } = computeCapability(v, 0, null, 12)
    expect(stats.cp).toBeUndefined()
    expect(stats.cpk).toBeCloseTo((12 - d.stats.mean) / (3 * stats.sigmaWithin), 6)
    expect(stats.outObs).toBe(0)
    expect(stats.outExp).toBeGreaterThan(0)
  })
  it('counts observed values outside the limits and rejects inverted limits', () => {
    expect(computeCapability(v, 0, 9, 11).stats.outObs).toBeCloseTo(0.2, 6) // 8 and 12 out; 9 and 11 are in
    expect(() => computeCapability(v, 0, 12, 9)).toThrow()
  })
})
function d0(v: number[]) {
  return v.reduce((a, b) => a + b, 0) / v.length
}
