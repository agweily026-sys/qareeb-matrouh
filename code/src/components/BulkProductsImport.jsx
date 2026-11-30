import React, { useRef, useState } from 'react'
import { FileSpreadsheet, Download, Upload, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { docs } from '../lib/docs'
import { download } from '../lib/download'
import { readSpreadsheet } from '../lib/spreadsheet'
import { Btn, Sheet, toast } from './ui'
import { egp, getGids, errText } from '../shared'

// أسماء الأعمدة المقبولة (عربي أو إنجليزي)
const COLS = {
  name: ['اسم الصنف', 'الاسم', 'اسم', 'الصنف', 'name', 'product', 'item'],
  price: ['السعر', 'سعر', 'price'],
  old_price: ['السعر قبل الخصم', 'سعر قبل الخصم', 'السعر القديم', 'old price', 'old_price', 'compare price'],
  description: ['الوصف', 'وصف', 'description', 'details'],
  image: ['رابط الصورة', 'الصورة', 'صورة', 'image', 'image url', 'photo'],
  available: ['متاح', 'الحالة', 'available', 'status'],
}

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/[_\s]+/g, ' ')
const toLatin = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.')
const num = (v) => {
  const t = toLatin(v).replace(/[^\d.]/g, '')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
const isNo = (v) => ['لا', 'غير متاح', 'مش متاح', 'no', 'false', '0', 'n', 'x'].includes(norm(v))

function mapColumns(columns) {
  const out = {}
  for (const key of Object.keys(COLS)) {
    const aliases = COLS[key].map(norm)
    const hit = columns.find((c) => aliases.includes(norm(c)))
    if (hit) out[key] = hit
  }
  return out
}

function parseRows(rows, columns) {
  const map = mapColumns(columns)
  if (!map.name || !map.price) return { error: 'الملف لازم يكون فيه عمود "اسم الصنف" وعمود "السعر" في أول صف.' }
  const good = []
  const bad = []
  const seen = new Set()
  rows.forEach((r, i) => {
    const line = i + 2
    const name = String(r[map.name] ?? '').trim()
    const rawPrice = r[map.price]
    if (!name && (rawPrice === '' || rawPrice == null)) return // صف فاضي
    if (!name) { bad.push({ line, why: 'من غير اسم' }); return }
    const price = num(rawPrice)
    if (price == null || price < 0) { bad.push({ line, name, why: 'السعر مش رقم' }); return }
    const key = norm(name)
    if (seen.has(key)) { bad.push({ line, name, why: 'متكرر في الملف' }); return }
    seen.add(key)
    const item = { name: name.slice(0, 120), price, available: map.available ? !isNo(r[map.available]) : true }
    const old = map.old_price ? num(r[map.old_price]) : null
    if (old && old > price) item.old_price = old
    const desc = map.description ? String(r[map.description] ?? '').trim() : ''
    if (desc) item.description = desc.slice(0, 500)
    const img = map.image ? String(r[map.image] ?? '').trim() : ''
    if (/^https:\/\/\S+$/i.test(img)) item.image = img
    good.push(item)
  })
  return { good, bad }
}

const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out }

