import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { Img, Portal } from './ui'
import { useBannerSettings } from '../shared'

// ===== البانرات: الإدارة بتحدد لكل بانر مكانه وطريقة عرضه ووقته وعدد مرات ظهوره =====
export const BANNER_PLACES = [
  { id: 'home', label: 'الصفحة الرئيسية' },
  { id: 'category', label: 'صفحة قسم' },
  { id: 'store', label: 'صفحة متجر' },
  { id: 'checkout', label: 'صفحة تأكيد الطلب' },
]
export const BANNER_DISPLAYS = [
  { id: 'popup', label: 'منبثق في النص' },
  { id: 'top', label: 'ثابت فوق' },
  { id: 'bottom', label: 'ثابت تحت' },
  { id: 'inline', label: 'جوه الصفحة' },
]
export const BANNER_FREQS = [
  { id: 'every_open', label: 'كل مرة يفتح التطبيق' },
  { id: 'daily1', label: 'مرة واحدة في اليوم' },
  { id: 'daily3', label: '3 مرات في اليوم' },
  { id: 'once', label: 'مرة واحدة بس (أول مرة)' },
]
export const BANNER_TARGETS = [
  { id: 'category', label: 'قسم' },
  { id: 'store', label: 'متجر' },
  { id: 'product', label: 'منتج' },
  { id: 'offer', label: 'عرض' },
  { id: 'link', label: 'رابط خارجي' },
]

// الإعدادات القديمة (قبل التحكم لكل بانر) بتفضل شغالة للبانرات القديمة
export function bannerDisplay(b, legacyMode) {
  if (BANNER_DISPLAYS.some((d) => d.id === b.display)) return b.display
  return legacyMode === 'static' ? 'inline' : 'popup'
}
export function bannerTarget(b) {
  if (b.button_type && b.button_target) return { type: b.button_type, target: b.button_target, storeId: b.button_store_id || '' }
  if (b.button_store) return { type: 'store', target: b.button_store }
  if (b.button_category) return { type: 'category', target: b.button_category }
  if (b.button_link) return { type: 'link', target: b.button_link }
  return null
}
const parseTime = (v) => { if (!v) return null; const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null }
export function bannerLive(b, now = Date.now()) {
  if (!b.is_active || !b.image) return false
  const s = parseTime(b.start_at)
  const e = parseTime(b.end_at)
  if (s && now < s) return false
  if (e && now > e) return false
  return true
}

// ── عدد مرات الظهور (على الجهاز) ──
const VIEWS_KEY = 'qareeb_bn_views'
const SESS_KEY = 'qareeb_bn_sess'
const CLOSED_KEY = 'qareeb_bn_closed'
const readJ = (st, k, d) => { try { return JSON.parse(st.getItem(k) || '') ?? d } catch { return d } }
const writeJ = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)) } catch {} }
const sessHas = (key, id) => readJ(sessionStorage, key, []).includes(id)
const sessAdd = (key, id) => { const l = readJ(sessionStorage, key, []); if (!l.includes(id)) writeJ(sessionStorage, key, [...l, id]) }
function views(id) { return (readJ(localStorage, VIEWS_KEY, {})[id] || []) }
function addView(id) {
  if (sessHas(SESS_KEY, id)) return
  sessAdd(SESS_KEY, id)
  const all = readJ(localStorage, VIEWS_KEY, {})
  all[id] = [...(all[id] || []), Date.now()].slice(-10)
  writeJ(localStorage, VIEWS_KEY, all)
}
function quotaOk(b) {
  const v = views(b.id)
  const f = b.frequency || 'every_open'
  if (f === 'every_open') return true
  if (f === 'once') return v.length === 0
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const today = v.filter((t) => t >= start.getTime()).length
  return today < (f === 'daily3' ? 3 : 1)
}
// منبثق: مرة في الجلسة بالكتير، وحسب الحد اللي الإدارة حددته
const popupOk = (b) => !sessHas(SESS_KEY, b.id) && !sessHas(CLOSED_KEY, b.id) && quotaOk(b)
// ثابت أو جوه الصفحة: بيفضل ظاهر في الجلسة لحد ما العميل يقفله
const stayOk = (b) => !sessHas(CLOSED_KEY, b.id) && (sessHas(SESS_KEY, b.id) || quotaOk(b))

function useGo() {
  const nav = useNavigate()
  const { data: products } = useLiveShared('products')
  return (b) => {
    const t = bannerTarget(b)
    if (!t) return
    if (t.type === 'category') nav(`/category/${t.target}`)
    else if (t.type === 'store') nav(`/store/${t.target}`)
    else if (t.type === 'product' || t.type === 'offer') {
      const sid = t.storeId || (products || []).find((p) => p.id === t.target)?.store_id
      if (sid) nav(`/store/${sid}?p=${encodeURIComponent(t.target)}`)
    } else if (t.type === 'link') {
      if (/^tel:/i.test(t.target)) window.location.href = t.target
      else window.open(t.target, '_blank', 'noopener')
    }
  }
}

