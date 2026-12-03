/** The few IndexedDB operations the entries collection needs. */
const DB = 'statistics-toolbox'
const STORE = 'entries'

let opening: Promise<IDBDatabase> | undefined

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      opening = undefined
      reject(req.error)
    }
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void) {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    // resolve only once committed, so a quota error is never reported as saved
    tx.oncomplete = () => resolve(req?.result as T)
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Falha ao gravar'))
  })
}

export const readAll = <T>() => run<T[]>('readonly', (s) => s.getAll())

export const writeAll = (put: object[], remove: number[] = []) =>
  run('readwrite', (s) => {
    for (const row of put) s.put(row)
    for (const id of remove) s.delete(id)
  })
