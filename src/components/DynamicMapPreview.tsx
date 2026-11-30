import { useEffect, useMemo, useState } from 'react'

export type LatLng = { lat: number; lng: number }

const CITY_FALLBACK_COORDS: Array<{ keywords: string[]; coords: LatLng }> = [
  { keywords: ['phagwara', 'kapurthala', 'chiheru', 'लवळी', 'फगवाड़ा', 'कपूरथला'], coords: { lat: 31.224, lng: 75.7708 } },
  { keywords: ['pune', 'deccan', 'fc road', 'पुणे'], coords: { lat: 18.5204, lng: 73.8567 } },
  { keywords: ['mumbai', 'bandra', 'andheri', 'मुंबई'], coords: { lat: 19.076, lng: 72.8777 } },
  { keywords: ['delhi', 'new delhi', 'connaught', 'दिल्ली'], coords: { lat: 28.6139, lng: 77.209 } },
  { keywords: ['hyderabad', 'secunderabad', 'हैदराबाद'], coords: { lat: 17.385, lng: 78.4867 } },
  { keywords: ['chennai', 'tambaram', 'சென்னை'], coords: { lat: 13.0827, lng: 80.2707 } },
  { keywords: ['kolkata', 'howrah', 'কলকাতা'], coords: { lat: 22.5726, lng: 88.3639 } },
  { keywords: ['ahmedabad', 'અમદાવાદ'], coords: { lat: 23.0225, lng: 72.5714 } },
  { keywords: ['jaipur', 'जयपुर'], coords: { lat: 26.9124, lng: 75.7873 } },
  { keywords: ['lucknow', 'लखनऊ'], coords: { lat: 26.8467, lng: 80.9462 } },
  { keywords: ['chandigarh', 'चंडीगढ़'], coords: { lat: 30.7333, lng: 76.7794 } },
  { keywords: ['kochi', 'ernakulam', 'കൊച്ചി'], coords: { lat: 9.9312, lng: 76.2673 } },
  { keywords: ['patna', 'पटना'], coords: { lat: 25.5941, lng: 85.1376 } },
  { keywords: ['bhopal', 'भोपाल'], coords: { lat: 23.2599, lng: 77.4126 } },
  { keywords: ['indore', 'इंदौर'], coords: { lat: 22.7196, lng: 75.8577 } },
  { keywords: ['nagpur', 'नागपूर'], coords: { lat: 21.1458, lng: 79.0882 } },
  { keywords: ['surat', 'સુરત'], coords: { lat: 21.1702, lng: 72.8311 } },
  { keywords: ['guwahati', 'গুৱাহাটী'], coords: { lat: 26.1445, lng: 91.7362 } },
  { keywords: ['bhubaneswar', 'odisha', 'ଭୁବନେଶ୍ୱର'], coords: { lat: 20.2961, lng: 85.8245 } },
  { keywords: ['indiranagar', 'bengaluru', 'bangalore', 'karnataka', 'बेंगलुरु', 'ಬೆಂಗಳೂರು'], coords: { lat: 12.9784, lng: 77.6408 } },
  { keywords: ['punjab', 'पंजाब'], coords: { lat: 31.1471, lng: 75.3412 } },
  { keywords: ['maharashtra', 'महाराष्ट्र'], coords: { lat: 19.7515, lng: 75.7139 } },
  { keywords: ['tamil nadu', 'தமிழ்நாடு'], coords: { lat: 11.1271, lng: 78.6569 } },
  { keywords: ['telangana'], coords: { lat: 18.1124, lng: 79.0193 } },
  { keywords: ['andhra pradesh'], coords: { lat: 15.9129, lng: 79.74 } },
  { keywords: ['west bengal'], coords: { lat: 22.9868, lng: 87.855 } },
  { keywords: ['gujarat'], coords: { lat: 22.2587, lng: 71.1924 } },
  { keywords: ['rajasthan'], coords: { lat: 27.0238, lng: 74.2179 } },
  { keywords: ['uttar pradesh'], coords: { lat: 26.8467, lng: 80.9462 } },
  { keywords: ['kerala'], coords: { lat: 10.8505, lng: 76.2711 } },
  { keywords: ['haryana'], coords: { lat: 29.0588, lng: 76.0856 } },
  { keywords: ['madhya pradesh'], coords: { lat: 22.9734, lng: 78.6569 } },
  { keywords: ['bihar'], coords: { lat: 25.0961, lng: 85.3131 } },
  { keywords: ['assam'], coords: { lat: 26.2006, lng: 92.9376 } },
  { keywords: ['jharkhand'], coords: { lat: 23.6102, lng: 85.2799 } },
  { keywords: ['chhattisgarh'], coords: { lat: 21.2787, lng: 81.8661 } },
  { keywords: ['uttarakhand', 'dehradun'], coords: { lat: 30.3165, lng: 78.0322 } },
  { keywords: ['himachal pradesh', 'shimla'], coords: { lat: 31.1048, lng: 77.1734 } },
  { keywords: ['goa', 'panaji'], coords: { lat: 15.2993, lng: 74.124 } },
  { keywords: ['jammu', 'kashmir', 'srinagar'], coords: { lat: 34.0837, lng: 74.7973 } },
  { keywords: ['ladakh', 'leh'], coords: { lat: 34.1526, lng: 77.5771 } },
  { keywords: ['tripura', 'agartala'], coords: { lat: 23.8315, lng: 91.2868 } },
  { keywords: ['meghalaya', 'shillong'], coords: { lat: 25.5788, lng: 91.8933 } },
  { keywords: ['manipur', 'imphal'], coords: { lat: 24.817, lng: 93.9368 } },
  { keywords: ['nagaland', 'kohima'], coords: { lat: 25.6751, lng: 94.1086 } },
  { keywords: ['arunachal pradesh', 'itanagar'], coords: { lat: 27.0844, lng: 93.6053 } },
  { keywords: ['mizoram', 'aizawl'], coords: { lat: 23.7271, lng: 92.7176 } },
  { keywords: ['sikkim', 'gangtok'], coords: { lat: 27.3389, lng: 88.6065 } },
  { keywords: ['puducherry', 'pondicherry'], coords: { lat: 11.9416, lng: 79.8083 } },
]

