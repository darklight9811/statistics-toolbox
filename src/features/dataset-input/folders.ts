/** Folder paths ("Fábrica/Linha 1") and searching of entries. Pure. */
import type { Run } from './runs'

export const normalizeFolder = (path: string) =>
  path.split('/').map((s) => s.trim()).filter(Boolean).join('/')

export type Folder = { name: string; path: string; entries: Run[]; folders: Folder[]; ids: number[] }

/** Nested folders of the entries; the root holds those without a folder. `ids` includes subfolders. */
export function folderTree(runs: Run[]): Folder {
  const root: Folder = { name: '', path: '', entries: [], folders: [], ids: [] }
  for (const r of runs) {
    let node = root
    node.ids.push(r.id)
    for (const name of normalizeFolder(r.folder ?? '').split('/').filter(Boolean)) {
      let next = node.folders.find((f) => f.name === name)
      if (!next) {
        next = { name, path: node.path ? `${node.path}/${name}` : name, entries: [], folders: [], ids: [] }
        node.folders.push(next)
        node.folders.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      }
      node = next
      node.ids.push(r.id)
    }
    node.entries.push(r)
  }
  return root
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Every word must appear in the title, folder, source or first numbers; accents and case ignored. */
export function matches(r: Run, query: string) {
  const text = plain(`${r.name ?? ''} ${r.folder ?? ''} ${r.source ?? ''} ${r.data.slice(0, 200)}`)
  return plain(query).split(/\s+/).every((w) => text.includes(w))
}

/** New path for a folder (or anything inside it) after renaming `from` to `to`. */
export const movedPath = (path: string, from: string, to: string) => normalizeFolder(to + path.slice(from.length))
