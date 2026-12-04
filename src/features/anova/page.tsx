import { useLiveQuery } from '@tanstack/react-db'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { anova } from '#/shared/anova'
import { ErrorNote, Select } from '../dataset-input/controls'
import { samples } from '../dataset-input/sheet'
import { runsCollection, useEntryValue } from '../dataset-input/runs'
import { ToolLayout, card } from '../dataset-input/tool-layout'
import { formatStat } from '../stats-card/catalog'
import { StatHint } from '../stats-card/stat-hint'
import { StatsCard } from '../stats-card/stats-card'

const route = getRouteApi('/anova')
const fmt = (x: number) => +x.toFixed(4)
const th = 'px-3 py-1.5'
const td = 'px-3 py-1'
const table = 'w-full text-sm'
const thead = 'bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500'

export function AnovaPage() {
  const { run, sel } = route.useSearch()
  const { data, bins, name } = useEntryValue(run)
  const { data: runs } = useLiveQuery((q) => q.from({ r: runsCollection }))
  const navigate = useNavigate({ from: route.id })
  const [alpha, setAlpha] = useState('0.05')

  // each column of each ticked entry is one level (group) of the factor; none ticked = the open entry
  const ticked = sel.flatMap((id) => runs.find((r) => r.id === id) ?? [])
  const groups = samples(ticked.length ? ticked : runs.filter((r) => r.id === run))
  const labels = groups.map((g) => g.label)
  const key = JSON.stringify(groups.map((g) => g.values))
  const result = useMemo(() => {
    if (groups.length < 2) return null
    try {
      return anova(groups.map((g) => g.values), +alpha)
    } catch (e) {
      return e as Error
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, alpha])
  const r = result instanceof Error ? null : result

  return (
    <ToolLayout
      title="🧮 Análise de variância (ANOVA)"
      value={{ data, bins, name }}
      runId={run}
      selected={sel}
      onSelect={(sel) => navigate({ search: (p) => ({ ...p, sel }) })}
      allColumns
      submitLabel="Salvar grupo"
      // a newly saved group is ticked right away
      onSubmit={({ run: id }) => navigate({ search: { run: id, sel: id === undefined || sel.includes(id) ? sel : [...sel, id] } })}
    >
      <section className={card}>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <Select label="Significância α" value={alpha} onChange={setAlpha} options={[['0.01', '1%'], ['0.05', '5%']]} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Um fator: cada coluna é um nível. Digite os grupos em colunas de uma mesma entrada, ou marque várias entradas na lista (3 ou mais grupos para a ANOVA fazer sentido). H₀: todas as médias são iguais; H₁: pelo menos uma difere. Supõe amostras independentes, normais e com variâncias iguais.
        </p>
      </section>
      {result instanceof Error && <ErrorNote>{result.message}</ErrorNote>}
      {!result && <div className={`${card} py-12 text-center text-slate-500`}>Abra uma entrada com 2 colunas ou mais, ou marque entradas na lista.</div>}
      {r && (
        <>
          <section className={`${card} text-center`}>
            <div className={`text-2xl font-bold ${r.reject ? 'text-red-700' : 'text-green-700'}`}>{r.reject ? 'Rejeita H₀' : 'Não rejeita H₀'}</div>
            <div className="text-sm text-slate-600">
              F = {fmt(r.f)} {r.f > r.fCrit ? '>' : '≤'} F tabelado = {fmt(r.fCrit)} · valor-p = {formatStat('pTest', r.p)}
            </div>
          </section>
          <section className={`${card} overflow-x-auto p-0`}>
            <table className={table}>
              <thead className={thead}>
                <tr><th className={th}>Grupo</th><th className={th}>n</th><th className={th}>Total</th><th className={th}>Média</th><th className={th}>Variância</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {r.summaries.map((g, i) => (
                  <tr key={i}>
                    <td className={`${td} font-sans`}>{labels[i]}</td><td className={td}>{g.n}</td><td className={td}>{fmt(g.n * g.mean)}</td><td className={td}>{fmt(g.mean)}</td><td className={td}>{fmt(g.sd ** 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className={`${card} overflow-x-auto p-0`}>
            <table className={table}>
              <thead className={thead}>
                <tr><th className={th}>Fonte</th><th className={th}>Soma de quadrados</th><th className={th}>GL</th><th className={th}>Variância</th><th className={th}>F</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                <tr><td className={`${td} font-sans`}>Entre os grupos</td><td className={td}>{fmt(r.ssBetween)}</td><td className={td}>{r.df1}</td><td className={td}>{fmt(r.s2e)}</td><td className={td}>{fmt(r.f)}</td></tr>
                <tr><td className={`${td} font-sans`}>Dentro dos grupos</td><td className={td}>{fmt(r.ssWithin)}</td><td className={td}>{r.df2}</td><td className={td}>{fmt(r.s2d)}</td><td className={td} /></tr>
                <tr><td className={`${td} font-sans`}>Total</td><td className={td}>{fmt(r.ssBetween + r.ssWithin)}</td><td className={td}>{r.N - 1}</td><td className={td} /><td className={td} /></tr>
              </tbody>
            </table>
          </section>
          <StatsCard stats={{ s2e: r.s2e, s2d: r.s2d, f: r.f, fCrit: r.fCrit, pTest: r.p, q: r.q }} run={run} />
          <section className={`${card} overflow-x-auto p-0`}>
            <h2 className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Teste de Tukey (<StatHint k="dms" run={run} />)
            </h2>
            {!r.reject && <p className="px-3 pb-2 text-xs text-slate-500">A ANOVA não apontou diferença; as comparações abaixo são só informativas.</p>}
            <table className={table}>
              <thead className={thead}>
                <tr><th className={th}>Par</th><th className={th}>Diferença das médias</th><th className={th}>DMS</th><th className={th}>Conclusão</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {r.pairs.map((p) => (
                  <tr key={`${p.i}-${p.j}`}>
                    <td className={`${td} font-sans`}>{labels[p.i]} × {labels[p.j]}</td><td className={td}>{fmt(p.diff)}</td><td className={td}>{fmt(p.dms)}</td>
                    <td className={`${td} font-sans ${p.differs ? 'font-semibold text-red-700' : 'text-slate-500'}`}>{p.differs ? 'diferem' : 'não diferem'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </ToolLayout>
  )
}
