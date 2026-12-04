import { z } from 'zod'
import { keepFolder, RunSchema, runsCollection, type Run } from './runs'

const BackupSchema = z.object({ app: z.literal('statistics-toolbox'), version: z.literal(1), entries: z.array(RunSchema), folders: z.array(z.string()).default([]) })

/** JSON text of a backup file holding every entry. */
export const serializeEntries = (entries: Run[], folders: string[] = []) =>
  JSON.stringify({ app: 'statistics-toolbox', version: 1, entries, folders }, null, 2)

/** Restores entries from a backup file: same id replaces the entry, new ids are added. Throws on an invalid file. Returns how many were restored. */
export async function importEntries(file: File) {
  let json: unknown
  try {
    json = JSON.parse(await file.text())
  } catch {
    throw new Error('O arquivo não é um JSON válido.')
  }
  const parsed = BackupSchema.safeParse(json)
  if (!parsed.success) throw new Error('O arquivo não parece um backup desta ferramenta.')
  await runsCollection.preload() // otherwise stored entries would look new
  for (const e of parsed.data.entries) {
    const saved = runsCollection.has(e.id)
      ? runsCollection.update(e.id, (d) => {
          Object.assign(d, { name: e.name, data: e.data, columns: e.columns, col: e.col, bins: e.bins, folder: e.folder, source: e.source })
        })
      : runsCollection.insert(e)
    await saved.when('settled')
  }
  parsed.data.folders.forEach((f) => keepFolder(f))
  return parsed.data.entries.length
}
