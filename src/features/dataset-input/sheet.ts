/**
 * An entry as a spreadsheet. Pure.
 * Stored form: with `columns` (their names), `data` is one line per row with tab-separated cells;
 * without it, `data` is a single list of numbers (the format of older entries).
 */
export type Sheet = { names: string[]; rows: string[][] }
type Stored = { data: string; columns?: string[]; col?: number }

/** Number in a cell ("3,5" or "3.5"); NaN when blank or not a number. */
export const toNumber = (cell: string) => {
  const t = cell.replace(/\s/g, '').replace(',', '.')
  return t === '' ? NaN : Number(t)
}

export const columnName = (names: string[], i: number) => names[i]?.trim() || `Coluna ${i + 1}`

export function toSheet({ data, columns }: Stored): Sheet {
  if (columns) return { names: [...columns], rows: data ? data.split('\n').map((l) => l.split('\t')) : [] }
  return { names: [''], rows: data.split(/[\s;]+/).filter(Boolean).map((v) => [v]) }
}

/** Drops trailing blank rows and unnamed blank columns; a lone unnamed column becomes a plain list. */
export function fromSheet({ names, rows }: Sheet): { data: string; columns?: string[] } {
  const clean = (s = '') => s.replace(/[\t\r\n]+/g, ' ').trim()
  let height = rows.length
  while (height && rows[height - 1].every((c) => !clean(c))) height--
  let width = names.length
  while (width > 1 && !clean(names[width - 1]) && rows.every((r) => !clean(r[width - 1]))) width--
  const cells = rows.slice(0, height).map((r) => Array.from({ length: width }, (_, i) => clean(r[i])))
  if (width === 1 && !clean(names[0])) return { data: cells.map((r) => r[0]).filter(Boolean).join('\n'), columns: undefined }
  return { data: cells.map((r) => r.join('\t')).join('\n'), columns: names.slice(0, width).map(clean) }
}

/** Columns that hold at least one number. `cells` keeps row positions (NaN where there is no number). */
export function numericColumns(entry: Stored) {
  const { names, rows } = toSheet(entry)
  return names.flatMap((_, index) => {
    const cells = rows.map((r) => toNumber(r[index] ?? ''))
    return cells.some(Number.isFinite) ? [{ index, name: columnName(names, index), cells }] : []
  })
}

/** The numbers single-dataset tools analyse: the chosen column, else the first with numbers. */
export function selectedData(entry: Stored) {
  if (!entry.columns) return entry.data
  const cols = numericColumns(entry)
  const col = cols.find((c) => c.index === entry.col) ?? cols[0]
  return col ? col.cells.filter(Number.isFinite).join('\n') : ''
}

/** One sample per numeric column of each entry, for tools that compare groups. */
export function samples(entries: (Stored & { id: number; name?: string })[]) {
  return entries.flatMap((e, i) => {
    const cols = numericColumns(e)
    const title = e.name || `Entrada ${i + 1}`
    return cols.map((c) => ({
      id: e.id,
      label: cols.length > 1 ? `${title} · ${c.name}` : title,
      cells: c.cells,
      values: c.cells.filter(Number.isFinite),
    }))
  })
}

/** Columns usable as a categorical variable: from 2 to 20 different values (so ids and measurements are out). */
export function categoricalColumns(entry: Stored) {
  const { names, rows } = toSheet(entry)
  return names.flatMap((_, index) => {
    const values = new Set<string>()
    for (const r of rows) {
      const v = r[index]?.trim()
      if (v && values.add(v).size > 20) return []
    }
    return values.size > 1 ? [{ index, name: columnName(names, index) }] : []
  })
}

/** Counts of each pair of values of two columns; rows missing either value are `skipped`. */
export function crosstab(entry: Stored, a: number, b: number) {
  const { rows } = toSheet(entry)
  const pairs = rows.flatMap((r) => {
    const x = r[a]?.trim(), y = r[b]?.trim()
    return x && y ? [[x, y]] : []
  })
  const labels = (i: number) => [...new Set(pairs.map((p) => p[i]))].sort((x, y) => x.localeCompare(y, 'pt-BR', { numeric: true }))
  const rowLabels = labels(0), colLabels = labels(1)
  const table = rowLabels.map(() => colLabels.map(() => 0))
  for (const [x, y] of pairs) table[rowLabels.indexOf(x)][colLabels.indexOf(y)]++
  return { rowLabels, colLabels, table, skipped: rows.length - pairs.length }
}

/** A table from a file or the clipboard; a first row without any number is taken as column names. */
export function tableToSheet(all: string[][]): Sheet {
  // course files start with blank rows (the exercise text floats over them)
  const start = all.findIndex((r) => r.some((c) => c.trim()))
  const table = start > 0 ? all.slice(start) : all
  const width = table.reduce((w, r) => Math.max(w, r.length), 1)
  const first = table[0] ?? []
  const header = table.length > 1 && first.some((c) => c.trim()) && first.every((c) => Number.isNaN(toNumber(c)))
  return {
    names: Array.from({ length: width }, (_, i) => (header ? (first[i]?.trim() ?? '') : '')),
    rows: header ? table.slice(1) : table,
  }
}

/** CSV or TSV text; the separator is guessed from the first line and quotes are honoured. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, '')
  const first = body.split(/\r?\n/, 1)[0]
  // a lone "1,5" is a decimal, not two cells
  const sep = first.includes(';') ? ';' : first.includes('\t') ? '\t' : Number.isNaN(toNumber(first)) ? ',' : null
  const table: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (body[i + 1] === '"') cell += body[++i]
      else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === sep) {
      row.push(cell)
      cell = ''
    } else if (c === '\n') {
      table.push([...row, cell])
      row = []
      cell = ''
    } else if (c !== '\r') cell += c
  }
  if (cell || row.length) table.push([...row, cell])
  return table
}

/** Cells in clipboard text; undefined when it is a single value (the input handles that itself). */
export function clipboardTable(text: string): string[][] | undefined {
  const lines = text.replace(/\r/g, '').replace(/\n+$/, '').split('\n')
  if (lines.length > 1 || lines[0].includes('\t')) return lines.map((l) => l.split('\t'))
  // "1 2 3" or "1; 2; 3" on one line fills a column, as the old text box did
  const list = lines[0].split(/[\s;]+/).filter(Boolean)
  return list.length > 1 && list.every((v) => Number.isFinite(toNumber(v))) ? list.map((v) => [v]) : undefined
}

/** Writes `table` into the sheet starting at a cell, growing it as needed. */
export function pasteAt(sheet: Sheet, row: number, col: number, table: string[][]): Sheet {
  const empty = sheet.rows.every((r) => r.every((c) => !c.trim())) && sheet.names.every((n) => !n)
  // pasting into a blank sheet brings the header row along
  if (empty && row === 0 && col === 0) return tableToSheet(table)
  const width = table.reduce((w, r) => Math.max(w, col + r.length), sheet.names.length)
  const rows = sheet.rows.slice()
  table.forEach((cells, i) => {
    while (rows.length <= row + i) rows.push([])
    const next = rows[row + i].slice()
    cells.forEach((v, j) => (next[col + j] = v))
    rows[row + i] = Array.from(next, (v) => v ?? '')
  })
  return { names: Array.from({ length: width }, (_, i) => sheet.names[i] ?? ''), rows }
}
