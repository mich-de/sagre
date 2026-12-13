// Proxy del feed ICS pubblico del calendario eventi.
// Serve su Vercel finché la chiave Google Calendar è ristretta al solo
// referrer GitHub Pages: il calendario è pubblico, quindi il suo ICS
// si può leggere senza chiave e senza aggirare restrizioni.
export default async function handler(req, res) {
  const calendarId =
    process.env.GOOGLE_CALENDAR_ID || process.env.VITE_GOOGLE_CALENDAR_ID
  if (!calendarId) {
    res.status(500).json({ error: 'Calendario non configurato' })
    return
  }
  const url = `https://calendar.google.com/calendar/ical/${encodeURIComponent(calendarId)}/public/basic.ics`
  const upstream = await fetch(url)
  if (!upstream.ok) {
    res.status(502).json({ error: `Feed calendario non disponibile (${upstream.status})` })
    return
  }
  const body = await upstream.text()
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
  res.status(200).send(body)
}