function BannerCard({ b, onClose, onGo, compact }) {
  const hasButton = !!(b.button_text && bannerTarget(b))
  return (
    <div className="relative bg-white rounded-[24px] shadow-[0_20px_60px_-18px_rgba(0,0,0,0.45)] overflow-hidden">
      <button onClick={onClose} aria-label="إغلاق البانر"
        className="absolute top-2 left-2 z-10 w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-sm active:scale-95">
        <X className="w-5 h-5" />
      </button>
      {/* البانر عرضه ضعف طوله، والهوامش جواه عشان العناصر متتقصش */}
      <div className={compact ? 'p-2' : 'p-3 sm:p-4'}>
        <Img src={b.image} alt={b.title || 'بانر'} className="w-full aspect-[2/1] rounded-[16px]" eager />
      </div>
      {hasButton && (
        <div className={compact ? 'px-2 pb-2 -mt-0.5' : 'px-4 pb-4 -mt-1'}>
          <button onClick={() => onGo(b)}
            className={`w-full rounded-2xl bg-primary text-white font-extrabold active:scale-[.98] transition ${compact ? 'min-h-[44px] text-[16px]' : 'min-h-[52px] text-[17px]'}`}>
            {b.button_text}
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * placement: 'home' | 'category' | 'store' | 'checkout'
 * refId: رقم القسم أو المتجر (البانر من غير تحديد بيظهر في كل الأقسام / المتاجر)
 * bottomClass: مكان البانر الثابت تحت (عشان ميغطيش شريط السلة أو زرار التأكيد)
 */
export default function BannerSlot({ placement, refId = '', bottomClass = 'bottom-[calc(76px+env(safe-area-inset-bottom,0px))] md:bottom-6', inline = true }) {
  const { data } = useLiveShared('banners', { order: 'sort' })
  const { mode: legacyMode, delay } = useBannerSettings()
  const go = useGo()
  const [, bump] = useState(0)
  const [popup, setPopup] = useState(null)
  const popupDone = useRef(false)

  const here = useMemo(() => (data || [])
    .filter((b) => bannerLive(b))
    .filter((b) => (b.placement || 'home') === placement && (!b.placement_ref || b.placement_ref === refId))
    .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0)), [data, placement, refId])

  const byDisplay = (d) => here.filter((b) => bannerDisplay(b, legacyMode) === d)
  const inlineList = byDisplay('inline').filter(stayOk)
  const topB = byDisplay('top').find(stayOk)
  const bottomB = byDisplay('bottom').find(stayOk)
  const shown = [...(inline ? inlineList : []), topB, bottomB].filter(Boolean)
  const shownKey = shown.map((b) => b.id).join('|')

  // البانر الظاهر بيتحسب مرة في الجلسة
  useEffect(() => { shown.forEach((b) => addView(b.id)) }, [shownKey])

  // المنبثق: بعد المدة اللي الإدارة حددتها من دخول الصفحة، بانر واحد بس
  const popKey = byDisplay('popup').map((b) => b.id).join('|')
  useEffect(() => {
    if (popupDone.current) return
    const next = byDisplay('popup').find(popupOk)
    if (!next) return
    const t = setTimeout(() => {
      if (popupDone.current || !popupOk(next)) return
      popupDone.current = true
      addView(next.id)
      setPopup(next)
    }, Math.max(1, delay) * 1000)
    return () => clearTimeout(t)
  }, [popKey, delay])

  const close = (b) => { sessAdd(CLOSED_KEY, b.id); if (popup?.id === b.id) setPopup(null); bump((n) => n + 1) }
  const goAndClose = (b) => { close(b); go(b) }

  return (
    <>
      {inline && inlineList.length > 0 && (
        <section className="mt-6 -mx-4 md:mx-0">
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 md:px-0 pb-1">
            {inlineList.map((b) => (
              <div key={b.id} className={`snap-start shrink-0 ${inlineList.length > 1 ? 'w-[88%] sm:w-[60%] lg:w-[42%]' : 'w-full sm:w-[70%] lg:w-[50%]'}`}>
                <BannerCard b={b} compact onClose={() => close(b)} onGo={goAndClose} />
              </div>
            ))}
          </div>
        </section>
      )}

      {(topB || bottomB) && (
        <Portal>
          {topB && (
            <div className="fixed top-[calc(env(safe-area-inset-top,0px)+0.75rem)] inset-x-0 z-[45] flex justify-center px-4 pointer-events-none" dir="rtl">
              <div className="w-full max-w-[340px] pointer-events-auto rise"><BannerCard b={topB} compact onClose={() => close(topB)} onGo={goAndClose} /></div>
            </div>
          )}
          {bottomB && (
            <div className={`fixed ${bottomClass} inset-x-0 z-[45] flex justify-center px-4 pointer-events-none`} dir="rtl">
              <div className="w-full max-w-[340px] pointer-events-auto rise"><BannerCard b={bottomB} compact onClose={() => close(bottomB)} onGo={goAndClose} /></div>
            </div>
          )}
        </Portal>
      )}

      {popup && (
        <Portal>
          <div className="fixed inset-0 z-[58] bg-black/45 backdrop-blur-[2px] flex justify-center items-center px-4"
            style={{ height: 'var(--visual-height, 100dvh)' }} onClick={() => close(popup)} dir="rtl">
            <div className="w-full max-w-lg rise" onClick={(e) => e.stopPropagation()}>
              <BannerCard b={popup} onClose={() => close(popup)} onGo={goAndClose} />
            </div>
          </div>
        </Portal>
      )}
    </>
  )
}
