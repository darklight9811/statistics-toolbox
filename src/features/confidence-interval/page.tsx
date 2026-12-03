import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { confidenceInterval, summarize } from '#/shared/inference'
import { attempt, CONFIDENCE, ErrorNote, num, NumField, Select } from '../dataset-input/controls'
import { parseNumbers } from '../dataset-input/parse'
import { useEntryValue } from '../dataset-input/runs'
import { ToolLayout, card } from '../dataset-input/tool-layout'
import { StatsCard } from '../stats-card/stats-card'

const route = getRouteApi('/confidence-interval')
const fmt = (x: number) => +x.toFixed(4)

export function ConfidenceIntervalPage() {
  const { run, sel } = route.useSearch()
  const { data, bins, name } = useEntryValue(run)
  const navigate = useNavigate({ from: route.id })
  const [confidence, setConfidence] = useState('0.95')
  const [sigma, setSigma] = useState('')
  const [N, setN] = useState('')
  const [n, setCount] = useState('')
  const [mean, setMean] = useState('')
  const [sd, setSd] = useState('')

  const result = attempt([sigma, N, n, mean, sd], () => {
    // typed summary values win over the open entry
    const entry = data.trim() ? summarize(parseNumbers(data)) : undefined
    const s = { n: num(n) ?? entry?.n, mean: num(mean) ?? entry?.mean, sd: num(sd) ?? entry?.sd ?? (num(sigma) === undefined ? undefined : 0) }
    if (s.n === undefined || s.mean === undefined || s.sd === undefined) return null
    const sample = { n: s.n, mean: s.mean, sd: s.sd }
    return { sample, ...confidenceInterval(sample, +confidence, num(sigma), num(N)) }
  })
  const r = result instanceof Error ? null : result

  return (
    <ToolLayout
      title="↔️ Intervalo de confiança"
      value={{ data, bins, name }}
      runId={run}
      selected={sel}
      submitLabel="Usar estes dados"
      onSubmit={(search) => navigate({ search })}
    >
      <section className={card}>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <Select label="Confiança" value={confidence} onChange={setConfidence} options={CONFIDENCE} />
          <NumField label="σ populacional" value={sigma} onChange={setSigma} placeholder="desconhecido" />
          <NumField label="População N" value={N} onChange={setN} placeholder="infinita" />
        </div>
        <h2 className="mb-2 mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Ou dados resumidos (vazio = da entrada)</h2>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <NumField label="n" value={n} onChange={setCount} />
          <NumField label="Média x̄" value={mean} onChange={setMean} />
          <NumField label="Desvio s" value={sd} onChange={setSd} />
        </div>
      </section>
      {result instanceof Error && <ErrorNote>{result.message}</ErrorNote>}
      {!result && <div className={`${card} py-12 text-center text-slate-500`}>Insira os dados ou preencha n, média e desvio.</div>}
      {r && (
        <>
          <section className={`${card} text-center`}>
            <div className="text-xs text-slate-500">Intervalo de {+confidence * 100}% para a média</div>
            <div className="font-mono text-2xl font-bold text-indigo-700">{fmt(r.low)} ≤ μ ≤ {fmt(r.high)}</div>
            <div className="text-xs text-slate-500">
              {r.df === undefined ? 'Distribuição normal (z): σ conhecido' : `t de Student com ${r.df} graus de liberdade`}
              {r.finite && ' · correção de população finita aplicada'}
            </div>
          </section>
          <StatsCard
            stats={{ n: r.sample.n, mean: r.sample.mean, ...(r.df !== undefined && { sd: r.sample.sd, df: r.df }), crit: r.crit, margin: r.margin, ciLow: r.low, ciHigh: r.high }}
            run={run}
          />
        </>
      )}
    </ToolLayout>
  )
}
