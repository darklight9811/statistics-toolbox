import { useState } from 'react'
import { folderTree, matches, movedPath, normalizeFolder, type Folder } from './folders'
import { runsCollection, type Run } from './runs'

const small = 'shrink-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-400 transition'

/** Saved entries grouped in folders, with search. Checkboxes appear when `onSelect` is given. */
export function EntryList({
  runs,
  runId,
  selected,
  onSelect,
  onOpen,
}: {
  runs: Run[]
  runId?: number
  selected: number[]
  onSelect?: (ids: number[]) => void
  onOpen: (r: Run) => void
}) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<string[]>([])
  // newest first
  const tree = folderTree([...runs].sort((a, b) => b.id - a.id).filter((r) => matches(r, query)))

  const tick = (ids: number[], on: boolean) =>
    onSelect?.(on ? [...selected, ...ids.filter((id) => !selected.includes(id))] : selected.filter((id) => !ids.includes(id)))

  // folder actions reach every entry inside, including those hidden by the search
  const inside = (path: string) =>
    runs.filter((r) => `${normalizeFolder(r.folder ?? '')}/`.startsWith(`${path}/`))

  const rename = (path: string) => {
    const to = prompt('Novo caminho da pasta (use / para subpastas; vazio = sem pasta)', path)
    if (to === null) return
    runsCollection.update(inside(path).map((r) => r.id), (drafts) => {
      for (const d of drafts) d.folder = movedPath(normalizeFolder(d.folder ?? ''), path, to)
    })
  }

  const remove = (path: string) => {
    const ids = inside(path).map((r) => r.id)
    if (confirm(`Remover a pasta "${path}" e suas ${ids.length} entradas?`)) runsCollection.delete(ids)
  }

  const row = (r: Run) => (
    <li key={r.id} className="flex items-stretch gap-1">
      {onSelect && (
        <input
          type="checkbox"
          aria-label="Selecionar entrada"
          className="size-4 shrink-0 self-center accent-indigo-600"
          checked={selected.includes(r.id)}
          onChange={(e) => tick([r.id], e.target.checked)}
        />
      )}
      <button
        type="button"
        title={r.source}
        className={`min-w-0 flex-1 truncate rounded-lg border px-2 py-1 text-left font-mono text-xs transition hover:border-indigo-300 hover:bg-indigo-50 ${
          r.id === runId ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-slate-50'
        }`}
        onClick={() => onOpen(r)}
      >
        {/* only the start of the data: sets can be huge */}
        {r.name || r.data.slice(0, 80).replace(/\s+/g, ' ')}
        {r.source && <span className="ml-1 font-sans text-slate-400">· {r.source}</span>}
      </button>
      <button
        type="button"
        aria-label="Remover"
        className={`${small} hover:border-red-300 hover:bg-red-50 hover:text-red-600`}
        onClick={() => runsCollection.delete(r.id)}
      >
        ×
      </button>
    </li>
  )

  const folder = (f: Folder) => {
    const open = query.trim() !== '' || !closed.includes(f.path)
    return (
      <li key={f.path}>
        <div className="flex items-center gap-1">
          {onSelect && (
            <input
              type="checkbox"
              aria-label={`Selecionar pasta ${f.path}`}
              className="size-4 shrink-0 accent-indigo-600"
              checked={f.ids.every((id) => selected.includes(id))}
              onChange={(e) => tick(f.ids, e.target.checked)}
            />
          )}
          <button
            type="button"
            aria-expanded={open}
            className="min-w-0 flex-1 truncate py-0.5 text-left text-sm font-medium hover:text-indigo-600"
            onClick={() => setClosed(open ? [...closed, f.path] : closed.filter((p) => p !== f.path))}
          >
            {open ? '📂' : '📁'} {f.name} <span className="text-xs font-normal text-slate-400">({f.ids.length})</span>
          </button>
          <button type="button" aria-label={`Renomear pasta ${f.path}`} className={`${small} hover:text-indigo-600`} onClick={() => rename(f.path)}>
            ✎
          </button>
          <button type="button" aria-label={`Remover pasta ${f.path}`} className={`${small} hover:text-red-600`} onClick={() => remove(f.path)}>
            ×
          </button>
        </div>
        {open && (
          <ul className="ml-2 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-2">
            {f.folders.map(folder)}
            {f.entries.map(row)}
          </ul>
        )}
      </li>
    )
  }

  return (
    <>
      <input
        type="search"
        aria-label="Buscar entradas"
        placeholder="Buscar por título, pasta ou origem"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
        {tree.folders.map(folder)}
        {tree.entries.map(row)}
      </ul>
      {!tree.ids.length && <p className="text-xs text-slate-500">Nenhuma entrada encontrada.</p>}
    </>
  )
}
