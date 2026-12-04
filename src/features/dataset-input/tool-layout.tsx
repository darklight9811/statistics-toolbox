import { Link } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { useLiveQuery } from '@tanstack/react-db'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { foldersCollection, keepFolder, runsCollection, type Run } from './runs'
import { BackupButtons } from './backup-buttons'
import { Select } from './controls'
import { EntryList } from './entry-list'
import { folderTree, normalizeFolder, type Folder } from './folders'
import { fromSheet, numericColumns, toSheet } from './sheet'
import { SheetGrid } from './sheet-grid'
import { SidebarResizer, useSidebarWidth } from './sidebar-width'
import { TOOLS, UNITS } from './tools'

export const card = 'rounded-xl border border-slate-200 bg-white p-3 shadow-sm'
/** Compact field used next to charts (range and limit inputs). */
export const field =
  'w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200'
const input =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200'

type Value = { data: string; bins: number; name: string }
type Search = { run?: number; sel: number[] }

const actionBtn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium shadow-sm transition active:scale-[0.97]'
const newBtn = `${actionBtn} bg-indigo-600 text-white hover:bg-indigo-700`
const clearBtn = `${actionBtn} bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-600 hover:text-white hover:ring-red-600`

const icon = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const PlusIcon = () => (
  <svg {...icon} aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
)
const TrashIcon = () => (
  <svg {...icon} aria-hidden="true">
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6" />
  </svg>
)

