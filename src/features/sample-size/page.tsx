import { getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { sampleSize } from '#/shared/inference'
import { attempt, CONFIDENCE, ErrorNote, num, NumField, Select } from '../dataset-input/controls'
import { ToolLayout, card } from '../dataset-input/tool-layout'
import { StatsCard } from '../stats-card/stats-card'

const route = getRouteApi('/sample-size')

export function SampleSizePage() {
  const { run, sel } = route.useSearch()
  const [kind, setKind] = useState('proportion')
  const [confidence, setConfidence] = useState('0.95')
  const [e, setE] = useState('')
  const [p, setP] = useState('0,5')
  const [sigma, setSigma] = useState('')
  const [N, setN] = useState('')
  const proportion = kind === 'proportion'

  const result = attempt([e, N, proportion ? p : sigma], () => {
    const [err, spreadValue] = [num(e), num(proportion ? p : sigma)]
    if (err === undefined || spreadValue === undefined) return null
    return sampleSize({ confidence: +confidence, e: err, N: num(N), ...(proportion ? { p: spreadValue } : { sigma: spreadValue }) })
  })

  return (
    <ToolLayout title="🎲 Tamanho da amostra" runId={run} selected={sel}>
      <section className={card}>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <Select label="Estimar" value={kind} onChange={setKind} options={[['proportion', 'Proporção'], ['mean', 'Média']]} />
          <Select label="Confiança" value={confidence} onChange={setConfidence} options={CONFIDENCE} />
          <NumField label="Margem de erro" value={e} onChange={setE} placeholder={proportion ? '0,05' : 'na unidade'} />
          {proportion ? (
            <NumField label="Proporção esperada" value={p} onChange={setP} />
          ) : (
            <NumField label="Desvio padrão σ" value={sigma} onChange={setSigma} />
          )}
          <NumField label="População N" value={N} onChange={setN} placeholder="infinita" />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {proportion ? 'Margem e proporção em decimal (5% = 0,05). Sem estimativa prévia, use 0,5.' : 'A margem de erro usa a mesma unidade do desvio padrão.'}
        </p>
      </section>
      {result instanceof Error && <ErrorNote>{result.message}</ErrorNote>}
      {result && !(result instanceof Error) && (
        <>
          <section className={`${card} text-center`}>
            <div className="text-xs text-slate-500">Colete pelo menos</div>
            <div className="font-mono text-4xl font-bold text-indigo-700">{result.n}</div>
            <div className="text-xs text-slate-500">elementos (arredondado para cima)</div>
          </section>
          <StatsCard stats={{ crit: result.z, n0: result.n0, nSample: result.n }} run={run} />
        </>
      )}
    </ToolLayout>
  )
}
