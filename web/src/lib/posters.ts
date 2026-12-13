import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { db } from './firebase'
import { cleanProgramma, shiftProgramma, toProgramma, type ProgrammaRow } from './programma'
import type { EventLink } from './links'
import { MAX_IMAGE_BYTES, MAX_LINKS, MAX_NOTE, MAX_PHOTOS, makeThumb, type EventExtras, type EventMedia, type EventPhoto, type EventStatus, type PosterDoc } from './postersPure'
export * from './postersPure'

/* ---------------------------------------------------------------------------
 * Google Calendar sa solo titolo, data e luogo. Tutto il resto — locandine,
 * foto, collegamenti, note dell'organizzatore, categoria forzata, stato della
 * festa — vive qui, in `posters/{eventId}`.
 *
 * Le immagini sono data URL dentro Firestore, che ha un tetto di 1 MiB per
 * documento. Perciò il documento dell'evento resta leggero (solo `thumb`, la
 * miniatura da elenco) e le foto a piena risoluzione stanno una per documento
 * nella sottocollezione `photos`: la prima, `order` più basso, è la copertina.
 * Così la home può leggere in un colpo solo i dati di *tutti* gli eventi senza
 * scaricare megabyte di locandine.
 * ------------------------------------------------------------------------- */

const posterRef = (eventId: string) => doc(db, 'posters', eventId)
const photosRef = (eventId: string) => collection(db, 'posters', eventId, 'photos')

function toExtras(eventId: string, data: PosterDoc | null): EventExtras {
  return {
    eventId,
    thumb: data?.thumb ?? null,
    links: data?.links ?? [],
    note: data?.note ?? '',
    programma: toProgramma(data?.programma),
    category: data?.category ?? null,
    featured: data?.featured ?? false,
    status: data?.status ?? 'confermato',
    hasLegacyCover: Boolean(data?.dataUrl),
    updatedAt: data?.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
    updatedBy: data?.updatedBy ?? '',
  }
}

function assertImageSize(dataUrl: string) {
  if (dataUrl.length > MAX_IMAGE_BYTES) {
    throw new Error("Immagine troppo grande dopo la compressione. Riprova con un'immagine più piccola.")
  }
}

/* --------------------------------------------------------------- lettura -- */

export async function getPoster(eventId: string): Promise<PosterDoc | null> {
  const snap = await getDoc(posterRef(eventId))
  return snap.exists() ? (snap.data() as PosterDoc) : null
}

export async function listPhotos(eventId: string): Promise<EventPhoto[]> {
  const snap = await getDocs(query(photosRef(eventId), orderBy('order')))
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventPhoto, 'id'>) }))
}

/** Una lettura sola per l'intera collezione: la usano home, calendario ed
 *  elenco per sapere chi ha la locandina, chi è in evidenza, chi è annullato. */
export async function listExtras(): Promise<Record<string, EventExtras>> {
  const snap = await getDocs(collection(db, 'posters'))
  const out: Record<string, EventExtras> = {}
  for (const d of snap.docs) out[d.id] = toExtras(d.id, d.data() as PosterDoc)
  return out
}

export async function getEventMedia(eventId: string): Promise<EventMedia> {
  const [poster, photos] = await Promise.all([getPoster(eventId), listPhotos(eventId)])
  return {
    ...toExtras(eventId, poster),
    /* `dataUrl` è il vecchio schema: resta leggibile finché l'evento non passa
       dall'ufficio manifesti, dove viene migrato nella sottocollezione. */
    cover: photos[0]?.dataUrl ?? poster?.dataUrl ?? null,
    photos,
  }
}

/* -------------------------------------------------------------- scrittura -- */

export interface ExtrasPatch {
  thumb?: string | null
  dataUrl?: null
  links?: EventLink[]
  note?: string
  programma?: ProgrammaRow[]
  category?: string | null
  featured?: boolean
  status?: EventStatus
}

