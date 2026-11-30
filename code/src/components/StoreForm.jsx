import React, { useState } from 'react'
import { useLiveShared } from '../lib/useLive'
import { Btn, Field, Toggle, ImageUpload } from './ui'
import LocationPicker from './LocationPicker'
import { subEndDate, isStoreActive, subDaysLeft, dateOnly } from '../shared'

// Store details form — used by the merchant (own store) and the admin.
// admin mode adds: owner picker (merchants list) + suspend switch.
export default function StoreForm({ initial = {}, onSave, saving, admin = false, merchants = [], submitText = 'حفظ' }) {
  const { data: cats } = useLiveShared('categories', { order: 'sort' })
  const { data: govs } = useLiveShared('governorates', { order: 'sort' })
  const activeGovs = govs.filter((g) => g.is_active)
  const [f, setF] = useState({
    name: initial.name || '',
    category_id: initial.category_id || '',
    phone: initial.phone || '',
    description: initial.description || '',
    governorate_id: initial.governorate_id || '',
    address: initial.address || '',
    lat: initial.lat ?? null,
    lng: initial.lng ?? null,
    logo: initial.logo || '',
    is_open: initial.is_open ?? true,
    closed_note: initial.closed_note || '',
    owner_id: initial.owner_id || '',
    suspended: initial.suspended ?? false,
    is_demo: initial.is_demo ?? false,
    delivery_type: initial.delivery_type || 'zone',
    delivery_fee: initial.delivery_fee ?? '',
    fee_base: initial.fee_base ?? '',
    fee_per_km: initial.fee_per_km ?? '',
    is_private: initial.is_private ?? false,
    sub_price: initial.sub_price ?? '',
    sub_start: (initial.sub_start || '').slice(0, 10),
    sub_end: (initial.sub_end || '').slice(0, 10),
    trial_days: initial.trial_days ?? '',
  })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))
  const gov = f.governorate_id || activeGovs[0]?.id || ''

  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('اكتب اسم المتجر')
    if (!f.category_id) return setErr('اختار نوع المتجر')
    if (!admin && !f.phone.trim()) return setErr('اكتب رقم تليفون المتجر')
    if (!gov) return setErr('اختار المحافظة')
    const fee = Number(f.delivery_fee)
    if (f.delivery_type === 'fixed' && (f.delivery_fee === '' || !Number.isFinite(fee) || fee < 0)) return setErr('اكتب رسوم التوصيل بالجنيه')
    const base = f.fee_base === '' ? 0 : Number(f.fee_base)
    const perKm = f.fee_per_km === '' ? 0 : Number(f.fee_per_km)
    if (f.delivery_type === 'distance' && (!Number.isFinite(base) || base < 0 || !Number.isFinite(perKm) || perKm < 0)) return setErr('اكتب مبلغ البداية وسعر الكيلو صح')
    setErr('')
    const data = {
      name: f.name.trim(), category_id: f.category_id, phone: f.phone.trim(), description: f.description.trim(),
      governorate_id: gov, address: f.address.trim(), lat: f.lat, lng: f.lng, logo: f.logo,
      is_open: !!f.is_open, closed_note: f.closed_note.trim(),
      delivery_type: f.delivery_type,
      delivery_fee: f.delivery_type === 'fixed' ? fee : 0,
      fee_base: f.delivery_type === 'distance' ? base : 0,
      fee_per_km: f.delivery_type === 'distance' ? perKm : 0,
    }
    if (admin) {
      data.owner_id = f.owner_id; data.suspended = !!f.suspended; data.is_demo = !!f.is_demo
      data.is_private = !!f.is_private
      data.sub_price = f.sub_price === '' ? 0 : Number(f.sub_price)
      data.sub_start = f.sub_start || ''
      data.sub_end = f.sub_end || ''
      data.trial_days = f.trial_days === '' ? 0 : Number(f.trial_days)
    }
    onSave(data)
  }

  const missingMap = f.lat == null || !f.address.trim()


  return (
    <form onSubmit={submit} className="space-y-5">
      {admin && (
        <Field label="صاحب المتجر" hint="لو سيبتها فاضية، المتجر هيتدار من الإدارة بس">
          <select className="field" value={f.owner_id} onChange={set('owner_id')}>
            <option value="">بدون صاحب متجر</option>
            {merchants.map((m) => <option key={m.userId} value={m.userId}>{m.displayName || m.handle} — {m.handle}</option>)}
          </select>
        </Field>
      )}
      <Field label="اسم المتجر"><input className="field" value={f.name} onChange={set('name')} /></Field>
      <Field label="نوع المتجر">
        <select className="field" value={f.category_id} onChange={set('category_id')}>
          <option value="">اختار…</option>
          {cats.filter((c) => c.is_active || c.id === f.category_id).map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
      </Field>
      <Field label="رقم التليفون" hint={admin ? 'لو سيبتها فاضية، مش هيبقى فيه زرار اتصال بالمتجر' : undefined}>
        <input className="field" dir="ltr" inputMode="tel" value={f.phone} onChange={set('phone')} />
      </Field>
      <Field label="وصف المتجر"><textarea className="field min-h-[90px]" value={f.description} onChange={set('description')} /></Field>
      <ImageUpload label="لوجو المتجر" value={f.logo} onChange={set('logo')} />
      <Field label="المحافظة">
        <select className="field" value={gov} onChange={set('governorate_id')}>
          {govs.map((g) => <option key={g.id} value={g.id} disabled={!g.is_active}>{g.name_ar}{!g.is_active ? ' (قريبًا)' : ''}</option>)}
        </select>
      </Field>
      <Field label="العنوان بالتفصيل" hint="الشارع، أقرب علامة مميزة، الدور…">
        <textarea className="field min-h-[80px]" value={f.address} onChange={set('address')} />
      </Field>
      <LocationPicker value={{ lat: f.lat, lng: f.lng }} onChange={({ lat, lng }) => setF((p) => ({ ...p, lat, lng }))} />
      {missingMap && (
        <div className="rounded-2xl bg-amber-50 text-amber-900 p-4 text-[15px] leading-relaxed">
          المتجر مش هيظهر للعملاء غير لما تحدد مكانه على الخريطة وتكتب العنوان بالتفصيل.
        </div>
      )}
      <div className="card p-4 space-y-3">
        <p className="font-bold text-[17px] text-primary">رسوم التوصيل</p>
        {[
          ['distance', 'حسب المسافة', 'مبلغ بداية + سعر الكيلو، بيتحسب من موقع العميل'],
          ['fixed', 'رسوم ثابتة', 'انت بتحدد المبلغ لكل طلب'],
          ['zone', 'حسب منطقة العنوان', 'الرسوم اللي الإدارة محدداها لكل منطقة'],
          ['free', 'توصيل مجاني', 'العميل مش بيدفع توصيل'],
        ].map(([v, t, d]) => (
          <label key={v} className={`flex items-start gap-3 rounded-2xl p-3 cursor-pointer border ${f.delivery_type === v ? 'border-primary bg-primary/5' : 'border-black/5 bg-white'}`}>
            <input type="radio" name="delivery_type" className="mt-1.5 w-5 h-5 accent-[rgb(var(--color-primary))]" checked={f.delivery_type === v} onChange={() => setF((p) => ({ ...p, delivery_type: v }))} />
            <span><span className="block font-bold">{t}</span><span className="block text-stone-500 text-[15px]">{d}</span></span>
          </label>
        ))}
        {f.delivery_type === 'fixed' && (
          <Field label="رسوم التوصيل (ج.م)">
            <input className="field" dir="ltr" inputMode="decimal" type="number" min="0" value={f.delivery_fee} onChange={set('delivery_fee')} />
          </Field>
        )}
        {f.delivery_type === 'distance' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="مبلغ البداية (ج.م)">
                <input className="field" dir="ltr" inputMode="decimal" type="number" min="0" value={f.fee_base} onChange={set('fee_base')} placeholder="10" />
              </Field>
              <Field label="سعر الكيلو (ج.م)">
                <input className="field" dir="ltr" inputMode="decimal" type="number" min="0" value={f.fee_per_km} onChange={set('fee_per_km')} placeholder="5" />
              </Field>
            </div>
            <p className="text-stone-500 text-[15px] leading-relaxed">
              مثال: بداية {Number(f.fee_base) || 0} ج.م + {Number(f.fee_per_km) || 0} ج.م لكل كيلو. المسافة بتتحسب من مكان المتجر لمكان العميل، ولو موقع العميل مش معروف بيتحسب مبلغ البداية بس.
            </p>
          </div>
        )}
      </div>
      <div className="card p-4 space-y-2">
        <Toggle label="المتجر مفتوح دلوقتي" checked={f.is_open} onChange={set('is_open')} />
        {!f.is_open && (
          <Field label="رسالة وقت القفل" hint='مثال: يفتح الساعة 10 ص'>
            <input className="field" value={f.closed_note} onChange={set('closed_note')} />
          </Field>
        )}
        {admin && <Toggle label="إيقاف المتجر (مش هيظهر للعملاء)" checked={f.suspended} onChange={set('suspended')} />}
        {admin && <Toggle label="متجر تجريبي (للعرض بس، مينفعش يتطلب منه)" checked={f.is_demo} onChange={set('is_demo')} />}
      </div>

      {admin && (
        <div className="card p-4 space-y-3">
          <Toggle label="متجر خاص - تشغيل / إيقاف" checked={f.is_private} onChange={set('is_private')} />
          <p className="text-stone-500 text-[15px] leading-relaxed">
            المتجر الخاص بيظهر للعملاء طول ما الاشتراك أو الفترة التجريبية شغالة، وأول ما تخلص بيختفي لوحده من غير تدخل من حد.
          </p>
          {f.is_private && (
            <>
              <Field label="سعر الاشتراك الشهري (ج.م)">
                <input className="field" dir="ltr" inputMode="decimal" type="number" min="0" value={f.sub_price} onChange={set('sub_price')} />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="تاريخ بداية الاشتراك">
                  <input className="field" dir="ltr" type="date" value={f.sub_start} onChange={set('sub_start')} />
                </Field>
                <Field label="تاريخ نهاية الاشتراك">
                  <input className="field" dir="ltr" type="date" value={f.sub_end} onChange={set('sub_end')} />
                </Field>
              </div>
              <Field label="عدد أيام الفترة التجريبية" hint="بتتحسب من تاريخ بداية الاشتراك، وبتشتغل لو تاريخ النهاية فاضي">
                <input className="field" dir="ltr" inputMode="numeric" type="number" min="0" value={f.trial_days} onChange={set('trial_days')} />
              </Field>
              <StatusLine f={f} />
            </>
          )}
        </div>
      )}
      {err && <p className="text-red-600 font-semibold">{err}</p>}
      <Btn type="submit" busy={saving} className="w-full">{submitText}</Btn>
    </form>
  )
}

// سطر بيوضح حالة الاشتراك بالتاريخ اللي متكتب في الفورم
function StatusLine({ f }) {
  const draft = { is_private: true, sub_start: f.sub_start, sub_end: f.sub_end, trial_days: f.trial_days }
  const end = subEndDate(draft)
  if (!end) {
    return (
      <div className="rounded-2xl bg-amber-50 text-amber-900 p-3 text-[15px] leading-relaxed">
        مفيش تاريخ نهاية ولا فترة تجريبية، فالمتجر مش هيظهر للعملاء لحد ما تحدد واحد منهم.
      </div>
    )
  }
  const active = isStoreActive(draft)
  const left = subDaysLeft(draft)
  return (
    <div className={`rounded-2xl p-3 text-[15px] leading-relaxed font-semibold ${active ? 'bg-primary/5 text-primary' : 'bg-red-50 text-red-700'}`}>
      {active
        ? `المتجر ظاهر للعملاء لحد ${dateOnly(end)}${left != null ? ` (فاضل ${left} يوم)` : ''}`
        : `الاشتراك خلص يوم ${dateOnly(end)} — المتجر مخفي عن العملاء`}
    </div>
  )
}

