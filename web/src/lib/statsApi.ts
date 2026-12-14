/** Endpoint statistiche: sul dominio Vercel è relativo; sul mirror GitHub
 *  Pages (e su qualsiasi altro host pubblico) /api/stats non esiste (404),
 *  quindi si chiama l'API Vercel in assoluto — il server accetta solo
 *  l'origine del mirror in CORS. In locale resta relativo, così le prove
 *  di sviluppo non sporcano i contatori veri. */
export function statsApiUrl(): string {
  const host = window.location.hostname
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) {
    return '/api/stats'
  }
  return 'https://eventi-penisola-sorrentina-e-dintorni.vercel.app/api/stats'
}
