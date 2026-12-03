import { useState } from 'react'
import { folderTree, matches, movedPath, normalizeFolder, type Folder } from './folders'
import { foldersCollection, keepFolder, runsCollection, type Run } from './runs'

const small = 'shrink-0 rounded px-1.5 text-xs text-slate-400 transition hover:bg-slate-100'
const bar = 'rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50'

const within = (path: string, root: string) => `${path}/`.startsWith(`${root}/`)

/** Directory tree of folders and saved entries, with search. Checkboxes appear when `onSelect` is given. */
export function EntryList({
  runs,
  folders,
  runId,
  selected,
  onSelect,
  onOpen,
  onEdit,
  onNew,
}: {
  runs: Run[]
  /** saved folder paths, so empty folders show up too */
  folders: string[]
  runId?: number
  selected: number[]
  onSelect?: (ids: number[]) => void
  onOpen: (r: Run) => void
  onEdit: (r: Run) => void
  onNew: (folder: string) => void
}) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<string[]>([])
  const searching = query.trim() !== ''
  // newest first; a search only shows folders that hold a match
  const tree = folderTree([...runs].sort((a, b) => b.id - a.id).filter((r) => matches(r, query)), searching ? [] : folders)

  const tick = (ids: number[], on: boolean) =>
    onSelect?.(on ? [...selected, ...ids.filter((id) => !selected.includes(id))] : selected.filter((id) => !ids.includes(id)))

  // folder actions reach every entry inside, including those hidden by the search
  const inside = (path: string) => runs.filter((r) => within(normalizeFolder(r.folder ?? ''), path))
  const savedInside = (path: string) => folders.filter((f) => within(f, path))

  const create = (parent: string) => {
    const name = prompt(parent ? `Nova pasta dentro de "${parent}"` : 'Nome da nova pasta (use / para subpastas)')
    if (name === null) return
    const path = normalizeFolder(`${parent}/${name}`)
    if (path !== parent) keepFolder(path)
    setClosed((c) => c.filter((p) => !within(path, p)))
  }

  const rename = (path: string) => {
    const to = prompt('Novo caminho da pasta (use / para subpastas; vazio = sem pasta)', path)
    if (to === null || normalizeFolder(to) === path) return
    const moved = inside(path).map((r) => r.id)
    if (moved.length)
      runsCollection.update(moved, (drafts) => {
        for (const d of drafts) d.folder = movedPath(normalizeFolder(d.folder ?? ''), path, to)
      })
    const old = savedInside(path)
    if (old.length) foldersCollection.delete(old)
    for (const f of [path, ...old]) keepFolder(movedPath(f, path, to))
  }

  const remove = (path: string) => {
    const ids = inside(path).map((r) => r.id)
    if (!confirm(`Remover a pasta "${path}"${ids.length ? ` e suas ${ids.length} entradas` : ''}?`)) return
    if (ids.length) runsCollection.delete(ids)
    const old = savedInside(path)
    if (old.length) foldersCollection.delete(old)
  }

  const row = (r: Run) => (
    <li key={r.id} className="flex items-center gap-1">
      {onSelect && (
        <input
          type="checkbox"
          aria-label="Selecionar entrada"
          className="size-4 shrink-0 accent-indigo-600"
          checked={selected.includes(r.id)}
          onChange={(e) => tick([r.id], e.target.checked)}
        />
      )}
      <button
        type="button"
        title={r.source}
        className={`min-w-0 flex-1 truncate rounded px-1.5 py-0.5 text-left text-sm transition hover:bg-indigo-50 ${
          r.id === runId ? 'bg-indigo-100 font-semibold text-indigo-700' : ''
        }`}
        onClick={() => onOpen(r)}
      >
        {/* only the start of the data: sets can be huge */}
        📄 {r.name || r.data.slice(0, 80).replace(/\s+/g, ' ')}
        {r.source && <span className="ml-1 text-xs font-normal text-slate-400">· {r.source}</span>}
      </button>
      <button type="button" aria-label="Editar entrada" title="Editar" className={`${small} hover:text-indigo-600`} onClick={() => onEdit(r)}>
        ✎
      </button>
      <button
        type="button"
        aria-label="Remover"
        title="Remover"
        className={`${small} hover:text-red-600`}
        onClick={() => {
          keepFolder(r.folder) // the directory stays even when its last entry goes
          runsCollection.delete(r.id)
        }}
      >
        ×
      </button>
    </li>
  )

  const folder = (f: Folder) => {
    const open = searching || !closed.includes(f.path)
    const actions = [
      ['+📄', `Nova entrada em ${f.path}`, () => onNew(f.path)],
      ['+📁', `Nova subpasta em ${f.path}`, () => create(f.path)],
      ['✎', `Renomear pasta ${f.path}`, () => rename(f.path)],
      ['×', `Remover pasta ${f.path}`, () => remove(f.path)],
    ] as const
    return (
      <li key={f.path}>
        <div className="flex items-center gap-1">
          {onSelect && (
            <input
              type="checkbox"
              aria-label={`Selecionar pasta ${f.path}`}
              className="size-4 shrink-0 accent-indigo-600"
              disabled={!f.ids.length}
              checked={f.ids.length > 0 && f.ids.every((id) => selected.includes(id))}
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
          {actions.map(([icon, label, action]) => (
            <button key={label} type="button" aria-label={label} title={label} className={`${small} hover:text-indigo-600`} onClick={action}>
              {icon}
            </button>
          ))}
        </div>
        {open && (
          <ul className="ml-2 flex flex-col gap-0.5 border-l border-slate-200 pl-2">
            {f.folders.map(folder)}
            {f.entries.map(row)}
          </ul>
        )}
      </li>
    )
  }

  const empty = !tree.folders.length && !tree.entries.length

  return (
    <>
      <div className="mb-2 flex gap-1.5">
        <button type="button" className={`${bar} flex-1`} onClick={() => onNew('')}>
          + Nova entrada
        </button>
        <button type="button" className={`${bar} flex-1`} onClick={() => create('')}>
          + Nova pasta
        </button>
      </div>
      <input
        type="search"
        aria-label="Buscar entradas"
        placeholder="Buscar por título, pasta ou origem"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="flex max-h-[28rem] flex-col gap-0.5 overflow-y-auto">
        {tree.folders.map(folder)}
        {tree.entries.map(row)}
      </ul>
      {empty && <p className="text-xs text-slate-500">{searching ? 'Nenhuma entrada encontrada.' : 'Nada salvo ainda.'}</p>}
    </>
  )
}
