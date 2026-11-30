import React, { useEffect, useRef, useState } from 'react'
import { Bell, BellRing, Volume2, VolumeX, Smartphone, Star, X } from 'lucide-react'
import { push } from '../lib/push'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { Portal, Sheet, Btn, Toggle, Field, toast } from './ui'
import { fmtDate, errText, getGids } from '../shared'
import { playAlert, useSoundOn, setSoundOn, useSeen, markSeen, setRated } from '../notify'

const ts = (d) => { const n = new Date(d).getTime(); return Number.isFinite(n) ? n : 0 }

// إشعارات الشخص الحالي من قاعدة البيانات (كل دور بيشوف إشعاراته بس)
export function useMyNotes(filters, enabled = true) {
  const { data, loading } = useLiveShared('notifications', {
    filters: enabled ? filters : { to_user: '__none__' }, order: '-createdAt', limit: 60,
  })
  return { items: enabled ? data : [], ready: !loading }
}

/**
 * مركز الإشعارات: عدد غير المقروء + قايمة + بانر فوق + صوت لما إشعار جديد يوصل.
 * items: [{ id, title, body, createdAt, url? }]
 */
export function useNotificationHub({ items, ready, seenKey, onOpenItem, soundControl = true, forceSound = false }) {
  const [open, setOpen] = useState(false)
  const [banner, setBanner] = useState(null)
  const known = useRef(null)
  const seen = useSeen(seenKey)
  const unread = items.filter((i) => ts(i.createdAt) > seen).length

  useEffect(() => {
    if (!ready) return
    if (known.current === null) { known.current = new Set(items.map((i) => i.id)); return }
    // بس اللي وصل دلوقتي (مش إشعارات قديمة اتحمّلت متأخر)
    const fresh = items.filter((i) => !known.current.has(i.id) && Date.now() - ts(i.createdAt) < 3 * 60 * 1000)
    items.forEach((i) => known.current.add(i.id))
    if (!fresh.length) return
    playAlert(forceSound)
    setBanner(fresh[0])
  }, [items, ready])

  useEffect(() => {
    if (!banner) return
    const t = setTimeout(() => setBanner(null), 6000)
    return () => clearTimeout(t)
  }, [banner])

  const openSheet = () => { setOpen(true); markSeen(seenKey) }
  const choose = (i) => { setOpen(false); setBanner(null); onOpenItem?.(i) }

  const ui = (
    <>
      {banner && (
        <Portal>
          <div className="fixed top-[calc(env(safe-area-inset-top,0px)+0.75rem)] inset-x-0 z-[55] flex justify-center px-3" dir="rtl">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.35)] border border-black/5 p-3 flex items-start gap-3 rise">
              <button onClick={() => choose(banner)} className="flex-1 min-w-0 flex items-start gap-3 text-right">
                <span className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0"><BellRing className="w-5 h-5" /></span>
                <span className="min-w-0">
                  <span className="block font-extrabold text-[17px] text-primary">{banner.title}</span>
                  <span className="block text-[15px] text-stone-600 break-words">{banner.body}</span>
                </span>
              </button>
              <button onClick={() => setBanner(null)} className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0" aria-label="إغلاق"><X className="w-4 h-4" /></button>
            </div>
          </div>
        </Portal>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="الإشعارات">
        <div className="space-y-3">
          <div className="rounded-2xl bg-secondary p-3 space-y-1">
            {soundControl && <SoundToggle compact />}
            <PushEnable />
          </div>
          {items.length === 0 ? (
            <div className="text-center py-10">
              <Bell className="w-10 h-10 text-primary/40 mx-auto" />
              <p className="font-bold text-primary mt-2">لسه مفيش إشعارات</p>
            </div>
          ) : items.map((i) => {
            const isNew = ts(i.createdAt) > seen
            return (
              <button key={i.id} onClick={() => choose(i)} className={`w-full text-right card p-3.5 flex gap-3 ${isNew ? 'ring-2 ring-primary/40' : ''}`}>
                <span className={`w-2.5 h-2.5 rounded-full mt-2 shrink-0 ${isNew ? 'bg-primary' : 'bg-stone-300'}`} />
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-[17px]">{i.title}</span>
                  <span className="block text-[15px] text-stone-600 break-words">{i.body}</span>
                  <span className="block text-[13px] text-stone-400 mt-0.5">{fmtDate(i.createdAt)}</span>
                </span>
              </button>
            )
          })}
        </div>
      </Sheet>
    </>
  )
  return { unread, openSheet, ui }
}

