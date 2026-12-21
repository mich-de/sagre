/** Finestra del tema natalizio nella testata: fino all'Epifania 2027 compresa,
 *  calcolata sul calendario italiano (Europe/Rome). Dal 7 gennaio 2027 torna
 *  automaticamente la testata Banditore ordinaria. */
export const CHRISTMAS_HEADER_START = '2026-12-01'
export const CHRISTMAS_HEADER_END = '2027-01-06'

/** Data ISO locale in Italia (YYYY-MM-DD), indipendente dal fuso del browser. */
export function romeIsoDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Vero se l'header deve mostrare l'animazione natalizia (fino al 6 gennaio 2027). */
export function isChristmasHeaderActive(now: Date = new Date()): boolean {
  const day = romeIsoDate(now)
  return day >= CHRISTMAS_HEADER_START && day <= CHRISTMAS_HEADER_END
}
