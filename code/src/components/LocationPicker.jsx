import React, { useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import MapView from './MapView'
import { MATROUH_CENTER, requestLocation } from '../shared'

// Tap the map to place the pin, or use the device's current location.
export default function LocationPicker({ value, onChange }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const has = value && value.lat != null && value.lng != null
  const center = has ? [value.lat, value.lng] : MATROUH_CENTER

  const useMine = async () => {
    setBusy(true); setMsg('')
    const r = await requestLocation()
    setBusy(false)
    if (r.ok) onChange({ lat: r.lat, lng: r.lng })
    else setMsg(r.code === 'denied' ? 'الموقع مقفول على الموبايل. شغّله من الإعدادات أو اضغط على الخريطة.' : 'مقدرناش نحدد موقعك، اضغط على مكانك في الخريطة.')
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-bold text-[16px] text-stone-800 flex items-center gap-1.5"><MapPin className="w-5 h-5 text-primary" /> الموقع على الخريطة</span>
        <button type="button" onClick={useMine} disabled={busy} className="min-h-[44px] px-3 rounded-xl bg-secondary text-primary font-bold text-[15px] flex items-center gap-1.5">
          <LocateFixed className="w-4 h-4" /> {busy ? 'جاري التحديد…' : 'موقعي الحالي'}
        </button>
      </div>
      <div className="rounded-2xl overflow-hidden border border-black/5">
        <MapView
          center={center}
          zoom={has ? 16 : 13}
          markers={has ? [{ lat: value.lat, lng: value.lng }] : []}
          onMapClick={({ lat, lng }) => onChange({ lat, lng })}
          style={{ height: '260px', borderRadius: 0 }}
        />
      </div>
      <p className={`text-sm mt-1.5 ${has ? 'text-primary font-semibold' : 'text-stone-500'}`}>
        {has ? 'تم تحديد الموقع ✓ (اضغط في مكان تاني لتغييره)' : 'اضغط على مكانك بالظبط في الخريطة'}
      </p>
      {msg && <p className="text-sm text-red-600 mt-1">{msg}</p>}
    </div>
  )
}
