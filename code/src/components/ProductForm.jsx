import React, { useState } from 'react'
import { Btn, Field, Toggle, ImageUpload } from './ui'
import { isAddAction, actionLabel } from '../shared'

// Product editor — used by the merchant (own store) and the admin.
// `stores` (admin only) adds a store picker so a product can be moved between stores.
// `sections` = أقسام المتجر الداخلية [{id,name}]؛ `onManageSections` بيفتح شاشة إدارة الأقسام
export default function ProductForm({ initial = {}, onSave, saving, stores = null, sections = [], onManageSections, submitText = 'حفظ الصنف' }) {
  const [f, setF] = useState({
    name: initial.name || '',
    price: initial.price ?? '',
    old_price: initial.old_price ?? '',
    image: initial.image || '',
    available: initial.available ?? true,
    description: initial.description || '',
    store_id: initial.store_id || '',
    action_label: initial.action_label || '',
    section_id: initial.section_id && sections.some((s) => s.id === initial.section_id) ? initial.section_id : '',
  })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))

  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('اكتب اسم الصنف')
    const price = Number(f.price)
    if (f.price === '' || !(price >= 0)) return setErr('اكتب السعر')
    if (stores && !f.store_id) return setErr('اختار المتجر')
    setErr('')
    onSave({
      name: f.name.trim(),
      price,
      old_price: f.old_price === '' ? null : Number(f.old_price) || null,
      image: f.image,
      available: !!f.available,
      description: f.description.trim(),
      section_id: f.section_id || '',
      action_label: f.action_label.trim().slice(0, 20),
      ...(stores ? { store_id: f.store_id } : {}),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {stores && (
        <Field label="المتجر">
          <select className="field" value={f.store_id} onChange={set('store_id')}>
            <option value="">اختار…</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="القسم" hint={sections.length === 0 ? 'لسه مفيش أقسام في المتجر — الصنف هيظهر تحت «كل المنتجات»' : undefined}>
        <div className="flex gap-2">
          <select className="field flex-1" value={f.section_id} onChange={set('section_id')} disabled={sections.length === 0}>
            <option value="">{sections.length ? 'بدون قسم (أخرى)' : 'بدون قسم'}</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {onManageSections && (
            <button type="button" onClick={onManageSections} className="shrink-0 min-h-[48px] px-3 rounded-2xl bg-secondary text-primary font-bold">الأقسام</button>
          )}
        </div>
      </Field>
      <Field label="اسم الصنف"><input className="field" value={f.name} onChange={set('name')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="السعر (ج.م)"><input className="field" type="number" inputMode="decimal" min="0" value={f.price} onChange={set('price')} /></Field>
        <Field label="السعر قبل الخصم"><input className="field" type="number" inputMode="decimal" min="0" value={f.old_price ?? ''} onChange={set('old_price')} placeholder="اختياري" /></Field>
      </div>
      <Field label="كلمة زرار الإجراء (اختياري)" hint="كلمات الإضافة («إضافة»، «أضف للسلة»، «اطلب الآن») بتضيف الصنف للسلة. أي كلمة تانية («حجز»، «حجز موعد»، «احجز») بتفتح صفحة الحجز. لو سبتها فاضية بيظهر زرار + بس">
        <input className="field" value={f.action_label} onChange={set('action_label')} maxLength={20} placeholder="مثلاً: أضف للسلة" />
        <div className="flex flex-wrap gap-2 mt-2">
          {['إضافة', 'أضف للسلة', 'اطلب الآن', 'حجز', 'حجز موعد'].map((w) => (
            <button key={w} type="button" onClick={() => setF((p) => ({ ...p, action_label: w }))}
              className={`min-h-[40px] px-3 rounded-full font-bold text-[15px] ${f.action_label === w ? 'bg-primary text-white' : 'bg-secondary text-primary'}`}>{w}</button>
          ))}
          {f.action_label && (
            <button type="button" onClick={() => setF((p) => ({ ...p, action_label: '' }))} className="min-h-[40px] px-3 rounded-full font-bold text-[15px] bg-white text-stone-500 border border-black/10">بدون كلمة</button>
          )}
        </div>
        <p className={`text-[15px] font-bold mt-2 ${isAddAction(f.action_label) ? 'text-primary' : 'text-stone-600'}`}>
          {isAddAction(f.action_label)
            ? 'الزرار ده هيضيف الصنف للسلة'
            : `الزرار ده هيفتح صفحة الحجز: ${actionLabel(f.action_label)}`}
        </p>
      </Field>
      <ImageUpload label="صورة الصنف" value={f.image} onChange={set('image')} />
      <Field label="وصف (اختياري)"><textarea className="field min-h-[70px]" value={f.description} onChange={set('description')} /></Field>
      <div className="card px-4"><Toggle label="متاح للطلب" checked={f.available} onChange={set('available')} /></div>
      {err && <p className="text-red-600 font-semibold">{err}</p>}
      <Btn type="submit" busy={saving} className="w-full">{submitText}</Btn>
    </form>
  )
}
