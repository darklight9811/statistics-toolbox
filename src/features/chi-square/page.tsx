import { useLiveQuery } from '@tanstack/react-db'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { chiSquare } from '#/shared/anova'
import { ErrorNote, Select } from '../dataset-input/controls'
import { parseNumbers } from '../dataset-input/parse'
import { runsCollection, useEntryValue } from '../dataset-input/runs'
import { categoricalColumns, crosstab } from '../dataset-input/sheet'
import { ToolLayout, card } from '../dataset-input/tool-layout'
import { formatStat } from '../stats-card/catalog'
import { StatsCard } from '../stats-card/stats-card'

const route = getRouteApi('/chi-square')
const fmt = (x: number) => +x.toFixed(4)

export function ChiSquarePage() {
  const { run, sel } = route.useSearch()
  const [text, setText] = useState('')
  const [alpha, setAlpha] = useState('0.05')

  const navigate = useNavigate({ from: route.id })
  const { bins, name } = useEntryValue(run)
  const { data: runs } = useLiveQuery((q) => q.from({ r: runsCollection }))

  // raw answers in the open entry are counted here; otherwise the counts are typed
  const entry = runs.find((r) => r.id === run)
  const columns = entry?.columns ? categoricalColumns(entry) : []
  const [source, setSource] = useState('sheet')
  const [picked, setPicked] = useState<[number, number]>([-1, -1])
  const fromSheet = source === 'sheet' && columns.length > 1
  // the last two categorical columns by default: in "group, answer" files that is the right pair
  const find = (i: number, fallback: number) => (columns.find((c) => c.index === i) ?? columns[fallback])?.index ?? -1
  const a = find(picked[0], columns.length - 2), b = find(picked[1], columns.length - 1)
  const nameOf = (i: number) => columns.find((c) => c.index === i)?.name ?? ''
  const cross = useMemo(() => (fromSheet && entry && a !== b ? crosstab(entry, a, b) : null), [fromSheet, entry, a, b])

  const result = useMemo(() => {
    const lines = text.split('\n').filter((l) => l.trim())
    if (fromSheet ? !cross : lines.length < 2) return null
    try {
      const observed = cross ? cross.table : lines.map((l) => parseNumbers(l))
      return { observed, ...chiSquare(observed, +alpha) }
    } catch (e) {
      return e as Error
    }
  }, [text, alpha, fromSheet, cross])
  const options = columns.map((c) => [String(c.index), c.name] as [string, string])
  const r = result instanceof Error ? null : result

  return (
    <ToolLayout
      title="🔲 Teste qui-quadrado"
      value={{ data: '', bins, name }}
      runId={run}
      selected={sel}
      allColumns
      submitLabel="Usar estes dados"
      onSubmit={(search) => navigate({ search })}
    >
      <section className={card}>
        <div className="flex flex-wrap items-start gap-3 text-sm">
          {columns.length > 1 && (
            <Select label="Dados" value={source} onChange={setSource} options={[['sheet', 'Colunas da planilha'], ['typed', 'Contagens digitadas']]} />
          )}
          {fromSheet && (
            <>
              <Select label="Variável das linhas" value={String(a)} onChange={(v) => setPicked([+v, b])} options={options} />
              <Select label="Variável das colunas" value={String(b)} onChange={(v) => setPicked([a, +v])} options={options} />
            </>
          )}
          {!fromSheet && <label className="flex min-w-60 flex-1 flex-col gap-1 font-medium">
            Frequências observadas
            <span className="text-xs font-normal text-slate-500">Uma linha da tabela por linha; colunas separadas por espaço ou ponto e vírgula.</span>
            <textarea
              className="h-28 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              placeholder={'30 10\n20 40'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>}
          <Select label="Significância α" value={alpha} onChange={setAlpha} options={[['0.01', '1%'], ['0.05', '5%'], ['0.1', '10%']]} />
        </div>
        <p className="mt-2 text-xs text-slate-500">H₀: as variáveis categóricas são independentes; H₁: há associação entre elas. Para contar a partir dos dados brutos, abra uma planilha com uma coluna por variável e uma linha por indivíduo.
          {cross && cross.skipped > 0 && ` ${cross.skipped} linhas incompletas ficaram de fora.`}
        </p>
      </section>
      {result instanceof Error && <ErrorNote>{result.message}</ErrorNote>}
      {!result && <div className={`${card} py-12 text-center text-slate-500`}>{fromSheet ? 'Escolha duas variáveis diferentes.' : 'Digite a tabela de contagens (pelo menos 2 × 2) ou abra uma planilha com os dados.'}</div>}
      {r && (
        <>
          <section className={`${card} text-center`}>
            <div className={`text-2xl font-bold ${r.reject ? 'text-red-700' : 'text-green-700'}`}>
              {r.reject ? 'Rejeita H₀: há associação' : 'Não rejeita H₀: sem evidência de associação'}
            </div>
            <div className="text-sm text-slate-600">
              χ² = {fmt(r.chi2)} {r.chi2 > r.chiCrit ? '>' : '≤'} χ² tabelado = {fmt(r.chiCrit)} · valor-p = {formatStat('pTest', r.p)}
            </div>
          </section>
          <StatsCard stats={{ chi2: r.chi2, df: r.df, chiCrit: r.chiCrit, pTest: r.p }} run={run} />
          <section className={`${card} overflow-x-auto p-0`}>
            <h2 className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Observado (esperado)</h2>
            <table className="w-full text-sm">
              {cross && (
                <thead className="bg-slate-100 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-1">{nameOf(a)} \ {nameOf(b)}</th>
                    {cross.colLabels.map((l) => <th key={l} className="px-3 py-1">{l}</th>)}
                    <th className="px-3 py-1">Total</th>
                  </tr>
                </thead>
              )}
              <tbody className="divide-y divide-slate-100 font-mono">
                {r.observed.map((row, i) => (
                  <tr key={i}>
                    <th className="px-3 py-1 text-left font-sans text-xs text-slate-500">{cross ? cross.rowLabels[i] : `Linha ${i + 1}`}</th>
                    {row.map((o, j) => (
                      <td key={j} className="px-3 py-1">{o} <span className="text-slate-400">({fmt(r.expected[i][j])})</span></td>
                    ))}
                    <td className="px-3 py-1 font-semibold">{r.rowTotals[i]}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <th className="px-3 py-1 text-left font-sans text-xs text-slate-500">Total</th>
                  {r.colTotals.map((c, j) => <td key={j} className="px-3 py-1">{c}</td>)}
                  <td className="px-3 py-1">{r.total}</td>
                </tr>
              </tbody>
            </table>
          </section>
          {r.expected.flat().some((e) => e < 5) && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Há frequência esperada menor que 5: a aproximação qui-quadrado pode não ser confiável.
            </p>
          )}
        </>
      )}
    </ToolLayout>
  )
}
