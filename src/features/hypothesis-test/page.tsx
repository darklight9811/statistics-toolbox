import { useLiveQuery } from '@tanstack/react-db'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { oneSampleTest, pairedTest, summarize, twoSampleTest, type Alternative } from '#/shared/inference'
import { attempt, ErrorNote, num, NumField, Select } from '../dataset-input/controls'
import { parseNumbers } from '../dataset-input/parse'
import { runsCollection, useEntryValue } from '../dataset-input/runs'
import { samples } from '../dataset-input/sheet'
import { ToolLayout, card } from '../dataset-input/tool-layout'
import { formatStat } from '../stats-card/catalog'
import { StatsCard } from '../stats-card/stats-card'

const route = getRouteApi('/hypothesis-test')
const fmt = (x: number) => +x.toFixed(4)
const SIGN: Record<Alternative, string> = { two: '≠', less: '<', greater: '>' }
const EMPTY = { n: '', mean: '', sd: '' }
type Typed = typeof EMPTY

/** Typed summary values win over the entry; undefined while incomplete. */
function pick(typed: Typed, data: string | undefined, sigmaKnown: boolean) {
  const entry = data?.trim() ? summarize(parseNumbers(data)) : undefined
  const n = num(typed.n) ?? entry?.n
  const mean = num(typed.mean) ?? entry?.mean
  const sd = num(typed.sd) ?? entry?.sd ?? (sigmaKnown ? 0 : undefined)
  return n === undefined || mean === undefined || sd === undefined ? undefined : { n, mean, sd }
}

function SummaryFields({ title, value, onChange }: { title: string; value: Typed; onChange: (v: Typed) => void }) {
  return (
    <>
      <h2 className="mb-2 mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <NumField label="n" value={value.n} onChange={(n) => onChange({ ...value, n })} />
        <NumField label="Média x̄" value={value.mean} onChange={(mean) => onChange({ ...value, mean })} />
        <NumField label="Desvio s" value={value.sd} onChange={(sd) => onChange({ ...value, sd })} />
      </div>
    </>
  )
}