/** Scrittura parziale: `null` cancella il campo, i campi assenti restano. */
export async function saveExtras(eventId: string, patch: ExtrasPatch, updatedBy: string): Promise<void> {
  const payload: Record<string, unknown> = {
    eventId,
    updatedAt: serverTimestamp(),
    updatedBy,
  }
  const put = (key: string, value: unknown) => {
    payload[key] = value === null || value === '' ? deleteField() : value
  }
  if (patch.thumb !== undefined) put('thumb', patch.thumb)
  if (patch.dataUrl !== undefined) put('dataUrl', patch.dataUrl)
  if (patch.note !== undefined) put('note', patch.note.slice(0, MAX_NOTE))
  if (patch.category !== undefined) put('category', patch.category)
  if (patch.status !== undefined) put('status', patch.status === 'confermato' ? null : patch.status)
  if (patch.featured !== undefined) put('featured', patch.featured ? true : null)
  if (patch.links !== undefined) {
    payload.links = patch.links.length ? patch.links.slice(0, MAX_LINKS) : deleteField()
  }
  if (patch.programma !== undefined) {
    const rows = cleanProgramma(patch.programma)
    payload.programma = rows.length ? rows : deleteField()
  }
  await setDoc(posterRef(eventId), payload, { merge: true })
}

export async function addPhoto(
  eventId: string,
  dataUrl: string,
  order: number,
  updatedBy: string
): Promise<EventPhoto> {
  assertImageSize(dataUrl)
  const ref = doc(photosRef(eventId))
  await setDoc(ref, { dataUrl, order, updatedAt: serverTimestamp(), updatedBy })
  return { id: ref.id, dataUrl, order }
}

export async function deletePhoto(eventId: string, photoId: string): Promise<void> {
  await deleteDoc(doc(photosRef(eventId), photoId))
}

/** Riscrive solo il campo `order`: rimandare su e giù un data URL da mezzo
 *  megabyte per cambiare posizione sarebbe uno spreco. */
export async function reorderPhotos(
  eventId: string,
  photos: EventPhoto[],
  updatedBy: string
): Promise<EventPhoto[]> {
  const next = photos.map((p, i) => ({ ...p, order: i }))
  await Promise.all(
    next
      .filter((p, i) => photos[i].order !== p.order)
      .map((p) => updateDoc(doc(photosRef(eventId), p.id), { order: p.order, updatedAt: serverTimestamp(), updatedBy }))
  )
  return next
}

/** Toglie foto e collegamenti; le note, la categoria e lo stato restano. */
export async function deleteAllPhotos(eventId: string, updatedBy: string): Promise<void> {
  const photos = await listPhotos(eventId)
  await Promise.all(photos.map((p) => deletePhoto(eventId, p.id)))
  await saveExtras(eventId, { thumb: null, dataUrl: null }, updatedBy)
}

export async function deleteEverything(eventId: string): Promise<void> {
  const photos = await listPhotos(eventId)
  await Promise.all(photos.map((p) => deletePhoto(eventId, p.id)))
  await deleteDoc(posterRef(eventId))
}

/* ----------------------------------------------------------- copia e blocco -- */

export interface CopyParts {
  photos: boolean
  links: boolean
  note: boolean
  programma: boolean
  category: boolean
}

/** Ricopia la scheda di un evento su un altro. Le sagre tornano ogni anno con
 *  la stessa locandina, gli stessi social e la stessa nota: rifare tutto a
 *  mano è la parte più noiosa del lavoro.
 *  Attenzione: con `photos` le immagini di destinazione vengono **sostituite**,
 *  non aggiunte — altrimenti l'ordine e la copertina diventerebbero un caso. */
export async function copyExtras(
  sourceId: string,
  targetId: string,
  parts: CopyParts,
  updatedBy: string,
  /** Di quanti giorni spostare le righe del programma. Le date sono vere, e
   *  quelle dell'anno scorso su una festa di quest'anno non vogliono dire
   *  niente: chi copia sa di quanto distano le due edizioni, questo modulo no. */
  programmaShiftDays = 0
): Promise<void> {
  const source = await getPoster(sourceId)
  const patch: ExtrasPatch = {}
  if (parts.links) patch.links = source?.links ?? []
  if (parts.note) patch.note = source?.note ?? ''
  if (parts.programma) {
    patch.programma = shiftProgramma(toProgramma(source?.programma), programmaShiftDays)
  }
  if (parts.category) patch.category = source?.category ?? null

  if (parts.photos) {
    const [from, existing] = await Promise.all([listPhotos(sourceId), listPhotos(targetId)])
    /* Il vecchio schema tiene la copertina nel documento padre: se la
       sottocollezione è vuota è lì che va cercata. */
    const images = from.length > 0 ? from.map((p) => p.dataUrl) : source?.dataUrl ? [source.dataUrl] : []
    await Promise.all(existing.map((p) => deletePhoto(targetId, p.id)))
    let order = 0
    for (const dataUrl of images.slice(0, MAX_PHOTOS)) {
      await addPhoto(targetId, dataUrl, order++, updatedBy)
    }
    patch.thumb = images[0] ? await makeThumb(images[0]) : null
    patch.dataUrl = null
  }

  await saveExtras(targetId, patch, updatedBy)
}

