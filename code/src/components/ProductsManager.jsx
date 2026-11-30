import React, { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Package, FileSpreadsheet, LayoutList, ChevronUp, ChevronDown, X } from 'lucide-react'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { useLiveShared } from '../lib/useLive'
import { Btn, Img, Sheet, Confirm, Empty, PageLoader, toast } from './ui'
import { egp, getGids, errText, storeSections, newSectionId, groupBySections, OTHER_SECTION } from '../shared'
import ProductForm from './ProductForm'
import BulkProductsImport from './BulkProductsImport'

// Add / edit / delete / availability for ONE store's products, organised in the
// store's own sections (مشويات، مشروبات، ...).
// Merchant passes only storeId + ownerId. Admin also passes `stores` so an item can
// be moved to another store (the target store's merchant then owns it).
export default function ProductsManager({ storeId, ownerId = '', stores = null, compact = false }) {
  const { data, loading } = useLiveShared('products', { filters: { store_id: storeId }, order: 'name' })
  const { data: allStores } = useLiveShared('stores')
  const store = allStores.find((s) => s.id === storeId)
  const sections = storeSections(store)
  const [edit, setEdit] = useState(null) // null | {} (new) | product
  const [del, setDel] = useState(null)
  const [saving, setSaving] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [secOpen, setSecOpen] = useState(false)
  const [filter, setFilter] = useState('') // '' = الكل | section id | OTHER_SECTION

  const ownerFor = (sid) => {
    if (!stores) return ownerId
    const s = stores.find((x) => x.id === sid)
    return (s && s.owner_id) || ownerId
  }

  const save = async (d) => {
    setSaving(true)
    const sid = d.store_id || storeId
    // نقل الصنف لمتجر تاني: أقسام المتجر التاني مختلفة، فالصنف بيروح «أخرى» هناك
    const row = sid !== storeId ? { ...d, section_id: '' } : d
    try {
      if (edit?.id) {
        const patch = { ...row, store_id: sid }
        if (sid !== storeId) patch.owner_id = ownerFor(sid)
        await db.updateShared('products', edit.id, patch)
      } else {
        const gids = await getGids()
        const target = ownerFor(sid)
        if (!stores) {
          await db.insertShared('products', { ...row, store_id: sid, owner_id: target }, undefined, { groupId: gids.users, visibleTo: 'public' })
        } else {
          // admin: a new item is created under the admin's own id (the server's rule),
          // then handed to the store's merchant so they can manage it too
          const me = auth.getCurrentUser()
          const created = await db.insertShared('products', { ...row, store_id: sid, owner_id: me?.id || '' }, undefined, { groupId: gids.users, visibleTo: 'public' })
          if (target && target !== me?.id && created?.id) await db.updateShared('products', created.id, { owner_id: target })
        }
      }
      setEdit(null); toast('تم الحفظ ✓')
    } catch (e) { toast(errText(e)) } finally { setSaving(false) }
  }

  const toggle = async (p) => {
    try { await db.updateShared('products', p.id, { available: !p.available }) } catch (e) { toast(errText(e)) }
  }
  const remove = async () => {
    setSaving(true)
    try { await db.deleteShared('products', del.id); setDel(null); toast('تم الحذف') } catch (e) { toast(errText(e)) } finally { setSaving(false) }
  }

  const groups = useMemo(() => groupBySections(data, sections), [data, sections])
  const countIn = (id) => {
    if (id === OTHER_SECTION) { const known = new Set(sections.map((s) => s.id)); return data.filter((p) => !p.section_id || !known.has(p.section_id)).length }
    return data.filter((p) => p.section_id === id).length
  }
  const otherCount = countIn(OTHER_SECTION)
  const shownGroups = filter ? groups.filter((g) => g.id === filter) : groups

  const newInitial = {
    ...(stores ? { store_id: storeId } : {}),
    ...(filter && filter !== OTHER_SECTION ? { section_id: filter } : {}),
  }

  const chip = (id, label, n) => (
    <button key={id || 'all'} onClick={() => setFilter(id)}
      className={`shrink-0 min-h-[40px] px-4 rounded-full font-bold text-[15px] transition ${filter === id ? 'bg-primary text-white' : 'bg-white text-primary hover:bg-secondary'}`}>
      {label} <span className="opacity-70">({n})</span>
    </button>
  )

  const productCard = (p) => (
    <div key={p.id} className="card p-3 flex gap-3 items-center">
      <Img src={p.image} label={p.name} className={`w-[72px] h-[72px] rounded-2xl shrink-0 ${p.available ? '' : 'opacity-50'}`} />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-[17px] break-words">{p.name}</p>
        <p className="text-primary font-bold">
          {egp(p.price)}
          {p.old_price ? <span className="text-stone-400 text-[15px] line-through mr-2">{egp(p.old_price)}</span> : null}
        </p>
        <button onClick={() => toggle(p)} className={`mt-1 min-h-[36px] px-3 rounded-full text-[15px] font-bold ${p.available ? 'bg-primary text-white' : 'bg-stone-200 text-stone-600'}`}>
          {p.available ? 'متاح' : 'غير متاح'}
        </button>
      </div>
      <div className="flex flex-col gap-2 shrink-0">
        <button onClick={() => setEdit(p)} className="w-11 h-11 rounded-xl bg-white flex items-center justify-center" aria-label="تعديل"><Pencil className="w-4 h-4 text-primary" /></button>
        <button onClick={() => setDel(p)} className="w-11 h-11 rounded-xl bg-white flex items-center justify-center" aria-label="حذف"><Trash2 className="w-4 h-4 text-red-600" /></button>
      </div>
    </div>
  )

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className={`font-display font-extrabold text-primary ${compact ? 'text-[18px]' : 'text-[20px]'}`}>الأصناف ({data.length})</h2>
        <div className="flex gap-2 shrink-0">
          <Btn variant="outline" className={compact ? '!min-h-[44px] !px-3' : ''} onClick={() => setBulk(true)} aria-label="رفع من ملف"><FileSpreadsheet className="w-5 h-5" /><span className="hidden sm:inline">رفع من ملف</span></Btn>
          <Btn className={compact ? '!min-h-[44px] !px-4' : ''} onClick={() => setEdit(newInitial)}><Plus className="w-5 h-5" />صنف جديد</Btn>
        </div>
      </div>
      <button onClick={() => setBulk(true)} className="sm:hidden -mt-1 mb-3 text-[15px] font-bold text-primary underline underline-offset-4">رفع أصناف كتير مرة واحدة من ملف Excel</button>

      {/* أقسام المتجر */}
      <div className="card p-3 mb-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="font-bold text-[16px] text-primary flex items-center gap-2"><LayoutList className="w-5 h-5" />أقسام المتجر ({sections.length})</p>
          <button onClick={() => setSecOpen(true)} disabled={!store} className="min-h-[40px] px-4 rounded-full bg-primary text-white font-bold text-[15px] disabled:opacity-50">
            {sections.length ? 'تعديل الأقسام' : 'أضف أقسام'}
          </button>
        </div>
        {sections.length === 0 ? (
          <p className="text-stone-500 text-[15px] leading-relaxed">قسّم أصنافك لأقسام زي «مشويات»، «مشروبات»، «حلويات» — العميل هيشوفها مرتبة في صفحة المتجر.</p>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {chip('', 'الكل', data.length)}
            {sections.map((s) => chip(s.id, s.name, countIn(s.id)))}
            {otherCount > 0 && chip(OTHER_SECTION, 'بدون قسم', otherCount)}
          </div>
        )}
      </div>

      {loading ? <PageLoader /> : data.length === 0 ? <Empty icon={Package} title="لسه مفيش أصناف" text="الاسم والسعر، وصورة لو حبيت" /> : shownGroups.length === 0 ? (
        <Empty icon={Package} title="القسم ده فاضي" text="اضغط «صنف جديد» وهيتضاف في القسم ده" />
      ) : (
        <div className="space-y-5">
          {shownGroups.map((g) => (
            <div key={g.id}>
              {sections.length > 0 && <p className="font-display font-extrabold text-[18px] text-primary mb-2">{g.id === OTHER_SECTION ? 'بدون قسم' : g.name} <span className="text-stone-400 text-[15px]">({g.items.length})</span></p>}
              <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>{g.items.map(productCard)}</div>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'تعديل الصنف' : 'صنف جديد'}>
        {edit && <ProductForm key={(edit.id || 'new') + ':' + sections.length} initial={edit} stores={stores} sections={sections} onManageSections={store ? () => setSecOpen(true) : undefined} onSave={save} saving={saving} />}
      </Sheet>
      <SectionsEditor open={secOpen} onClose={() => setSecOpen(false)} store={store} sections={sections} countIn={countIn} />
      <BulkProductsImport open={bulk} onClose={() => setBulk(false)} storeId={storeId} existing={data} isAdmin={!!stores} targetOwner={ownerFor(storeId)} />
      <Confirm open={!!del} title="حذف الصنف؟" text={`«${del?.name || ''}» هيتمسح نهائيًا.`} confirmText="حذف" danger busy={saving} onClose={() => setDel(null)} onConfirm={remove} />
    </>
  )
}

// إضافة / إعادة تسمية / ترتيب / حذف أقسام متجر واحد
function SectionsEditor({ open, onClose, store, sections, countIn }) {
  const [list, setList] = useState([])
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) { setWasOpen(true); setList(sections.map((s) => ({ ...s }))); setName('') }
  if (!open && wasOpen) setWasOpen(false)

  const add = () => {
    const n = name.trim()
    if (!n) return
    if (list.some((s) => s.name.trim() === n)) return toast('القسم ده موجود')
    setList((l) => [...l, { id: newSectionId(), name: n }]); setName('')
  }
  const move = (i, d) => setList((l) => {
    const j = i + d
    if (j < 0 || j >= l.length) return l
    const c = [...l]; [c[i], c[j]] = [c[j], c[i]]; return c
  })
  const rename = (i, v) => setList((l) => l.map((s, k) => (k === i ? { ...s, name: v } : s)))
  const drop = (i) => setList((l) => l.filter((_, k) => k !== i))

  const save = async () => {
    if (!store) return
    const clean = list.map((s) => ({ id: s.id, name: s.name.trim() })).filter((s) => s.name)
    setSaving(true)
    try {
      await db.updateShared('stores', store.id, { sections: clean })
      toast('تم حفظ الأقسام ✓'); onClose()
    } catch (e) { toast(errText(e)) } finally { setSaving(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="أقسام المتجر"
      footer={<Btn className="w-full" busy={saving} onClick={save}>حفظ الأقسام</Btn>}>
      <div className="space-y-4">
        <div className="flex gap-2">
          <input className="field flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم القسم، مثلًا: مشويات"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
          <Btn onClick={add} className="shrink-0 !px-4"><Plus className="w-5 h-5" />إضافة</Btn>
        </div>
        {list.length === 0 ? (
          <p className="text-stone-500 text-[15px] text-center py-4">لسه مفيش أقسام — اكتب اسم القسم واضغط «إضافة».</p>
        ) : (
          <div className="space-y-2">
            {list.map((s, i) => {
              const n = sections.some((x) => x.id === s.id) ? countIn(s.id) : 0
              return (
                <div key={s.id} className="card p-2 flex items-center gap-2">
                  <span className="w-8 text-center font-bold text-stone-400 shrink-0">{i + 1}</span>
                  <input className="field flex-1 min-w-0 !min-h-[44px]" value={s.name} onChange={(e) => rename(i, e.target.value)} aria-label="اسم القسم" />
                  <span className="text-stone-400 text-[14px] shrink-0">{n} صنف</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="w-10 h-10 rounded-xl bg-white flex items-center justify-center disabled:opacity-30 shrink-0" aria-label="لفوق"><ChevronUp className="w-4 h-4" /></button>
                  <button onClick={() => move(i, 1)} disabled={i === list.length - 1} className="w-10 h-10 rounded-xl bg-white flex items-center justify-center disabled:opacity-30 shrink-0" aria-label="لتحت"><ChevronDown className="w-4 h-4" /></button>
                  <button onClick={() => drop(i)} className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0" aria-label="حذف القسم"><X className="w-4 h-4 text-red-600" /></button>
                </div>
              )
            })}
          </div>
        )}
        <p className="text-stone-500 text-[14px] leading-relaxed">حذف قسم مش بيمسح أصنافه — بتتنقل لـ«بدون قسم» وتقدر تحطها في قسم تاني من تعديل الصنف.</p>
      </div>
    </Sheet>
  )
}
