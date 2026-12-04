/** Folder paths ("Fábrica/Linha 1") and searching of entries. Pure. */
import type { Run } from './runs'

export const normalizeFolder = (path: string) =>
  path.split('/').map((s) => s.trim()).filter(Boolean).join('/')

export type Folder = { name: string; path: string; entries: Run[]; folders: Folder[]; ids: number[] }

/** Nested folders of the entries plus the `empty` paths; the root holds entries without a folder. `ids` includes subfolders. */
export function folderTree(runs: Run[], empty: string[] = []): Folder {
  const root: Folder = { name: '', path: '', entries: [], folders: [], ids: [] }
  // walks to a path, creating what is missing and counting `id` on the way
  const visit = (path: string, id?: number) => {
    let node = root
    if (id !== undefined) node.ids.push(id)
    for (const name of normalizeFolder(path).split('/').filter(Boolean)) {
      let next = node.folders.find((f) => f.name === name)
      if (!next) {
        next = { name, path: node.path ? `${node.path}/${name}` : name, entries: [], folders: [], ids: [] }
        node.folders.push(next)
        node.folders.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      }
      node = next
      if (id !== undefined) node.ids.push(id)
    }
    return node
  }
  for (const path of empty) visit(path)
  for (const r of runs) visit(r.folder ?? '', r.id).entries.push(r)
  return root
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Every word must appear in the title, folder, source or first numbers; accents and case ignored. */
export function matches(r: Run, query: string) {
  const text = plain(`${r.name ?? ''} ${r.folder ?? ''} ${r.source ?? ''} ${r.columns?.join(' ') ?? ''} ${r.data.slice(0, 200)}`)
  return plain(query).split(/\s+/).every((w) => text.includes(w))
}

/** New path for a folder (or anything inside it) after renaming `from` to `to`. */
export const movedPath = (path: string, from: string, to: string) => normalizeFolder(to + path.slice(from.length))
