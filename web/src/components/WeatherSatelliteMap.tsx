import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CloudRain, Globe2, MapPin, Pause, Play, Satellite, Thermometer } from 'lucide-react'
import {
  EUMETSAT_COASTLINE_LAYER,
  EUMETSAT_WMS_URL,
  buildEumetsatFrames,
  fetchRainViewerFrames,
  type SatelliteFrame,
  type SatelliteMode,
} from '../lib/satellite'
import { NOW_SPOTS, type NowWeather } from '../lib/weather'

interface WeatherSatelliteMapProps {
  spots: NowWeather[]
  selectedPlace: string | null
  onSelectPlace: (place: string) => void
}

const PENINSULA_VIEW: { center: L.LatLngTuple; zoom: number } = {
  center: [40.68, 14.38],
  zoom: 8,
}

const ITALY_VIEW: { center: L.LatLngTuple; zoom: number } = {
  center: [41.2, 13.6],
  zoom: 6,
}

const COORD_BY_PLACE = new Map(NOW_SPOTS.map((s) => [s.name, s]))

/** Punti geografici di riferimento sul satellite (zero dipendenza da tile
 *  esterni a pagamento o con watermark API key). */
const CITY_REFS: ReadonlyArray<{ name: string; lat: number; lon: number; maxZoom: number }> = [
  { name: 'Napoli', lat: 40.8518, lon: 14.2681, maxZoom: 11 },
  { name: 'Salerno', lat: 40.6824, lon: 14.7681, maxZoom: 11 },
  { name: 'Roma', lat: 41.9028, lon: 12.4964, maxZoom: 8 },
  { name: 'Bari', lat: 41.1171, lon: 16.8719, maxZoom: 8 },
  { name: 'Palermo', lat: 38.1157, lon: 13.3615, maxZoom: 7 },
  { name: 'Cagliari', lat: 39.2238, lon: 9.1217, maxZoom: 7 },
  { name: 'Firenze', lat: 43.7696, lon: 11.2558, maxZoom: 7 },
]

/** Pin mostrati in base allo zoom così le etichette non si sovrappongono mai. */
const DETAIL_PINS = new Set([
  'Sorrento',
  'Vico Equense',
  'Castellammare di Stabia',
  'Massa Lubrense',
  'Positano',
  'Amalfi',
  'Ischia',
])

const REGIONAL_PINS = new Set(['Ischia', 'Sorrento', 'Amalfi'])

