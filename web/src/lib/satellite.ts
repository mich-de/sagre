/* Immagini satellitari meteo in tempo reale (EUMETSAT Meteosat MTG/MSG) e
 * radar precipitazioni (RainViewer), senza chiavi API e con CORS aperto. */

export const EUMETSAT_WMS_URL = 'https://view.eumetsat.int/geoserver/wms'
export const EUMETSAT_COASTLINE_LAYER = 'backgrounds:ne_10m_coastline'

export type SatelliteMode = 'geocolour' | 'infrared' | 'radar'

export interface SatelliteFrame {
  /** Timestamp ISO UTC per EUMETSAT WMS, oppure URL tile per RainViewer. */
  value: string
  /** Ora locale italiana (es. "11:30"). */
  label: string
  /** Data + ora locale leggibile. */
  fullLabel: string
}

const ROME_TIME_FMT = new Intl.DateTimeFormat('it-IT', {
  timeZone: 'Europe/Rome',
  hour: '2-digit',
  minute: '2-digit',
})

const ROME_FULL_FMT = new Intl.DateTimeFormat('it-IT', {
  timeZone: 'Europe/Rome',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** Costruisce gli ultimi scatti satellitari EUMETSAT allineati alla cadenza
 *  ufficiale (10 min per MTG GeoColour, 15 min per MSG Infrarosso), con
 *  margine di ~25 min per garantire che il fotogramma sia già pubblicato. */
export function buildEumetsatFrames(
  cadenceMinutes: 10 | 15,
  frameCount = 7,
  stepMinutes = 30,
  now: Date = new Date(),
): SatelliteFrame[] {
  const safeMs = now.getTime() - 25 * 60_000
  const cadenceMs = cadenceMinutes * 60_000
  const latestMs = Math.floor(safeMs / cadenceMs) * cadenceMs
  const stepMs = stepMinutes * 60_000

  const frames: SatelliteFrame[] = []
  for (let i = frameCount - 1; i >= 0; i--) {
    const d = new Date(latestMs - i * stepMs)
    frames.push({
      value: d.toISOString().replace(/\.\d{3}Z$/, '.000Z'),
      label: ROME_TIME_FMT.format(d),
      fullLabel: ROME_FULL_FMT.format(d),
    })
  }
  return frames
}

interface RainViewerPayload {
  host?: string
  radar?: {
    past?: Array<{ time: number; path: string }>
    nowcast?: Array<{ time: number; path: string }>
  }
}

/** Recupera i fotogrammi radar precipitazioni delle ultime 2 ore da RainViewer. */
export async function fetchRainViewerFrames(): Promise<SatelliteFrame[]> {
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json')
    if (!res.ok) return []
    const data = (await res.json()) as RainViewerPayload
    const host = data.host || 'https://tilecache.rainviewer.com'
    const past = data.radar?.past ?? []
    const nowcast = data.radar?.nowcast ?? []
    const all = [...past.slice(-10), ...nowcast.slice(0, 2)]
    return all.map((frame) => {
      const d = new Date(frame.time * 1000)
      return {
        value: `${host}${frame.path}/256/{z}/{x}/{y}/6/1_1.png`,
        label: ROME_TIME_FMT.format(d),
        fullLabel: ROME_FULL_FMT.format(d),
      }
    })
  } catch {
    return []
  }
}