export function HypothesisTestPage() {
  const { run, sel } = route.useSearch()
  const { data, bins, name } = useEntryValue(run)
  const { data: runs } = useLiveQuery((q) => q.from({ r: runsCollection }))
  const navigate = useNavigate({ from: route.id })
  const [kind, setKind] = useState('one')
  const [alpha, setAlpha] = useState('0.05')
  const [alt, setAlt] = useState<Alternative>('two')
  const [mu0, setMu0] = useState('')
  const [sigma, setSigma] = useState('')
  const [a, setA] = useState(EMPTY)
  const [b, setB] = useState(EMPTY)

  // two-sample tests compare the first two columns of the ticked entries (or of the open one)
  const ticked = sel.flatMap((id) => runs.find((r) => r.id === id) ?? [])
  const pair = samples(ticked.length ? ticked : runs.filter((r) => r.id === run)).slice(0, 2)
  const label = (i: number) => pair[i]?.label ?? `amostra ${i + 1}`
  const known = kind !== 'paired' && num(sigma) !== undefined

  const result = attempt([mu0, sigma, ...Object.values(a), ...Object.values(b)], () => {
    if (kind === 'paired') {
      if (pair.length < 2) return null
      const [x, y] = pair
      // columns of one entry pair up by row, so a blank cell drops that row from both
      const rows = x.id === y.id ? x.cells.flatMap((v, i) => (Number.isFinite(v) && Number.isFinite(y.cells[i]) ? [i] : [])) : null
      const r = pairedTest(rows ? rows.map((i) => x.cells[i]) : x.values, rows ? rows.map((i) => y.cells[i]) : y.values, +alpha, alt)
      return { ...r, samples: [r.diff] }
    }
    const first = pick(a, kind === 'one' ? data : pair[0]?.values.join(' '), known)
    if (!first) return null
    if (kind === 'one') {
      const m = num(mu0)
      return m === undefined ? null : { ...oneSampleTest(first, m, +alpha, alt, num(sigma)), samples: [first] }
    }
    const second = pick(b, pair[1]?.values.join(' '), known)
    return second ? { ...twoSampleTest(first, second, +alpha, alt, num(sigma)), samples: [first, second] } : null
  })
  const r = result instanceof Error ? null : result
  const [h0, h1] = kind === 'one' ? [`μ = ${mu0 || 'μ₀'}`, `μ ${SIGN[alt]} ${mu0 || 'μ₀'}`] : kind === 'two' ? ['μ₁ = μ₂', `μ₁ ${SIGN[alt]} μ₂`] : ['μ_d = 0', `μ_d ${SIGN[alt]} 0`]

  return (
    <ToolLayout
      title="⚖️ Teste de hipóteses"
      value={{ data, bins, name }}
      runId={run}
      selected={sel}
      onSelect={(sel) => navigate({ search: (p) => ({ ...p, sel }) })}
      submitLabel="Usar estes dados"
      onSubmit={(search) => navigate({ search })}
    >
      <section className={card}>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <Select label="Teste" value={kind} onChange={setKind} options={[['one', 'Uma amostra'], ['two', 'Duas independentes'], ['paired', 'Duas pareadas']]} />
          <Select label="Significância α" value={alpha} onChange={setAlpha} options={[['0.01', '1%'], ['0.05', '5%'], ['0.1', '10%']]} />
          <Select label="H₁" value={alt} onChange={(v) => setAlt(v as Alternative)} options={[['two', 'diferente (≠)'], ['less', 'menor (<)'], ['greater', 'maior (>)']]} />
          {kind === 'one' && <NumField label="Média testada μ₀" value={mu0} onChange={setMu0} />}
          {kind !== 'paired' && <NumField label="σ populacional" value={sigma} onChange={setSigma} placeholder="desconhecido" />}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          H₀: {h0} · H₁: {h1}.{' '}
          {kind === 'one' ? 'Usa a entrada aberta.' : `Compara duas colunas (da entrada aberta ou das marcadas): ${label(0)} e ${label(1)}.`}
          {kind === 'two' && ' Supõe variâncias iguais (σ, se informado, vale para as duas).'}
        </p>
        {kind === 'one' && <SummaryFields title="Ou dados resumidos (vazio = da entrada)" value={a} onChange={setA} />}
        {kind === 'two' && (
          <>
            <SummaryFields title="Amostra 1, dados resumidos (vazio = da entrada marcada)" value={a} onChange={setA} />
            <SummaryFields title="Amostra 2, dados resumidos (vazio = da entrada marcada)" value={b} onChange={setB} />
          </>
        )}
      </section>
      {result instanceof Error && <ErrorNote>{result.message}</ErrorNote>}
      {!result && <div className={`${card} py-12 text-center text-slate-500`}>Complete os dados acima para ver o resultado do teste.</div>}
      {r && (
        <>
          <section className={`${card} text-center`}>
            <div className={`text-2xl font-bold ${r.reject ? 'text-red-700' : 'text-green-700'}`}>
              {r.reject ? 'Rejeita H₀' : 'Não rejeita H₀'}
            </div>
            <div className="text-sm text-slate-600">
              {r.z ? 'z' : 't'} = {fmt(r.stat)} · valor-p = {formatStat('pTest', r.p)} {r.reject ? '<' : '≥'} α = {alpha.replace('.', ',')}
            </div>
            <div className="text-xs text-slate-500">
              {r.z ? 'Distribuição normal (z)' : `t de Student com ${r.df} graus de liberdade`} · valor crítico{' '}
              {alt === 'two' ? '±' : alt === 'less' ? '−' : ''}{fmt(r.crit)}
            </div>
          </section>
          <StatsCard stats={{ stat: r.stat, ...(r.df !== undefined && { df: r.df }), crit: r.crit, pTest: r.p }} run={run} />
          {r.samples.map((s, i) => (
            <section key={i}>
              <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {kind === 'paired' ? 'Diferenças (1 − 2)' : kind === 'two' ? `Amostra ${i + 1}` : 'Amostra'}
              </h2>
              <StatsCard stats={{ n: s.n, mean: s.mean, ...(!(known && s.sd === 0) && { sd: s.sd }) }} run={run} />
            </section>
          ))}
        </>
      )}
    </ToolLayout>
  )
}
