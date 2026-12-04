import { createCollection, localStorageCollectionOptions, useLiveQuery } from '@tanstack/react-db'
import { z } from 'zod'
import { normalizeFolder } from './folders'
import { readAll, writeAll } from './idb'
import { selectedData } from './sheet'

export const RunSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  /** see sheet.ts for the format */
  data: z.string(),
  /** column names; absent = `data` is a single list of numbers */
  columns: z.array(z.string()).optional(),
  /** column analysed by single-dataset tools */
  col: z.number().optional(),
  bins: z.number(),
  /** path with "/" between levels, empty = no folder */
  folder: z.string().optional(),
  /** free text: where the numbers came from */
  source: z.string().optional(),
})
export type Run = z.infer<typeof RunSchema>

// entries lived in localStorage (about 5 MB) before IndexedDB
const LEGACY = 'histogram-runs'
const MIGRATED = `${LEGACY}.migrated`

/** Entries in the old localStorage format (`{ key: { data: entry } }`); invalid ones are skipped. */
export function parseLegacy(text: string | null): Run[] {
  try {
    return Object.values(JSON.parse(text ?? '{}') as Record<string, { data?: unknown }>).flatMap((v) => {
      const r = RunSchema.safeParse(v?.data)
      return r.success ? [r.data] : []
    })
  } catch {
    return []
  }
}

// absent during server rendering and in tests: entries then live in memory only
const persistent = typeof indexedDB !== 'undefined'

async function load(): Promise<Run[]> {
  if (!persistent) return []
  if (!localStorage.getItem(MIGRATED)) {
    // the old copy is left in place as a fallback; the flag stops deleted entries from coming back
    const old = parseLegacy(localStorage.getItem(LEGACY))
    const have = new Set((await readAll<Run>()).map((r) => r.id))
    await writeAll(old.filter((r) => !have.has(r.id)))
    localStorage.setItem(MIGRATED, '1')
  }
  return readAll<Run>()
}

type Change = { type: 'insert' | 'update' | 'delete'; value: Run }
let apply: (changes: Change[]) => void = () => {}
// keeps other open tabs up to date
const channel = persistent && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(LEGACY) : null
if (channel) channel.onmessage = (e: MessageEvent<Change[]>) => apply(e.data)

async function persist({ transaction }: { transaction: { mutations: { type: Change['type']; modified: object; original: object }[] } }) {
  const changes: Change[] = transaction.mutations.map((m) => ({ type: m.type, value: (m.type === 'delete' ? m.original : m.modified) as Run }))
  if (persistent) {
    try {
      await writeAll(
        changes.filter((c) => c.type !== 'delete').map((c) => c.value),
        changes.filter((c) => c.type === 'delete').map((c) => c.value.id),
      )
    } catch (e) {
      alert(`Não foi possível salvar: ${(e as Error).message}. Libere espaço no navegador ou exporte suas entradas.`)
      throw e // rolls the change back on screen
    }
    // ask the browser not to evict the data when disk space runs low
    void navigator.storage?.persist?.()
  }
  apply(changes)
  channel?.postMessage(changes)
}

export const runsCollection = createCollection<Run, number>({
  getKey: (r) => r.id,
  startSync: true,
  gcTime: 0,
  sync: {
    sync: ({ begin, write, commit, markReady }) => {
      apply = (changes) => {
        begin()
        for (const c of changes) write(c)
        commit()
      }
      load()
        .then((rows) => apply(rows.map((value) => ({ type: 'insert', value }))))
        .catch((e) => alert(`Não foi possível abrir as entradas salvas: ${e.message}`))
        .finally(markReady)
    },
  },
  onInsert: persist,
  onUpdate: persist,
  onDelete: persist,
})

/** Folders that exist on their own, so they can be empty. */
export const foldersCollection = createCollection(
  localStorageCollectionOptions({
    storageKey: 'statistics-toolbox.folders',
    getKey: (f: { path: string }) => f.path,
    schema: z.object({ path: z.string() }),
  }),
)

export function keepFolder(folder = '') {
  const path = normalizeFolder(folder)
  if (path && !foldersCollection.has(path)) foldersCollection.insert({ path })
}

/** Numbers (of the chosen column) of the entry open in the URL (`run`); empty when none. Keeps big datasets out of the URL. */
export function useEntryValue(run?: number) {
  const { data: runs } = useLiveQuery((q) => q.from({ r: runsCollection }))
  const r = runs.find((x) => x.id === run)
  return { data: r ? selectedData(r) : '', bins: r?.bins ?? 0, name: r?.name ?? '' }
}