export interface BulkReport {
  fatti: number
  errori: number
}

/** Stessa modifica su più eventi, uno alla volta: con settanta schede una
 *  raffica di scritture in parallelo si prende solo un errore di quota. */
export async function bulkSaveExtras(
  eventIds: string[],
  patch: ExtrasPatch,
  updatedBy: string,
  onProgress?: (done: number, total: number) => void
): Promise<BulkReport> {
  return runBulk(eventIds, (id) => saveExtras(id, patch, updatedBy), onProgress)
}

/** Svuota le locandine di più eventi. Note, categoria e stato restano. */
export async function bulkDeletePhotos(
  eventIds: string[],
  updatedBy: string,
  onProgress?: (done: number, total: number) => void
): Promise<BulkReport> {
  return runBulk(eventIds, (id) => deleteAllPhotos(id, updatedBy), onProgress)
}

async function runBulk(
  eventIds: string[],
  action: (eventId: string) => Promise<unknown>,
  onProgress?: (done: number, total: number) => void
): Promise<BulkReport> {
  const report: BulkReport = { fatti: 0, errori: 0 }
  let done = 0
  for (const id of eventIds) {
    try {
      await action(id)
      report.fatti += 1
    } catch {
      report.errori += 1
    }
    onProgress?.((done += 1), eventIds.length)
  }
  return report
}

/** Porta una copertina del vecchio schema nella sottocollezione e genera la
 *  miniatura. Gira una volta sola, quando l'organizzatore apre l'evento. */
export async function migrateLegacyCover(
  eventId: string,
  media: EventMedia,
  legacy: string,
  updatedBy: string
): Promise<EventMedia> {
  const moved = await addPhoto(eventId, legacy, -1, updatedBy)
  const photos = await reorderPhotos(eventId, [moved, ...media.photos], updatedBy)
  await saveExtras(eventId, { dataUrl: null, thumb: await makeThumb(legacy) }, updatedBy)
  return { ...media, cover: legacy, photos }
}

export interface RepairReport {
  migrate: number
  thumbs: number
  errori: number
}

/** Passa in rassegna tutte le locandine e rimette in riga quelle rimaste
 *  indietro: copertine del vecchio schema da spostare nella sottocollezione e
 *  foto senza miniatura. Senza, l'evento resta invisibile agli elenchi — che
 *  guardano `thumb` — finché qualcuno non lo apre a mano. */
export async function repairAllPosters(
  updatedBy: string,
  onProgress?: (done: number, total: number) => void
): Promise<RepairReport> {
  const snap = await getDocs(collection(db, 'posters'))
  const targets = snap.docs.filter((d) => {
    const data = d.data() as PosterDoc
    return Boolean(data.dataUrl) || !data.thumb
  })

  const report: RepairReport = { migrate: 0, thumbs: 0, errori: 0 }
  let done = 0

  for (const d of targets) {
    const legacy = (d.data() as PosterDoc).dataUrl
    try {
      if (legacy) {
        const media = await getEventMedia(d.id)
        await migrateLegacyCover(d.id, media, legacy, updatedBy)
        report.migrate += 1
      } else {
        const photos = await listPhotos(d.id)
        if (photos.length > 0) {
          await saveExtras(d.id, { thumb: await makeThumb(photos[0].dataUrl) }, updatedBy)
          report.thumbs += 1
        }
      }
    } catch {
      report.errori += 1
    }
    onProgress?.((done += 1), targets.length)
  }

  return report
}

/* --------------------------------------------------------------- immagini -- */

