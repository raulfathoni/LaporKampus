import type { ReportPhoto } from '../types'

const DB_NAME = 'laporkampus-files'
const STORE_NAME = 'report-photos'
const DB_VERSION = 1

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveReportPhotos(reportId: string, files: File[]): Promise<ReportPhoto[]> {
  if (!files.length) return []
  const db = await openDatabase()
  const metadata: ReportPhoto[] = []

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    files.forEach((file) => {
      const photoId = `${reportId}-${crypto.randomUUID()}`
      store.put(file, `${reportId}:${photoId}`)
      metadata.push({ id: photoId, name: file.name, type: file.type, size: file.size })
    })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })

  db.close()
  return metadata
}

export async function getReportPhoto(reportId: string, photoId: string): Promise<Blob | null> {
  const db = await openDatabase()
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(`${reportId}:${photoId}`)
    request.onsuccess = () => resolve((request.result as Blob) || null)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return blob
}
