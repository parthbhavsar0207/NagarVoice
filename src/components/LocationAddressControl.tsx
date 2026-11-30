import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { DynamicMapPreview } from './DynamicMapPreview.tsx'

export type StructuredAddress = {
  street: string
  area: string
  city: string
  state: string
  pincode: string
  coordinates: string
}

export function formatFullAddress(addr: StructuredAddress): string {
  const parts = [addr.street, addr.area, addr.city, addr.state, addr.pincode]
    .map((p) => p.trim())
    .filter(Boolean)
  return parts.join(', ')
}

type SearchResult = {
  display_name: string
  lat: string
  lon: string
  address?: {
    road?: string
    suburb?: string
    neighbourhood?: string
    city?: string
    town?: string
    village?: string
    state?: string
    postcode?: string
  }
}

function getBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options)
  })
}

export function LocationAddressControl({
  address,
  onAddressChange,
  onNotify,
  forceOpenManualSignal = 0,
  onVoiceLocationClick,
  isListeningLocation = false,
}: {
  address: StructuredAddress
  onAddressChange: (next: StructuredAddress) => void
  onNotify: (msg: string) => void
  forceOpenManualSignal?: number
  onVoiceLocationClick?: () => void
  isListeningLocation?: boolean
}) {
  const [gpsState, setGpsState] = useState<'idle' | 'locating' | 'locked'>('idle')
  const [gpsHint, setGpsHint] = useState<string>('')
  const [manualOpen, setManualOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])

  const [street, setStreet] = useState(address.street)
  const [area, setArea] = useState(address.area)
  const [city, setCity] = useState(address.city)
  const [stateName, setStateName] = useState(address.state)
  const [pincode, setPincode] = useState(address.pincode)

  const gpsRequestRef = useRef(0)
  const lockTimerRef = useRef<number | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current)
    }
  }, [])

  useEffect(() => {
    setStreet(address.street)
    setArea(address.area)
    setCity(address.city)
    setStateName(address.state)
    setPincode(address.pincode)
  }, [address])

  useEffect(() => {
    if (forceOpenManualSignal > 0) {
      setManualOpen(true)
      setSearchOpen(false)
    }
  }, [forceOpenManualSignal])

  function scheduleIdleReset() {
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current)
    lockTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setGpsState('idle')
    }, 3000)
  }

  async function applyCoordinates(
    lat: number,
    lng: number,
    sourceLabel: string,
    requestId: number,
  ) {
    const coordsStr = `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`
    let nextAddr: StructuredAddress = {
      street: address.street,
      area: address.area,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      coordinates: coordsStr,
    }

    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      )
      if (resp.ok) {
        const data = (await resp.json()) as {
          address?: {
            road?: string
            suburb?: string
            neighbourhood?: string
            city?: string
            town?: string
            state_district?: string
            state?: string
            postcode?: string
          }
        }
        const a = data.address
        if (a) {
          nextAddr = {
            street: a.road || a.neighbourhood || '',
            area: a.suburb || a.neighbourhood || a.state_district || '',
            city: a.city || a.town || a.state_district || '',
            state: a.state || '',
            pincode: a.postcode || '',
            coordinates: coordsStr,
          }
        }
      }
    } catch {
      // Keep coords if reverse geocode fails offline
    }

    if (!mountedRef.current || gpsRequestRef.current !== requestId) return
    onAddressChange(nextAddr)
    setGpsState('locked')
    setGpsHint(`${sourceLabel}: ${coordsStr}`)
    onNotify(`Location detected (${sourceLabel}). You can refine the address manually if needed.`)
    scheduleIdleReset()
  }

  async function handleDetectGps() {
    if (gpsState === 'locating') return
    const requestId = ++gpsRequestRef.current
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current)

    setGpsState('locating')
    setGpsHint('Requesting device location...')

    if ('geolocation' in navigator) {
      try {
        const pos = await getBrowserPosition({
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 60000,
        })
        await applyCoordinates(pos.coords.latitude, pos.coords.longitude, 'GPS Locked', requestId)
        return
      } catch {
        try {
          const fallbackPos = await getBrowserPosition({
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 300000,
          })
          await applyCoordinates(
            fallbackPos.coords.latitude,
            fallbackPos.coords.longitude,
            'Network Location',
            requestId,
          )
          return
        } catch {
          // Continue to IP fallback
        }
      }
    }

    try {
      const ipResp = await fetch('https://ipapi.co/json/')
      if (ipResp.ok) {
        const ipData = (await ipResp.json()) as {
          latitude?: number
          longitude?: number
          city?: string
          region?: string
          postal?: string
        }
        if (
          mountedRef.current &&
          gpsRequestRef.current === requestId &&
          typeof ipData.latitude === 'number' &&
          typeof ipData.longitude === 'number'
        ) {
          const nextAddr: StructuredAddress = {
            street: '',
            area: '',
            city: ipData.city || '',
            state: ipData.region || '',
            pincode: ipData.postal || '',
            coordinates: `${ipData.latitude.toFixed(4)}° N, ${ipData.longitude.toFixed(4)}° E`,
          }
          onAddressChange(nextAddr)
          setGpsState('locked')
          setGpsHint('Approximate city detected via network. Enter street/landmark below.')
          setManualOpen(true)
          onNotify(`Detected approximate city (${nextAddr.city || 'your region'}). Add street/landmark below.`)
          scheduleIdleReset()
          return
        }
      }
    } catch {
      // Ignore IP lookup failure
    }

    if (!mountedRef.current || gpsRequestRef.current !== requestId) return
    setGpsState('idle')
    setGpsHint('Browser location is blocked or unavailable. Enter your address manually below.')
    setManualOpen(true)
    onNotify('Enter your street, area, city, and pincode manually below.')
  }

  async function handleAddressSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    setSearching(true)
    setSearchResults([])
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=5&q=${encodeURIComponent(q)}`,
      )
      if (resp.ok) {
        const data = (await resp.json()) as SearchResult[]
        setSearchResults(data)
        if (data.length === 0) {
          onNotify('No matching Indian address found. Use Manual Address below.')
        }
      }
    } catch {
      onNotify('Address search unavailable offline. Enter your address manually.')
      setManualOpen(true)
    } finally {
      setSearching(false)
    }
  }

  function handleSelectSearchResult(res: SearchResult) {
    const lat = Number(res.lat)
    const lng = Number(res.lon)
    const a = res.address
    const nextAddr: StructuredAddress = {
      street: a?.road || res.display_name.split(',')[0] || '',
      area: a?.suburb || a?.neighbourhood || res.display_name.split(',')[1]?.trim() || '',
      city: a?.city || a?.town || a?.village || '',
      state: a?.state || '',
      pincode: a?.postcode || '',
      coordinates:
        Number.isFinite(lat) && Number.isFinite(lng)
          ? `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`
          : 'Address Pin',
    }
    onAddressChange(nextAddr)
    setSearchOpen(false)
    setSearchResults([])
    setGpsHint('')
    onNotify('Address selected and pinned.')
  }

  function handleSaveManual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!street.trim() && !area.trim() && !city.trim()) {
      onNotify('Please enter at least a road/landmark or city.')
      return
    }
    const cityChanged = city.trim().toLowerCase() !== address.city.trim().toLowerCase()
    const streetChanged = street.trim().toLowerCase() !== address.street.trim().toLowerCase()
    onAddressChange({
      street: street.trim(),
      area: area.trim(),
      city: city.trim(),
      state: stateName.trim(),
      pincode: pincode.trim(),
      coordinates: cityChanged || streetChanged ? 'Manual Address' : address.coordinates,
    })
    setManualOpen(false)
    setGpsHint('')
    onNotify('Manual address saved.')
  }

  const fullFormatted = formatFullAddress(address)

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-md flex flex-col gap-space-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-space-xs">
          <span className="material-symbols-outlined text-primary text-[20px]">my_location</span>
          <span className="font-label-lg text-label-lg text-on-surface">
            Location & Address
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
          {gpsState === 'locked' ? 'Location Updated' : 'Pin Ready'}
        </span>
      </div>

      <DynamicMapPreview
        coordinates={address.coordinates}
        query={fullFormatted}
        zoom={15}
        className="w-full h-40 rounded-xl shadow-inner"
      >
        <div className="absolute inset-0 bg-surface-container-high/25 flex flex-col items-center justify-center p-space-sm text-center">
          <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary flex items-center justify-center shadow-lg">
            <span className="material-symbols-outlined text-[22px]">location_on</span>
          </div>
          <div className="mt-2 bg-surface/95 px-3 py-1 rounded-full shadow text-on-surface font-label-sm text-label-sm max-w-[92%] truncate">
            {address.street || fullFormatted || 'Enter location'}
          </div>
        </div>
      </DynamicMapPreview>

      <div className="space-y-1">
        <div className="text-on-surface font-headline-sm text-[16px] leading-5">
          {address.street || 'No street specified'}
          {address.area ? `, ${address.area}` : ''}
        </div>
        <p className="text-on-surface-variant font-body-sm text-body-sm">
          {[address.city, address.state, address.pincode].filter(Boolean).join(', ')}
        </p>
        <div className="flex items-center justify-between text-outline font-label-sm text-[11px] pt-0.5">
          <span>{address.coordinates}</span>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(fullFormatted)}`}
            target="_blank"
            rel="noreferrer"
            className="text-primary font-semibold hover:underline"
          >
            Open Map ↗
          </a>
        </div>
      </div>

      {gpsHint && (
        <div className="px-3 py-2 rounded-lg bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm">
          {gpsHint}
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={gpsState === 'locating'}
          onClick={handleDetectGps}
          className="h-10 px-1.5 sm:px-2 rounded-lg bg-primary text-on-primary font-label-sm text-[11px] sm:text-label-sm font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-1 disabled:opacity-60 whitespace-nowrap"
        >
          <span
            className={`material-symbols-outlined text-[16px] ${
              gpsState === 'locating' ? 'animate-spin' : ''
            }`}
          >
            {gpsState === 'locked' ? 'done' : 'my_location'}
          </span>
          <span>{gpsState === 'locating' ? 'Locating...' : 'Detect GPS'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v)
            setManualOpen(false)
          }}
          className={`h-10 px-2 rounded-lg font-label-sm text-label-sm font-semibold transition-colors flex items-center justify-center gap-1 ${
            searchOpen
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-surface-container-low text-primary hover:bg-surface-container'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">search</span>
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setManualOpen((v) => !v)
            setSearchOpen(false)
          }}
          className={`h-10 px-2 rounded-lg font-label-sm text-label-sm font-semibold transition-colors flex items-center justify-center gap-1 ${
            manualOpen
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">edit_location_alt</span>
          <span>Manual</span>
        </button>
      </div>

      {searchOpen && (
        <div className="p-3 rounded-xl bg-surface-container-low space-y-2">
          <form onSubmit={handleAddressSearch} className="flex gap-2">
            <input
              type="text"
              aria-label="Search address"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search road, area, city or pincode..."
              className="flex-1 px-3 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={searching}
              className="px-3 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold"
            >
              {searching ? '...' : 'Find'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="divide-y divide-surface-container bg-surface-container-lowest rounded-lg overflow-hidden ring-1 ring-outline-variant/40">
              {searchResults.map((res, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full px-3 py-2 text-left font-label-sm text-label-sm text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  {res.display_name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {manualOpen && (
        <form onSubmit={handleSaveManual} className="p-3 rounded-xl bg-surface-container-low space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-label-sm text-label-sm font-bold text-primary">
              Enter Address Manually
            </span>
            {onVoiceLocationClick && (
              <button
                type="button"
                onClick={onVoiceLocationClick}
                className={`px-2.5 py-1 rounded-lg font-label-sm text-label-sm font-semibold flex items-center gap-1 ${
                  isListeningLocation
                    ? 'bg-error text-on-error'
                    : 'bg-surface-container-lowest text-primary ring-1 ring-outline-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  {isListeningLocation ? 'stop' : 'mic'}
                </span>
                {isListeningLocation ? 'Stop' : 'Speak Address'}
              </button>
            )}
          </div>

          <input
            type="text"
            aria-label="Street, road, or landmark"
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            placeholder="Street / Road / Landmark"
            required
            className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="text"
            aria-label="Area or locality"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Area / Locality / Ward"
            className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              aria-label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              required
              className="px-2.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="text"
              aria-label="State"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="State"
              className="px-2.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="text"
              aria-label="Pincode"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="Pincode"
              className="px-2.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-bold"
            >
              Save Address
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