export function parseCoordinates(text?: string): LatLng | null {
  if (!text) return null
  const match = text.match(/(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*,\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?/i)
  if (!match) return null
  let lat = Number(match[1])
  let lng = Number(match[3])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (match[2]?.toUpperCase() === 'S') lat = -Math.abs(lat)
  if (match[4]?.toUpperCase() === 'W') lng = -Math.abs(lng)
  if (lat < -85 || lat > 85 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

function matchFallbackCoords(query?: string): LatLng | null {
  if (!query) return null
  const lower = query.toLowerCase()
  for (const entry of CITY_FALLBACK_COORDS) {
    if (entry.keywords.some((k) => lower.includes(k))) {
      return entry.coords
    }
  }
  return null
}

function latLngToTilePoint(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom
  const xFloat = ((lng + 180) / 360) * n
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat))
  const latRad = (clampedLat * Math.PI) / 180
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  return { xFloat, yFloat, maxTile: n }
}

function buildTileUrl(provider: 'esri' | 'esri-topo', zoom: number, tx: number, ty: number): string {
  if (provider === 'esri-topo') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${zoom}/${ty}/${tx}`
  }
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${tx}`
}

export function DynamicMapPreview({
  coordinates,
  query,
  zoom = 15,
  wide = false,
  className = '',
  children,
}: {
  coordinates?: string
  query?: string
  zoom?: number
  wide?: boolean
  className?: string
  children?: React.ReactNode
}) {
  const parsedCoords = useMemo(() => parseCoordinates(coordinates), [coordinates])
  const [geocoded, setGeocoded] = useState<LatLng | null>(null)
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({})
  const [provider, setProvider] = useState<'esri' | 'esri-topo'>('esri')

  useEffect(() => {
    setFailedTiles({})
    setProvider('esri')
  }, [parsedCoords?.lat, parsedCoords?.lng, query])

  useEffect(() => {
    if (parsedCoords || !query?.trim()) {
      setGeocoded(null)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          },
        )
        if (!resp.ok) return
        const rows = (await resp.json()) as Array<{ lat?: string; lon?: string }>
        if (rows[0]?.lat && rows[0]?.lon) {
          const lat = Number(rows[0].lat)
          const lng = Number(rows[0].lon)
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setGeocoded({ lat, lng })
          }
        }
      } catch {
        // Ignore offline/aborted geocode requests
      }
    }, 150)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [parsedCoords, query])

  const activeCoords = parsedCoords ?? geocoded ?? matchFallbackCoords(query)

  const radiusX = wide ? 2 : 1
  const gridColsCount = radiusX * 2 + 1

  const tileData = useMemo(() => {
    if (!activeCoords) return null
    const { xFloat, yFloat, maxTile } = latLngToTilePoint(activeCoords.lat, activeCoords.lng, zoom)
    const centerX = Math.floor(xFloat)
    const centerY = Math.floor(yFloat)
    const offsetX = (xFloat - centerX) * 256
    const offsetY = (yFloat - centerY) * 256

    const tiles: Array<{ key: string; url: string; dx: number; dy: number }> = []
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -radiusX; dx <= radiusX; dx++) {
        const tx = (((centerX + dx) % maxTile) + maxTile) % maxTile
        const ty = centerY + dy
        if (ty >= 0 && ty < maxTile) {
          const url = buildTileUrl(provider, zoom, tx, ty)
          tiles.push({ key: `${provider}/${zoom}/${tx}/${ty}`, url, dx, dy })
        }
      }
    }
    return { offsetX, offsetY, tiles }
  }, [activeCoords, provider, zoom, radiusX])

  return (
    <div
      className={`relative overflow-hidden bg-surface-container-high ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(0,92,85,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,92,85,0.07) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {tileData && (
        <div
          aria-hidden="true"
          className="absolute pointer-events-none select-none"
          style={{
            width: `${gridColsCount * 256}px`,
            height: '768px',
            left: '50%',
            top: '50%',
            transform: `translate(calc(-${radiusX * 256}px - ${tileData.offsetX}px), calc(-256px - ${tileData.offsetY}px))`,
          }}
        >
          {tileData.tiles.map((t) =>
            failedTiles[t.key] ? null : (
              <img
                key={t.key}
                src={t.url}
                alt=""
                loading="lazy"
                onError={() => {
                  if (provider === 'esri') {
                    setProvider('esri-topo')
                  } else {
                    setFailedTiles((prev) => ({ ...prev, [t.key]: true }))
                  }
                }}
                className="absolute w-[256px] h-[256px] max-w-none opacity-95"
                style={{
                  left: `${(t.dx + radiusX) * 256}px`,
                  top: `${(t.dy + 1) * 256}px`,
                }}
              />
            ),
          )}
        </div>
      )}
      {children}
    </div>
  )
}