// رفع أصناف كتير مرة واحدة من ملف Excel أو CSV لمتجر واحد.
// التاجر: بيضيف لمتجره. الإدارة: بتمرّر targetOwner (صاحب المتجر) عشان الأصناف تتنقل له.
export default function BulkProductsImport({ open, onClose, storeId, existing = [], isAdmin = false, targetOwner = '' }) {
  const inputRef = useRef(null)
  const [step, setStep] = useState('pick') // pick | preview | done
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tpl, setTpl] = useState(false)
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState(null)
  const [updateSame, setUpdateSame] = useState(true)
  const [result, setResult] = useState(null)

  const reset = () => { setStep('pick'); setParsed(null); setFileName(''); setResult(null); setUpdateSame(true) }
  const close = () => { if (busy) return; reset(); onClose() }

  const byName = new Map(existing.map((p) => [norm(p.name), p]))
  const good = parsed?.good || []
  const toUpdate = updateSame ? good.filter((g) => byName.has(norm(g.name))) : []
  const toInsert = updateSame ? good.filter((g) => !byName.has(norm(g.name))) : good

  const getTemplate = async () => {
    setTpl(true)
    try {
      const ref = await docs.xlsx({
        sheets: [{
          name: 'الأصناف',
          columns: [
            { header: 'اسم الصنف', key: 'name', width: 28 },
            { header: 'السعر', key: 'price', width: 12 },
            { header: 'السعر قبل الخصم', key: 'old', width: 16 },
            { header: 'الوصف', key: 'desc', width: 36 },
            { header: 'رابط الصورة', key: 'img', width: 36 },
            { header: 'متاح', key: 'av', width: 10 },
          ],
          rows: [
            { name: 'ساندوتش فول', price: 10, old: '', desc: 'عيش بلدي', img: '', av: 'نعم' },
            { name: 'طبق كشري كبير', price: 45, old: 55, desc: '', img: '', av: 'نعم' },
          ],
        }],
      }, { filename: 'products-template.xlsx' })
      await download.saveFile(ref, 'نموذج-الأصناف.xlsx')
    } catch (e) { toast(errText(e, 'مقدرناش نجهّز النموذج، حاول تاني')) } finally { setTpl(false) }
  }

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    try {
      const { columns, rows } = await readSpreadsheet(file)
      const res = parseRows(rows || [], columns || [])
      if (res.error) { toast(res.error); return }
      if (!res.good.length) { toast('مفيش ولا صنف صالح في الملف'); setParsed(res); setFileName(file.name); setStep('preview'); return }
      setParsed(res); setFileName(file.name); setStep('preview')
    } catch (err) {
      toast(err?.code === 'PAYLOAD_TOO_LARGE' ? 'الملف كبير أوي (أقصى حد 10 ميجا)' : errText(err, 'مقدرناش نقرا الملف — اتأكد إنه Excel أو CSV'))
    } finally { setReading(false) }
  }

  const run = async () => {
    if (!toInsert.length && !toUpdate.length) return
    setBusy(true)
    let added = 0
    let updated = 0
    try {
      const gids = await getGids()
      const me = auth.getCurrentUser()
      const creator = isAdmin ? (me?.id || '') : targetOwner
      // إضافة الجديد — 500 في المرة
      const newIds = []
      for (const part of chunk(toInsert, 500)) {
        const rows = part.map((it) => ({ ...it, store_id: storeId, owner_id: creator }))
        const res = await db.insertManyShared('products', rows, { groupId: gids.users, visibleTo: 'public' })
        added += part.length
        if (Array.isArray(res)) res.forEach((r) => r?.id && newIds.push(r.id))
      }
      // الإدارة: تسليم الأصناف الجديدة لصاحب المتجر عشان يقدر يعدلها
      if (isAdmin && targetOwner && targetOwner !== creator && newIds.length) {
        for (const part of chunk(newIds, 20)) {
          await db.batch(part.map((id) => ({ action: 'updateShared', collection: 'products', id, data: { owner_id: targetOwner } })))
        }
      }
      // تحديث الأصناف الموجودة بنفس الاسم
      for (const part of chunk(toUpdate, 20)) {
        await db.batch(part.map((it) => {
          const cur = byName.get(norm(it.name))
          const data = { price: it.price, available: it.available, old_price: it.old_price || null }
          if (it.description) data.description = it.description
          if (it.image) data.image = it.image
          return { action: 'updateShared', collection: 'products', id: cur.id, data }
        }))
        updated += part.length
      }
      setResult({ added, updated })
      setStep('done')
    } catch (e) {
      setResult({ added, updated, failed: true })
      setStep('done')
      toast(errText(e))
    } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={close} title="رفع أصناف من ملف">
      <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={onPick} />

      {step === 'pick' && (
        <div className="space-y-4">
          <div className="card p-4 text-[15px] leading-7 text-stone-700">
            <p className="font-bold text-stone-900 mb-1">ارفع ملف Excel أو CSV — كل صف صنف</p>
            <p>أول صف لازم يكون أسماء الأعمدة:</p>
            <ul className="list-disc pr-5">
              <li><b>اسم الصنف</b> و<b>السعر</b> — مطلوبين</li>
              <li>السعر قبل الخصم، الوصف، رابط الصورة، متاح (نعم / لا) — اختياري</li>
            </ul>
          </div>
          <Btn variant="outline" className="w-full" busy={tpl} onClick={getTemplate}><Download className="w-5 h-5" />تحميل ملف نموذج جاهز</Btn>
          <Btn className="w-full" busy={reading} onClick={() => inputRef.current?.click()}><Upload className="w-5 h-5" />اختار الملف</Btn>
        </div>
      )}

      {step === 'preview' && parsed && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[15px] text-stone-600 break-all"><FileSpreadsheet className="w-5 h-5 text-primary shrink-0" />{fileName}</div>

          <div className="grid grid-cols-2 gap-3">
            <div className="card p-3 text-center"><p className="text-[26px] font-extrabold text-primary">{toInsert.length}</p><p className="text-[14px] text-stone-600">صنف جديد</p></div>
            <div className="card p-3 text-center"><p className="text-[26px] font-extrabold text-primary">{toUpdate.length}</p><p className="text-[14px] text-stone-600">هيتحدّث</p></div>
          </div>

          {good.some((g) => byName.has(norm(g.name))) && (
            <label className="card p-3 flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 w-5 h-5 accent-[rgb(var(--color-primary))]" checked={updateSame} onChange={(e) => setUpdateSame(e.target.checked)} />
              <span className="text-[15px]">الأصناف اللي اسمها موجود في المتجر: <b>حدّث سعرها وبياناتها</b> بدل ما تتضاف مرة تانية</span>
            </label>
          )}

          {parsed.bad.length > 0 && (
            <div className="rounded-2xl bg-amber-50 p-3 text-[14px] text-amber-900">
              <p className="font-bold flex items-center gap-2 mb-1"><AlertTriangle className="w-4 h-4" />{parsed.bad.length} صف هيتساب</p>
              <ul className="space-y-0.5 max-h-28 overflow-y-auto">
                {parsed.bad.slice(0, 30).map((b) => <li key={b.line}>صف {b.line}{b.name ? ` (${b.name})` : ''}: {b.why}</li>)}
              </ul>
            </div>
          )}

          {good.length > 0 && (
            <div className="card divide-y divide-stone-100 max-h-60 overflow-y-auto">
              {good.slice(0, 50).map((g) => (
                <div key={g.name} className="flex items-center justify-between gap-3 px-3 py-2 text-[15px]">
                  <span className="truncate">{g.name}{!g.available && <span className="text-stone-400"> · غير متاح</span>}</span>
                  <span className="font-bold text-primary shrink-0">{egp(g.price)}</span>
                </div>
              ))}
              {good.length > 50 && <p className="px-3 py-2 text-[14px] text-stone-500">+ {good.length - 50} صنف كمان</p>}
            </div>
          )}

          <div className="flex gap-2">
            <Btn variant="soft" className="flex-1" disabled={busy} onClick={reset}>ملف تاني</Btn>
            <Btn className="flex-[2]" busy={busy} disabled={!toInsert.length && !toUpdate.length} onClick={run}>
              تأكيد ({toInsert.length + toUpdate.length} صنف)
            </Btn>
          </div>
        </div>
      )}

      {step === 'done' && result && (
        <div className="text-center space-y-3 py-4">
          {result.failed ? <AlertTriangle className="w-12 h-12 mx-auto text-amber-500" /> : <CheckCircle2 className="w-12 h-12 mx-auto text-primary" />}
          <p className="font-display font-extrabold text-[20px]">{result.failed ? 'الرفع وقف في النص' : 'تم رفع الأصناف ✓'}</p>
          <p className="text-stone-600">اتضاف {result.added} صنف · اتحدّث {result.updated} صنف</p>
          {result.failed && <p className="text-[14px] text-stone-500">ارفع نفس الملف تاني وسيب اختيار "حدّث" شغال — اللي اتضاف مش هيتكرر.</p>}
          <Btn className="w-full" onClick={close}>تمام</Btn>
        </div>
      )}
    </Sheet>
  )
}
