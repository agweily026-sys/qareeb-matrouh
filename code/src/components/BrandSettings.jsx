import React, { useEffect, useState } from 'react'
import { Palette, RotateCcw, Info } from 'lucide-react'
import { db } from '../lib/db'
import { Btn, Field, ImageUpload, Img, toast } from './ui'
import { DEFAULT_BRAND, BRAND_FONTS, errText, setBrand, useBrand } from '../shared'

const SWATCHES = ['#0F5132', '#14532D', '#065F46', '#0E7490', '#1E3A8A', '#4C1D95', '#9D174D', '#B91C1C', '#C2410C', '#A16207', '#1F2937', '#111827']

// Admin: app name, logo, tagline, main color and font — applied to every screen.
export default function BrandSettings({ row }) {
  const live = useBrand()
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (f) return
    setF({
      name: row?.brand_name || DEFAULT_BRAND.name,
      name_en: row?.brand_name_en ?? DEFAULT_BRAND.name_en,
      tagline: row?.brand_tagline ?? DEFAULT_BRAND.tagline,
      logo: row?.brand_logo || '',
      color: row?.brand_color || DEFAULT_BRAND.color,
      font: row?.brand_font || DEFAULT_BRAND.font,
    })
  }, [row, f])

  if (!f) return null
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))

  const save = async (vals = f) => {
    if (!vals.name.trim()) return toast('اكتب اسم التطبيق')
    setBusy(true)
    const data = {
      brand_name: vals.name.trim(), brand_name_en: vals.name_en.trim(), brand_tagline: vals.tagline.trim(),
      brand_logo: vals.logo, brand_color: vals.color, brand_font: vals.font,
    }
    try {
      await db.upsertShared('settings', data, 'main', { visibleTo: 'public' })
      setBrand({ ...(row || {}), ...data })
      toast('اتحفظت هوية التطبيق')
    } catch (e) {
      toast(errText(e))
    } finally { setBusy(false) }
  }

  const reset = () => {
    const d = { ...DEFAULT_BRAND }
    setF(d)
    save(d)
  }

  return (
    <div className="card p-5 mb-8">
      <div className="flex items-start gap-3 mb-4">
        <span className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0"><Palette className="w-6 h-6 text-primary" /></span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[18px]">الاسم واللوجو والاستايل</p>
          <p className="text-stone-500 text-[16px] mt-1 leading-relaxed">بيتغيّر في كل الشاشات: العملاء والتجار والكباتن والإدارة وورقة الطلب.</p>
        </div>
      </div>

      {/* Live preview */}
      <div className="rounded-3xl p-5 text-white mb-5 flex items-center gap-3" style={{ background: f.color, fontFamily: `'${f.font}', Cairo, sans-serif` }}>
        {f.logo && <Img src={f.logo} label={f.name} eager className="w-14 h-14 rounded-2xl bg-white shrink-0" />}
        <div className="min-w-0">
          <p className="font-extrabold text-[28px] leading-tight truncate">{f.name || '—'}</p>
          {f.tagline && <p className="text-white/80 text-[16px]">{f.tagline}</p>}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Field label="اسم التطبيق"><input className="field" value={f.name} onChange={set('name')} maxLength={40} /></Field>
        <Field label="الاسم بالإنجليزي (اختياري)"><input className="field" dir="ltr" value={f.name_en} onChange={set('name_en')} maxLength={40} /></Field>
        <div className="md:col-span-2">
          <Field label="الجملة اللي تحت الاسم (اختياري)"><input className="field" value={f.tagline} onChange={set('tagline')} maxLength={70} /></Field>
        </div>
        <div className="md:col-span-2">
          <ImageUpload label="لوجو التطبيق" value={f.logo} onChange={set('logo')} />
          {f.logo && <button type="button" onClick={() => set('logo')('')} className="mt-2 min-h-[44px] text-red-600 font-bold">شيل اللوجو</button>}
        </div>
      </div>

      <p className="font-bold text-[16px] mt-5 mb-2 text-stone-800">اللون الأساسي</p>
      <div className="flex flex-wrap gap-2.5 items-center">
        {SWATCHES.map((c) => (
          <button key={c} type="button" onClick={() => set('color')(c)} aria-label={c}
            className={`w-11 h-11 rounded-full transition ${f.color.toLowerCase() === c.toLowerCase() ? 'ring-4 ring-offset-2 ring-stone-300 scale-110' : 'hover:scale-105'}`}
            style={{ background: c }} />
        ))}
        <label className="min-h-[44px] px-3 rounded-full border border-black/10 flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
          <input type="color" value={f.color} onChange={set('color')} className="w-8 h-8 rounded-full border-0 bg-transparent" />
          لون تاني
        </label>
      </div>

      <p className="font-bold text-[16px] mt-5 mb-2 text-stone-800">الخط</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {BRAND_FONTS.map((ft) => (
          <button key={ft.id} type="button" onClick={() => set('font')(ft.id)}
            className={`min-h-[56px] rounded-2xl border-2 px-3 text-[18px] font-bold transition ${f.font === ft.id ? 'border-primary bg-primary/5 text-primary' : 'border-black/10 hover:border-primary/40'}`}
            style={{ fontFamily: `'${ft.id}', Cairo, sans-serif` }}>
            أبجد هوز
            <span className="block text-[13px] font-normal text-stone-500" dir="ltr">{ft.label}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mt-6">
        <Btn onClick={() => save()} busy={busy} className="flex-1 min-w-[160px]">حفظ</Btn>
        <Btn variant="soft" onClick={reset} disabled={busy}><RotateCcw className="w-5 h-5" />رجوع للأصلي</Btn>
      </div>

      <div className="mt-4 rounded-2xl bg-secondary p-4 flex gap-2.5">
        <Info className="w-5 h-5 shrink-0 text-primary mt-0.5" />
        <p className="text-[16px] leading-relaxed text-stone-700">
          الاسم الحالي في التطبيق: <b>{live.name}</b>. الخلفية البيضاء اللامعة والكروت بتفضل زي ما هي، والظلال واللمعة بتاخد اللون اللي تختاره.
        </p>
      </div>
    </div>
  )
}
