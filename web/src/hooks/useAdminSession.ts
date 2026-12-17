// Sessione admin per le azioni riservate dentro le pagine pubbliche.
// Fail-safe: finché il server non conferma, il pulsante resta nascosto;
// errore, 404 o sessione assente = nessun pulsante.

import { useEffect, useState } from 'react'
import { adminApi, type AdminSession } from '../lib/adminApi'

const TTL_MS = 15_000
let cached: boolean | null = null
let cachedAt = 0
let inflight: Promise<boolean> | null = null

/** Da chiamare dopo login/logout per non mostrare pulsanti con lo stato vecchio. */
export function invalidateAdminSession() {
  cached = null
  cachedAt = 0
  inflight = null
}

export function checkAdminSession(): Promise<boolean> {
  if (cached !== null && Date.now() - cachedAt < TTL_MS) return Promise.resolve(cached)
  if (inflight) return inflight
  inflight = adminApi<AdminSession>('session')
    .then((session) => {
      cached = session?.authenticated === true
      cachedAt = Date.now()
      return cached
    })
    .catch(() => {
      cached = false
      cachedAt = Date.now()
      return false
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function useAdminSession(): boolean {
  const [isAdmin, setIsAdmin] = useState(cached === true)
  useEffect(() => {
    let alive = true
    void checkAdminSession().then((ok) => {
      if (alive) setIsAdmin(ok)
    })
    return () => {
      alive = false
    }
  }, [])
  return isAdmin
}
