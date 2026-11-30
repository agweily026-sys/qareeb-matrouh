import React, { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Plus, X, Camera, Pill, Send, LogIn, FileImage, Bike } from 'lucide-react'
import { db } from '../lib/db'
import { storage } from '../lib/storage'
import { team } from '../lib/team'
import { Btn, Field, Img, Spinner, toast, shrinkImage } from './ui'
import { openCustomerLogin } from './CustomerLogin'
import {
  useMe, getGids, errText, USER_ROLES, requestLocation,
  fixedDeliveryFee, zoneFeeRange, deliveryLabel, egp,
  brandName,
} from '../shared'

// طلب دواء من الصيدلية: أكتر من دواء + صورة الروشتة + بيانات التوصيل.
// السعر مبيظهرش للعميل غير لما الصيدلية تكتبه بنفسها بعد ما تشوف الروشتة.
export default function PharmacyRequest({ stores = [], districts = [], zones = [], presetStore = null, onSent }) {
  const nav = useNavigate()
  const me = useMe()
  const fileRef = useRef(null)
  const [q, setQ] = useState('')
  const [drugs, setDrugs] = useState([])
  const [prescription, setPrescription] = useState('')
  const [uploading, setUploading] = useState(false)
  const [storeId, setStoreId] = useState(presetStore?.id || '')
  const [districtId, setDistrictId] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const store = presetStore || stores.find((s) => s.id === storeId) || null
  const zoneById = useMemo(() => Object.fromEntries(zones.map((z) => [z.id, z])), [zones])
  const options = useMemo(
    () => districts.filter((d) => d.is_active && zoneById[d.zone_id]?.is_active && (!store?.governorate_id || zoneById[d.zone_id]?.governorate_id === store.governorate_id)),
    [districts, zoneById, store]
  )
  const district = options.find((d) => d.id === districtId)
  const zone = district ? zoneById[district.zone_id] : null

  const addDrug = () => {
    const name = q.trim()
    if (!name) return
    if (drugs.some((d) => d === name)) { setQ(''); return }
    setDrugs((d) => [...d, name])
    setQ('')
  }
  const removeDrug = (i) => setDrugs((d) => d.filter((_, idx) => idx !== i))

  const pickFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setUploading(true); setErr('')
    try {
      const small = await shrinkImage(f, 1400, 0.8)
      const { url } = await storage.upload(small, small.name || 'prescription.jpg', { private: true })
      setPrescription(url)
    } catch (e2) {
      setErr(e2?.say || 'مقدرناش نرفع صورة الروشتة، حاول تاني')
    } finally { setUploading(false) }
  }

  const signIn = () => openCustomerLogin()

  const send = async () => {
    setErr('')
    if (!me.user) return signIn()
    if (!store) return setErr('اختار الصيدلية الأول')
    if (!store.owner_id) return setErr('الصيدلية دي لسه مش مسجلة عندنا، اختار صيدلية تانية')
    if (!drugs.length && !prescription) return setErr('اكتب اسم دوا واحد على الأقل أو ارفع صورة الروشتة')
    if (!district) return setErr('اختار الحي بتاعك')
    if (!address.trim()) return setErr('اكتب عنوانك بالتفصيل عشان نوصلك')
    setBusy(true)
    try {
      const pos = await requestLocation().catch(() => ({ ok: false }))
      const gids = await getGids()
      const owner = store.owner_id
      await db.insertShared('rx_orders', {
        order_no: String(Date.now()).slice(-6),
        status: 'new',
        price: null,
        customer_id: me.user.id,
        customer_name: me.member?.displayName || '',
        customer_phone: me.member?.handle || '',
        merchant_id: owner,
        store_id: store.id,
        store_name: store.name,
        store_phone: store.phone || '',
        store_address: store.address || '',
        store_lat: store.lat ?? null,
        store_lng: store.lng ?? null,
        items: drugs,
        prescription: prescription || '',
        governorate_id: store.governorate_id || '',
        zone_id: zone?.id || '',
        zone_name: zone?.name || '',
        district_id: district.id,
        district_name: district.name || '',
        address: address.trim(),
        notes: notes.trim(),
        lat: pos.ok ? pos.lat : null,
        lng: pos.ok ? pos.lng : null,
      }, undefined, { groupId: gids.users, visibleTo: 'user:' + owner })
      setDrugs([]); setPrescription(''); setAddress(''); setNotes(''); setDistrictId('')
      toast('تم إرسال طلبك للصيدلية ✓')
      if (onSent) onSent()
      else nav('/orders')
    } catch (e) {
      setErr(errText(e, 'مقدرناش نبعت الطلب، حاول تاني'))
    } finally { setBusy(false) }
  }

  return (
    <div className="card p-4 md:p-5">
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0"><Pill className="w-6 h-6 text-primary" /></span>
        <div className="min-w-0">
          <p className="font-display font-extrabold text-[20px] text-primary">اطلب من الصيدلية</p>
          <p className="text-stone-500 text-[16px] leading-relaxed">اكتب أسماء الأدوية أو ارفع صورة الروشتة، والصيدلية هي اللي بتحدد السعر بعد ما تشوفها.</p>
        </div>
      </div>

      {/* مربع البحث */}
      <div className="mt-4">
        <span className="block font-bold text-[16px] mb-1.5 text-stone-800">ابحث عن اسم الدواء</span>
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDrug() } }}
              placeholder="مثال: بنادول، أوجمنتين…"
              className="field !pr-11"
            />
          </div>
          <Btn variant="soft" className="shrink-0" onClick={addDrug}><Plus className="w-5 h-5" />أضف</Btn>
        </div>
        {drugs.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2.5">
            {drugs.map((d, i) => (
              <span key={d + i} className="inline-flex items-center gap-1.5 min-h-[40px] pl-2 pr-3 rounded-full bg-primary/8 bg-secondary text-primary font-bold text-[16px]">
                <button onClick={() => removeDrug(i)} className="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0" aria-label={`حذف ${d}`}>
                  <X className="w-4 h-4" />
                </button>
                <span className="break-words">{d}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* صورة الروشتة */}
      <div className="mt-4">
        <span className="block font-bold text-[16px] mb-1.5 text-stone-800">صور الروشتة (اختياري)</span>
        {prescription ? (
          <div className="flex items-center gap-3">
            <a href={prescription} target="_blank" rel="noreferrer" className="shrink-0">
              <Img src={prescription} label="روشتة" className="w-24 h-24 rounded-2xl" />
            </a>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="font-bold text-primary text-[16px]">الروشتة اترفعت ✓</p>
              <div className="flex flex-wrap gap-2">
                <Btn variant="soft" className="!min-h-[44px]" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <Camera className="w-4 h-4" />تغيير الصورة
                </Btn>
                <Btn variant="danger" className="!min-h-[44px]" onClick={() => setPrescription('')}>حذف</Btn>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="w-full min-h-[92px] rounded-2xl border-2 border-dashed border-primary/25 flex flex-col items-center justify-center gap-1.5 text-primary font-bold hover:bg-secondary transition"
          >
            {uploading ? <Spinner className="w-6 h-6" /> : <FileImage className="w-7 h-7" />}
            <span>{uploading ? 'جاري رفع الصورة…' : 'صور الروشتة'}</span>
            <span className="text-stone-500 font-normal text-[15px]">يفتح الكاميرا أو المعرض</span>
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickFile} />
      </div>

      {/* الصيدلية */}
      {!presetStore && (
        <div className="mt-4">
          <Field label="الصيدلية">
            <select className="field" value={storeId} onChange={(e) => { setStoreId(e.target.value); setDistrictId('') }}>
              <option value="">اختار الصيدلية…</option>
              {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </div>
      )}

      {/* التوصيل */}
      <div className="mt-4 space-y-3">
        <Field label="الحي">
          <select className="field" value={districtId} onChange={(e) => setDistrictId(e.target.value)} disabled={!store}>
            <option value="">{store ? 'اختار الحي…' : 'اختار الصيدلية الأول'}</option>
            {options.map((d) => <option key={d.id} value={d.id}>{d.name}{zoneById[d.zone_id]?.name ? ` — ${zoneById[d.zone_id].name}` : ''}</option>)}
          </select>
        </Field>
        <Field label="العنوان بالتفصيل" hint="الشارع، رقم العمارة، الدور، علامة مميزة">
          <textarea className="field min-h-[80px]" value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="ملاحظات للصيدلية (اختياري)" hint="مثال: الجرعة، يفضل بديل، معايا حساسية من…">
          <textarea className="field min-h-[70px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {store && (
          <p className="inline-flex items-center gap-1.5 text-primary font-semibold">
            <Bike className="w-4 h-4" />رسوم التوصيل: {deliveryLabel(store, zones)}
          </p>
        )}
        <p className="rounded-2xl bg-secondary text-primary p-3.5 text-[16px] leading-relaxed font-semibold">
          سعر الأدوية مش هيظهر غير لما الصيدلية تشوف الروشتة وتكتبه، وبعدها انت اللي بتوافق أو ترفض.
        </p>
      </div>

      {err && <p className="text-red-600 font-bold mt-3">{err}</p>}

      {me.loading ? (
        <div className="mt-4 flex justify-center"><Spinner className="w-6 h-6" /></div>
      ) : !me.user ? (
        <div className="mt-4">
          <p className="text-stone-500 text-[16px] mb-2">سجّل دخولك عشان تبعت الطلب وتتابع السعر.</p>
          <Btn className="w-full" onClick={signIn}><LogIn className="w-5 h-5" />تسجيل الدخول / حساب جديد</Btn>
        </div>
      ) : (
        <Btn className="w-full mt-4" busy={busy} onClick={send}><Send className="w-5 h-5" />إرسال الطلب للصيدلية</Btn>
      )}
    </div>
  )
}
