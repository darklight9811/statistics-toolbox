import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ErrorNote } from './controls'
import { clipboardTable, columnName, parseCsv, pasteAt, tableToSheet, toNumber, type Sheet } from './sheet'

// only one page of rows is in the DOM, so big sheets stay responsive
const PAGE = 100
const MIN_ROWS = 8
const cellInput = 'w-full min-w-20 bg-transparent px-1.5 py-0.5 font-mono text-sm outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-inset focus:ring-indigo-400'
const small = 'rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 shadow-sm hover:border-indigo-300 hover:bg-indigo-50'

/** First sheet of an .xlsx file, or a CSV/TSV file, as a table of text cells. */
async function readTable(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser') // loaded only when needed
    const rows = await readSheet(file)
    return rows.map((r) => r.map((c) => (c === null ? '' : c instanceof Date ? c.toLocaleDateString('pt-BR') : String(c))))
  }
  const bytes = await file.arrayBuffer()
  try {
    return parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    return parseCsv(new TextDecoder('windows-1252').decode(bytes)) // Excel's CSV on Windows
  }
}

/** Editable spreadsheet: type, paste from Excel, or open a CSV/.xlsx file. */
export function SheetGrid({ value, onChange, onFile }: { value: Sheet; onChange: (v: Sheet) => void; onFile?: (name: string) => void }) {
  const { names, rows } = value
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const table = useRef<HTMLTableElement>(null)
  // always one blank row after the last, to keep typing
  const total = Math.max(MIN_ROWS, rows.length + 1)
  const pages = Math.ceil(total / PAGE)
  const current = Math.min(page, pages - 1)
  const start = current * PAGE
  // text is only suspicious in a column that is mostly numbers; categories are fine
  const numeric = useMemo(
    () =>
      names.map((_, c) => {
        const filled = rows.filter((r) => r[c]?.trim())
        return filled.filter((r) => !Number.isNaN(toNumber(r[c]))).length * 2 > filled.length
      }),
    [names, rows],
  )
  const visible = Array.from({ length: Math.min(PAGE, total - start) }, (_, i) => start + i)

  const setCell = (r: number, c: number, v: string) => {
    const next = rows.slice()
    while (next.length <= r) next.push(names.map(() => ''))
    next[r] = names.map((_, i) => (i === c ? v : (next[r][i] ?? '')))
    onChange({ names, rows: next })
  }

  const move = (e: KeyboardEvent, r: number, c: number) => {
    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0
    if (!step) return
    e.preventDefault() // Enter must not submit the form
    table.current?.querySelector<HTMLInputElement>(`[data-cell="${r + step}:${c}"]`)?.focus()
  }

  const open = async (file: File) => {
    setError('')
    try {
      const cells = await readTable(file)
      if (!cells.length) throw new Error('O arquivo está vazio.')
      onChange(tableToSheet(cells))
      setPage(0)
      onFile?.(file.name.replace(/\.[^.]+$/, ''))
    } catch (e) {
      setError(`Não foi possível abrir o arquivo: ${(e as Error).message}`)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="max-h-80 overflow-auto rounded-lg border border-slate-300 bg-white">
        <table ref={table} className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th className="w-8 border-b border-r border-slate-200 text-xs font-normal text-slate-400">#</th>
              {names.map((name, c) => (
                <th key={c} className="border-b border-r border-slate-200 p-0">
                  <div className="flex items-center">
                    <input
                      aria-label={`Nome da coluna ${c + 1}`}
                      className={`${cellInput} font-sans font-semibold`}
                      placeholder={columnName([], c)}
                      value={name}
                      onChange={(e) => onChange({ names: names.map((n, i) => (i === c ? e.target.value : n)), rows })}
                      onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                    />
                    {names.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remover ${columnName(names, c)}`}
                        className="px-1 text-slate-400 hover:text-red-600"
                        onClick={() => {
                          if (rows.some((r) => r[c]?.trim()) && !confirm(`Remover a coluna "${columnName(names, c)}" e seus valores?`)) return
                          onChange({ names: names.filter((_, i) => i !== c), rows: rows.map((r) => r.filter((_, i) => i !== c)) })
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r}>
                <td className="border-b border-r border-slate-200 bg-slate-50 px-1 text-right text-xs text-slate-400">{r + 1}</td>
                {names.map((_, c) => {
                  const cell = rows[r]?.[c] ?? ''
                  const invalid = numeric[c] && cell.trim() !== '' && Number.isNaN(toNumber(cell))
                  return (
                    <td key={c} className="border-b border-r border-slate-200 p-0">
                      <input
                        data-cell={`${r}:${c}`}
                        aria-label={`${columnName(names, c)}, linha ${r + 1}`}
                        aria-invalid={invalid}
                        title={invalid ? 'Não é um número: ignorado nos cálculos' : undefined}
                        inputMode="decimal"
                        className={`${cellInput} ${invalid ? 'bg-red-50 text-red-700' : ''}`}
                        value={cell}
                        onChange={(e) => setCell(r, c, e.target.value)}
                        onKeyDown={(e) => move(e, r, c)}
                        onPaste={(e) => {
                          const cells = clipboardTable(e.clipboardData.getData('text'))
                          if (!cells) return
                          e.preventDefault()
                          onChange(pasteAt(value, r, c, cells))
                        }}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <button type="button" className={small} disabled={current === 0} onClick={() => setPage(current - 1)}>
            ← Anterior
          </button>
          <span>
            Linhas {start + 1}–{start + visible.length} de {rows.length}
          </span>
          <button type="button" className={small} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
            Próxima →
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={small} onClick={() => onChange({ names: [...names, ''], rows })}>
          + Coluna
        </button>
        <label className={`${small} cursor-pointer focus-within:ring-2 focus-within:ring-indigo-400`}>
          📂 Abrir CSV / Excel
          <input
            type="file"
            accept=".csv,.tsv,.txt,.xlsx"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = '' // the same file can be picked again
              if (!file) return
              if (rows.some((r) => r.some((c) => c.trim())) && !confirm('Substituir a planilha atual pelo arquivo?')) return
              void open(file)
            }}
          />
        </label>
      </div>
      <span className="text-xs text-slate-500">Cole direto do Excel em qualquer célula. Vírgula ou ponto decimal.</span>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}