export function WeatherSatelliteMap({
  spots,
  selectedPlace,
  onSelectPlace,
}: WeatherSatelliteMapProps) {
  const [mode, setMode] = useState<SatelliteMode>('geocolour')
  const [scope, setScope] = useState<'peninsula' | 'italy'>('peninsula')
  const [zoomLevel, setZoomLevel] = useState<number>(PENINSULA_VIEW.zoom)
  const [playing, setPlaying] = useState(false)
  const [frameIndex, setFrameIndex] = useState(0)
  const [radarFrames, setRadarFrames] = useState<SatelliteFrame[]>([])
  const [radarLoading, setRadarLoading] = useState(false)
  const [refreshTick] = useState(() => Date.now())

  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const baseLayerRef = useRef<L.Layer | null>(null)
  const overlayLayerRef = useRef<L.Layer | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const refsLayerRef = useRef<L.LayerGroup | null>(null)

  const geocolourFrames = useMemo(
    () => buildEumetsatFrames(10, 7, 30, new Date(refreshTick)),
    [refreshTick]
  )
  const infraredFrames = useMemo(
    () => buildEumetsatFrames(15, 7, 30, new Date(refreshTick)),
    [refreshTick]
  )

  useEffect(() => {
    if (mode !== 'radar' || radarFrames.length > 0) return
    let cancelled = false
    setRadarLoading(true)
    void fetchRainViewerFrames().then((frames) => {
      if (cancelled) return
      setRadarFrames(frames)
      setFrameIndex(Math.max(0, frames.length - 1))
      setRadarLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [mode, radarFrames.length])

  const frames = useMemo(() => {
    if (mode === 'geocolour') return geocolourFrames
    if (mode === 'infrared') return infraredFrames
    return radarFrames
  }, [mode, geocolourFrames, infraredFrames, radarFrames])

  const safeIndex = frames.length > 0 ? Math.min(frameIndex, frames.length - 1) : 0
  const activeFrame = frames[safeIndex] ?? null

  const switchMode = (next: SatelliteMode) => {
    setPlaying(false)
    setMode(next)
    const nextFrames =
      next === 'geocolour' ? geocolourFrames : next === 'infrared' ? infraredFrames : radarFrames
    setFrameIndex(Math.max(0, nextFrames.length - 1))
  }

  useEffect(() => {
    setFrameIndex(Math.max(0, geocolourFrames.length - 1))
  }, [geocolourFrames.length])

  useEffect(() => {
    if (!playing || frames.length < 2) return
    const id = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length)
    }, 1150)
    return () => window.clearInterval(id)
  }, [playing, frames.length])

  /* Inizializzazione mappa Leaflet (una sola volta). */
  useEffect(() => {
    const el = containerRef.current
    if (!el || mapRef.current) return

    const map = L.map(el, {
      center: PENINSULA_VIEW.center,
      zoom: PENINSULA_VIEW.zoom,
      minZoom: 5,
      maxZoom: 11,
      scrollWheelZoom: false,
      attributionControl: true,
    })

    const refs = L.layerGroup().addTo(map)
    const markers = L.layerGroup().addTo(map)
    map.on('zoomend', () => setZoomLevel(map.getZoom()))

    mapRef.current = map
    refsLayerRef.current = refs
    markersLayerRef.current = markers

    return () => {
      map.remove()
      mapRef.current = null
      baseLayerRef.current = null
      overlayLayerRef.current = null
      refsLayerRef.current = null
      markersLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const target = scope === 'peninsula' ? PENINSULA_VIEW : ITALY_VIEW
    map.flyTo(target.center, target.zoom, { duration: 0.6 })
  }, [scope])

  /* Aggiorna i layer satellitari EUMETSAT o radar RainViewer + OSM. */
  useEffect(() => {
    const map = mapRef.current
    if (!map || !activeFrame) return

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current)
      baseLayerRef.current = null
    }
    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current)
      overlayLayerRef.current = null
    }

    if (mode === 'radar') {
      const osmBase = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        zIndex: 100,
        attribution: '© OpenStreetMap',
      }).addTo(map)
      /* RainViewer serve tile radar veri solo fino a zoom 7: oltre risponde
       * con l'immagine «Zoom Level Not Supported». maxNativeZoom fa scalare
       * le tile di zoom 7 quando l'utente ingrandisce la mappa fino a 11,
       * così il radar resta visibile senza overlay di errore. */
      const rainLayer = L.tileLayer(activeFrame.value, {
        opacity: 0.72,
        zIndex: 250,
        maxZoom: 11,
        maxNativeZoom: 7,
        attribution: 'Radar © RainViewer',
      }).addTo(map)
      baseLayerRef.current = osmBase
      overlayLayerRef.current = rainLayer
    } else {
      const wmsLayer = L.tileLayer.wms(EUMETSAT_WMS_URL, {
        layers: mode === 'geocolour' ? 'mtg_fd:rgb_geocolour' : 'msg_fes:ir108',
        format: 'image/jpeg',
        transparent: false,
        version: '1.1.1',
        zIndex: 100,
        attribution: 'Satellite © EUMETSAT',
        ...({ time: activeFrame.value } as Record<string, string>),
      }).addTo(map)

      const coastLayer = L.tileLayer.wms(EUMETSAT_WMS_URL, {
        layers: `${EUMETSAT_COASTLINE_LAYER},osmgray:all_boundaries_light`,
        format: 'image/png',
        transparent: true,
        version: '1.1.1',
        opacity: 0.85,
        zIndex: 250,
      }).addTo(map)

      baseLayerRef.current = wmsLayer
      overlayLayerRef.current = coastLayer
    }
  }, [mode, activeFrame])

  /* Etichette città pulite solo sulle viste satellitari (OSM le ha già). */
  useEffect(() => {
    const group = refsLayerRef.current
    if (!group) return
    group.clearLayers()
    if (mode === 'radar') return

    for (const city of CITY_REFS) {
      if (zoomLevel > city.maxZoom) continue
      const icon = L.divIcon({
        className: 'yammit-city-ref',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;pointer-events:none;color:#fffaf0;font-family:system-ui,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.03em;text-shadow:0 1px 3px rgba(0,0,0,0.95),0 0 6px rgba(0,0,0,0.85);white-space:nowrap;"><span style="width:5px;height:5px;border-radius:999px;background:#f2c230;border:1px solid #1b2340;display:inline-block;"></span><span>${city.name}</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [4, 6],
      })
      L.marker([city.lat, city.lon], { icon, interactive: false }).addTo(group)
    }
  }, [mode, zoomLevel])

  /* Pin live con temperatura reale, adattati allo zoom per evitare sovrapposizioni. */
  useEffect(() => {
    const group = markersLayerRef.current
    if (!group) return
    group.clearLayers()

    const visibleSpots = spots.filter((s) => {
      if (zoomLevel >= 10) return DETAIL_PINS.has(s.place)
      if (zoomLevel >= 8) return REGIONAL_PINS.has(s.place)
      return s.place === 'Sorrento'
    })

    if (visibleSpots.length === 0) {
      L.circleMarker([40.6263, 14.3757], {
        radius: 7,
        color: '#1b2340',
        weight: 2,
        fillColor: '#d93a2b',
        fillOpacity: 0.95,
      })
        .bindTooltip('Penisola Sorrentina', { direction: 'top' })
        .addTo(group)
      return
    }

    for (const spot of visibleSpots) {
      const coords = COORD_BY_PLACE.get(spot.place)
      if (!coords) continue
      const isSelected = selectedPlace === spot.place
      const raining = spot.rain > 0
      const bg = isSelected ? '#f2c230' : raining ? '#d93a2b' : '#1b2340'
      const fg = isSelected ? '#1b2340' : '#fffaf0'
      const label = spot.place === 'Castellammare di Stabia' ? 'Castellammare' : spot.place
      /* A zoom regionale distanzia Sorrento verso ovest e Amalfi verso est. */
      const anchorX =
        zoomLevel < 10 && spot.place === 'Sorrento'
          ? 74
          : zoomLevel < 10 && spot.place === 'Amalfi'
            ? -8
            : 36
      const icon = L.divIcon({
        className: 'yammit-weather-pin',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border:2px solid #1b2340;background:${bg};color:${fg};font-family:system-ui,sans-serif;font-size:11px;font-weight:900;line-height:1.1;white-space:nowrap;box-shadow:2px 2px 0 rgba(27,35,64,0.75);cursor:pointer;"><span>${spot.temp}°</span><span style="font-weight:700;opacity:0.95;">${label}</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [anchorX, 12],
      })
      const marker = L.marker([coords.lat, coords.lon], { icon })
      marker.on('click', () => onSelectPlace(spot.place))
      marker.addTo(group)
    }
  }, [spots, selectedPlace, onSelectPlace, zoomLevel])

  return (
    <section
      aria-label="Immagini satellitari meteo e radar pioggia"
      className="border-2 border-ink bg-paper-hi shadow-[4px_4px_0_#1b2340]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-ink px-3 py-2.5 text-paper-hi sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Tipo di mappa meteo">
          <ModeTab
            active={mode === 'geocolour'}
            onClick={() => switchMode('geocolour')}
            icon={<Satellite size={14} aria-hidden />}
            label="Satellite HD"
          />
          <ModeTab
            active={mode === 'infrared'}
            onClick={() => switchMode('infrared')}
            icon={<Thermometer size={14} aria-hidden />}
            label="Infrarosso nuvole"
          />
          <ModeTab
            active={mode === 'radar'}
            onClick={() => switchMode('radar')}
            icon={<CloudRain size={14} aria-hidden />}
            label="Radar pioggia"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope('peninsula')}
            aria-pressed={scope === 'peninsula'}
            className={`tap inline-flex items-center gap-1 border px-2.5 py-1 text-[0.75rem] font-extrabold transition ${
              scope === 'peninsula'
                ? 'border-limone bg-limone text-ink'
                : 'border-paper-hi/35 bg-paper-hi/10 text-paper-hi hover:bg-paper-hi/20'
            }`}
          >
            <MapPin size={12} aria-hidden />
            Penisola &amp; Campania
          </button>
          <button
            type="button"
            onClick={() => setScope('italy')}
            aria-pressed={scope === 'italy'}
            className={`tap inline-flex items-center gap-1 border px-2.5 py-1 text-[0.75rem] font-extrabold transition ${
              scope === 'italy'
                ? 'border-limone bg-limone text-ink'
                : 'border-paper-hi/35 bg-paper-hi/10 text-paper-hi hover:bg-paper-hi/20'
            }`}
          >
            <Globe2 size={12} aria-hidden />
            Italia
          </button>
        </div>
      </div>

      <div className="relative h-[320px] w-full bg-[#0f172a] sm:h-[400px] lg:h-[440px]">
        <div ref={containerRef} className="h-full w-full" />

        {activeFrame && (
          <div className="pointer-events-none absolute top-3 right-3 z-[650] border-2 border-ink bg-paper-hi/95 px-2.5 py-1 text-[0.74rem] font-black text-ink shadow-[2px_2px_0_#1b2340]">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-vermiglio" aria-hidden />
            {mode === 'radar' ? 'Radar' : 'Satellite'} · {activeFrame.fullLabel}
          </div>
        )}

        {mode === 'radar' && radarLoading && (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-ink/45 text-sm font-bold text-paper-hi">
            Caricamento radar pioggia…
          </div>
        )}

        {mode === 'radar' && !radarLoading && radarFrames.length === 0 && (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-ink/60 px-4 text-center text-sm font-bold text-paper-hi">
            Radar precipitazioni momentaneamente non disponibile: usa la vista Satellite HD o Infrarosso.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t-2 border-ink bg-paper px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          disabled={frames.length < 2}
          className="tap inline-flex min-h-9 shrink-0 items-center gap-1.5 border-2 border-ink bg-vermiglio px-3 py-1 text-[0.78rem] font-black text-white shadow-[2px_2px_0_#1b2340] transition hover:bg-ink hover:text-limone disabled:opacity-40"
        >
          {playing ? <Pause size={13} aria-hidden /> : <Play size={13} aria-hidden />}
          <span>{playing ? 'Pausa' : 'Anima nuvole'}</span>
        </button>

        {frames.length > 1 && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={safeIndex}
              onChange={(e) => {
                setPlaying(false)
                setFrameIndex(Number(e.target.value))
              }}
              aria-label="Seleziona l'orario dello scatto satellitare"
              className="h-2 min-w-[8rem] flex-1 accent-vermiglio"
            />
            <div className="hidden items-center gap-1 md:flex">
              {frames.map((frame, i) => (
                <button
                  key={`${mode}-${frame.label}-${i}`}
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setFrameIndex(i)
                  }}
                  className={`border px-1.5 py-0.5 text-[0.7rem] font-bold tabular-nums transition ${
                    i === safeIndex
                      ? 'border-ink bg-ink text-limone'
                      : 'border-ink/25 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  {frame.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="w-full text-[0.76rem] leading-snug text-ink-soft">
          {mode === 'geocolour'
            ? 'EUMETSAT Meteosat MTG (GeoColour): colori naturali di giorno, luci notturne e nuvole infrarossi di notte. Ingrandisci con + per vedere tutte le temperature della penisola.'
            : mode === 'infrared'
              ? 'EUMETSAT Infrarosso 10.8 µm: le zone più bianche indicano nubi alte e fredde (sistemi perturbati attivi giorno e notte).'
              : 'Radar precipitazioni RainViewer (ultime 2 ore): azzurro pioggia debole, verde/giallo moderata, rosso temporali intensi.'}
        </p>
      </div>
    </section>
  )
}

function ModeTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`tap inline-flex items-center gap-1.5 border px-2.5 py-1 text-[0.78rem] font-black transition ${
        active
          ? 'border-limone bg-vermiglio text-white shadow-[2px_2px_0_#f2c230]'
          : 'border-paper-hi/30 bg-paper-hi/10 text-paper-hi hover:bg-paper-hi/20'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
