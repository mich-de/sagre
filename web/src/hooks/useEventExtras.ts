import { useCallback } from 'react'
import { EMPTY_EXTRAS, type EventExtras } from '../lib/postersPure'

interface UseEventExtrasResult {
  extras: Record<string, EventExtras>
  loading: boolean
  reload: () => void
  /** Mai `undefined`: chi disegna un evento senza scheda usa i valori neutri. */
  extrasOf: (eventId: string) => EventExtras
}

/** Le schede Firestore sono state rimosse: eventi e locandine arrivano dai
 *  CSV/WebP statici. Il hook resta come punto unico per i valori neutri. */
export function useEventExtras(): UseEventExtrasResult {
  const extrasOf = useCallback(
    (eventId: string) => ({ ...EMPTY_EXTRAS, eventId }),
    []
  )

  return { extras: {}, loading: false, reload: () => {}, extrasOf }
}