/** Shared page frame for every tool: header, data form and recent entries (shared across tools). */
export function ToolLayout({
  title,
  value,
  runId,
  selected = [],
  onSelect,
  showBins = false,
  allColumns = false,
  submitLabel,
  onSubmit,
  children,
}: {
  title: string
  /** omit (with onSubmit) for tools that take no dataset */
  value?: Value
  runId?: number
  /** ids ticked in the recent list; kept in the URL so they survive tool switches */
  selected?: number[]
  /** when given, entries and folders get a checkbox (multi-entry tools) */
  onSelect?: (sel: number[]) => void
  showBins?: boolean
  /** the tool uses every column, so there is none to choose */
  allColumns?: boolean
  submitLabel?: string
  onSubmit?: (search: Search) => void
  children: ReactNode
}) {
  const { data: runs } = useLiveQuery((q) => q.from({ r: runsCollection }))
  const { data: folderRows } = useLiveQuery((q) => q.from({ f: foldersCollection }))
  const folders = folderRows.map((f) => f.path)
  const [drawer, setDrawer] = useState(false)
  const sidebar = useSidebarWidth()
  // sidebar content: the tree of saved structures, or the form that creates/changes one
  const [tab, setTab] = useState<'files' | 'editor'>()
  const shown = tab ?? (runs.length || folders.length ? 'files' : 'editor')
  // folder a new entry starts in
  const [newFolder, setNewFolder] = useState('')
  useEffect(() => {
    if (!drawer) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [drawer])

  // folder and source belong to the open entry; pages only deal with the data itself
  const entry = runs.find((r) => r.id === runId)
  const blank = { data: '' }
  const initial = { sheet: toSheet(entry ?? blank), bins: value?.bins ?? 0, name: value?.name ?? '', folder: entry?.folder ?? newFolder, source: entry?.source ?? '' }
  const columns = entry ? numericColumns(entry) : []
  const folderPaths = (f: Folder): string[] => f.folders.flatMap((c) => [c.path, ...folderPaths(c)])
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value: typed }) => {
      const { sheet, ...rest } = typed
      const fields = { ...rest, ...fromSheet(sheet), folder: normalizeFolder(typed.folder), source: typed.source.trim() }
      // editing an open entry updates it; otherwise a new entry is created
      let id = runId
      if (id !== undefined && runsCollection.has(id)) {
        runsCollection.update(id, (draft) => {
          Object.assign(draft, fields)
        })
      } else {
        id = Date.now()
        runsCollection.insert({ id, ...fields })
      }
      keepFolder(entry?.folder) // moving an entry out leaves its old directory in place
      keepFolder(fields.folder)
      setTab('editor')
      onSubmit?.({ run: id, sel: selected })
    },
  })

  // the entry may load after first render (localStorage) or change from outside: sync the form
  const loaded = entry !== undefined
  useEffect(() => {
    if (value) form.reset(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, loaded, entry?.folder, newFolder])

  const open = (r: Run) => {
    form.reset({ sheet: toSheet(r), bins: r.bins, name: r.name ?? '', folder: r.folder ?? '', source: r.source ?? '' })
    onSubmit?.({ run: r.id, sel: selected })
  }
  const startNew = (folder: string) => {
    setNewFolder(folder)
    form.reset({ sheet: toSheet(blank), bins: 0, name: '', source: '', folder })
    setTab('editor')
    onSubmit?.({ run: undefined, sel: selected })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 px-4 py-2">
          <button
            type="button"
            aria-label="Abrir menu"
            className="rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-100"
            onClick={() => setDrawer(true)}
          >
            ☰
          </button>
          <h1 className="text-lg font-bold tracking-tight">{title}</h1>
        </div>
      </header>

      <div
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity ${drawer ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setDrawer(false)}
      />
      <nav
        aria-hidden={!drawer}
        className={`fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r border-slate-200 bg-white p-3 shadow-xl transition-transform ${drawer ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ferramentas</h2>
          <button type="button" aria-label="Fechar menu" className="text-slate-400 hover:text-slate-700" onClick={() => setDrawer(false)}>
            ×
          </button>
        </div>
        {UNITS.filter((u) => TOOLS.some((t) => t.unit === u.id)).map((u) => (
        <div key={u.id} className="mb-2">
        <h3 className="mb-1 px-2 text-xs text-slate-400">{u.id}. {u.title}</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {TOOLS.filter((t) => t.unit === u.id).map((t) => (
            <li key={t.to}>
              {/* keeps the open entry while switching tools */}
              <Link
                to={t.to}
                search={{ run: runId, sel: selected }}
                tabIndex={drawer ? 0 : -1}
                onClick={() => setDrawer(false)}
                className="block rounded-lg px-2 py-1.5 hover:bg-indigo-50"
                activeProps={{ className: 'block rounded-lg bg-indigo-100 px-2 py-1.5 font-semibold text-indigo-700' }}
              >
                {t.icon} {t.label}
              </Link>
            </li>
          ))}
        </ul>
        </div>
        ))}
        <Link
          to="/"
          tabIndex={drawer ? 0 : -1}
          onClick={() => setDrawer(false)}
          className="mt-3 block px-2 text-xs text-slate-500 hover:text-indigo-600"
        >
          ← Início
        </Link>
      </nav>

      <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-start lg:gap-0">
        {value && (
        <>
        <aside className="w-full shrink-0 lg:sticky lg:top-3 lg:w-(--sidebar) lg:max-w-[60%]" style={{ '--sidebar': `${sidebar}px` } as CSSProperties}>
          <div className={card}>
            <div role="tablist" className="mb-3 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium">
              {([['files', '🗂️ Arquivos'], ['editor', runId === undefined ? '✏️ Criar' : '✏️ Editar']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={shown === key}
                  className={`flex-1 rounded-md px-2 py-1 transition ${shown === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className={shown === 'editor' ? '' : 'hidden'}>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                form.handleSubmit()
              }}
              className="flex flex-col gap-2"
            >
              <form.Field name="name">
                {(f) => (
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Título
                    <input
                      className={input}
                      placeholder="Sem título"
                      value={f.state.value}
                      onChange={(e) => f.handleChange(e.target.value)}
                    />
                  </label>
                )}
              </form.Field>
              <form.Field name="sheet">
                {(f) => (
                  <div className="flex flex-col gap-1 text-sm font-medium">
                    Números
                    <SheetGrid
                      // a fresh grid (first page, no error) for each entry
                      key={runId ?? 'new'}
                      value={f.state.value}
                      onChange={f.handleChange}
                      onFile={(file) => !form.getFieldValue('name') && form.setFieldValue('name', file)}
                    />
                  </div>
                )}
              </form.Field>
              {showBins && (
                <form.Field name="bins">
                  {(f) => (
                    <label className="flex flex-col gap-1 text-sm font-medium">
                      Classes
                      <span className="text-xs font-normal text-slate-500">
                        0 = automático (Sturges)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className={input}
                        placeholder="0"
                        // 0 (auto) shows as empty so the field can be cleared while typing
                        value={f.state.value || ''}
                        onChange={(e) =>
                          f.handleChange(Math.max(0, Math.min(100, Math.trunc(+e.target.value) || 0)))
                        }
                      />
                    </label>
                  )}
                </form.Field>
              )}
              <div className="flex gap-2">
                {([['folder', 'Pasta', 'Ex.: Fábrica/Linha 1'], ['source', 'Origem', 'Ex.: planilha de maio']] as const).map(([key, label, hint]) => (
                  <form.Field key={key} name={key}>
                    {(f) => (
                      <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
                        {label}
                        <input
                          className={input}
                          placeholder={hint}
                          list={key === 'folder' ? 'entry-folders' : undefined}
                          value={f.state.value}
                          onChange={(e) => f.handleChange(e.target.value)}
                        />
                      </label>
                    )}
                  </form.Field>
                ))}
                <datalist id="entry-folders">
                  {folderPaths(folderTree(runs, folders)).map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <button className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98]">
                {submitLabel}
              </button>
            </form>
            {runId !== undefined && (
              <button type="button" className={`${newBtn} mt-2 w-full justify-center`} onClick={() => startNew(entry?.folder ?? '')}>
                <PlusIcon /> Nova entrada
              </button>
            )}
            </div>
            <div className={shown === 'files' ? '' : 'hidden'}>
              <EntryList
                runs={runs}
                folders={folders}
                runId={runId}
                selected={selected}
                onSelect={onSelect}
                // browsing keeps the tree in view; ✎ goes to the editor
                onOpen={(r) => {
                  setTab('files')
                  open(r)
                }}
                onEdit={(r) => {
                  setTab('editor')
                  open(r)
                }}
                onNew={startNew}
              />
              {(runs.length > 0 || folders.length > 0) && (
                <button
                  type="button"
                  className={`${clearBtn} mt-2 w-full justify-center`}
                  onClick={() => {
                    if (!confirm('Remover todas as entradas e pastas?')) return
                    if (runs.length) runsCollection.delete(runs.map((r) => r.id))
                    if (folders.length) foldersCollection.delete(folders)
                  }}
                >
                  <TrashIcon /> Limpar tudo
                </button>
              )}
              <BackupButtons runs={runs} folders={folders} />
            </div>
          </div>
        </aside>
        <SidebarResizer width={sidebar} />
        </>
        )}

        <main className="flex min-w-0 flex-1 flex-col gap-3">
          {value && !allColumns && entry && columns.length > 1 && (
            <section className={`${card} text-sm`}>
              <Select
                label="Coluna analisada"
                value={String((columns.find((c) => c.index === entry.col) ?? columns[0]).index)}
                onChange={(v) => runsCollection.update(entry.id, (d) => void (d.col = Number(v)))}
                options={columns.map((c) => [String(c.index), c.name])}
              />
            </section>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}