export function BellButton({ unread, onClick, tone = 'light', className = '' }) {
  const styles = tone === 'onPrimary' ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-secondary hover:bg-[#e8ece9] text-primary'
  return (
    <button onClick={onClick} className={`relative w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${styles} ${className}`} aria-label="الإشعارات" title="الإشعارات">
      <Bell className="w-5 h-5" />
      {unread > 0 && (
        <span className="absolute -top-1.5 -left-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">{unread > 99 ? '99+' : unread}</span>
      )}
    </button>
  )
}

// زرار تشغيل / إيقاف صوت الإشعارات
export function SoundToggle({ compact }) {
  const on = useSoundOn()
  const flip = (v) => { setSoundOn(v); if (v) playAlert(true) }
  const toggle = <Toggle checked={on} onChange={flip} label={<span className="inline-flex items-center gap-2">{on ? <Volume2 className="w-5 h-5 text-primary" /> : <VolumeX className="w-5 h-5 text-stone-400" />}صوت الإشعارات</span>} />
  if (compact) return toggle
  return (
    <div className="card p-4">
      {toggle}
      <p className="text-stone-500 text-[15px] leading-relaxed">بيتحكم في صوت التنبيه جوه التطبيق على الجهاز ده.</p>
    </div>
  )
}

// تفعيل إشعارات الموبايل (لازم ضغطة من الشخص)
export function PushEnable() {
  const [state, setState] = useState(() => push.getPermission())
  const [busy, setBusy] = useState(false)
  const d = push.diagnose()
  if (state === 'granted') return <p className="text-[15px] font-bold text-primary flex items-center gap-2 min-h-[40px]"><Smartphone className="w-5 h-5" />إشعارات الموبايل شغالة</p>
  const enable = async () => {
    if (!d.canSchedule) return toast(d.hint || 'إشعارات الموبايل مش متاحة هنا')
    setBusy(true)
    try {
      const p = await push.requestPermission()
      setState(p)
      if (p === 'granted') { await push.subscribe(); toast('تم تفعيل إشعارات الموبايل ✓') }
      else toast('الإشعارات مقفولة من إعدادات الموبايل')
    } catch { toast('مقدرناش نفعّل الإشعارات، حاول تاني') } finally { setBusy(false) }
  }
  return (
    <div>
      <Btn variant="outline" className="w-full !min-h-[46px]" busy={busy} onClick={enable}><Smartphone className="w-5 h-5" />تفعيل إشعارات الموبايل</Btn>
      {!d.canSchedule && d.hint && <p className="text-stone-500 text-[14px] mt-1 leading-relaxed">{d.hint}</p>}
    </div>
  )
}

// ===== التقييم =====
export function Stars({ value, onChange, size = 'w-10 h-10' }) {
  return (
    <div className="flex justify-center gap-1.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange?.(n)} className="p-1" aria-label={`${n} نجوم`}>
          <Star className={`${size} transition ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
        </button>
      ))}
    </div>
  )
}

/**
 * شاشة التقييم. side: 'customer' (العميل بيقيّم الكابتن) أو 'captain' (الكابتن بيقيّم العميل)
 */
export function RatingSheet({ open, onClose, side, order, fromId, toId }) {
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setStars(0); setComment('') } }, [open])
  if (!order) return null
  const orderId = order.order_id || order.id
  const key = `${orderId}:${side}`
  const send = async () => {
    if (!stars) return toast('اختار عدد النجوم الأول')
    if (!toId) return toast('مقدرناش نلاقي الحساب اللي هتقيّمه')
    setBusy(true)
    try {
      const gids = await getGids()
      await db.insertShared('ratings', {
        order_id: orderId, order_no: order.order_no || '', store_name: order.store_name || '',
        from_id: fromId, from_role: side, to_id: toId, to_role: side === 'customer' ? 'captain' : 'customer',
        stars, comment: side === 'customer' ? comment.trim() : '',
      }, key, { groupId: side === 'customer' ? gids.team : gids.users, visibleTo: 'user:' + toId })
      setRated(key)
      toast('شكرًا على تقييمك ✓')
      onClose()
    } catch (e) {
      if (e?.status === 409 || e?.code === 'CONFLICT' || e?.code === 'ALREADY_EXISTS') { setRated(key); toast('انت قيّمت الطلب ده قبل كده'); onClose() }
      else toast(errText(e))
    } finally { setBusy(false) }
  }
  return (
    <Sheet open={open} onClose={onClose} title={side === 'customer' ? 'قيّم الكابتن' : 'قيّم العميل'}
      footer={<div className="flex gap-3"><Btn className="flex-1" busy={busy} onClick={send}>إرسال التقييم</Btn><Btn variant="soft" className="flex-1" onClick={onClose}>بعدين</Btn></div>}>
      <div className="text-center">
        <p className="text-stone-500">طلب #{order.order_no} · {order.store_name}</p>
        <p className="font-display font-extrabold text-[22px] text-primary mt-1">
          {side === 'customer' ? `إيه رأيك في الكابتن${order.captain_name ? ' ' + order.captain_name : ''}؟` : `إيه رأيك في العميل${order.customer_name ? ' ' + order.customer_name : ''}؟`}
        </p>
        <div className="mt-4"><Stars value={stars} onChange={setStars} /></div>
      </div>
      {side === 'customer' && (
        <div className="mt-5">
          <Field label="تعليق (اختياري)">
            <textarea className="field min-h-[80px]" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} />
          </Field>
        </div>
      )}
    </Sheet>
  )
}

// متوسط التقييم اللي اتكتب عن الشخص ده
export function useMyRating(uid) {
  const { data } = useLiveShared('ratings', { filters: { to_id: uid || '__none__' }, order: '-createdAt', limit: 30 })
  const [sum, setSum] = useState({ avg: 0, count: 0 })
  useEffect(() => {
    if (!uid) return
    Promise.all([db.avgShared('ratings', 'stars', { to_id: uid }), db.countShared('ratings', { to_id: uid })])
      .then(([avg, count]) => setSum({ avg: Number(avg) || 0, count: Number(count) || 0 }))
      .catch(() => {})
  }, [uid, data.length])
  return { ...sum, recent: data }
}

export function RatingBadge({ avg, count, tone = 'light' }) {
  return (
    <span className={`inline-flex items-center gap-1 font-bold text-[15px] rounded-full px-2.5 py-0.5 ${tone === 'onPrimary' ? 'bg-white/15 text-white' : 'bg-amber-50 text-amber-800'}`}>
      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
      {count ? `${avg.toFixed(1)} (${count})` : 'لسه مفيش تقييم'}
    </span>
  )
}
