import { useSyncExternalStore } from 'react'
import { db } from './lib/db'
import { push } from './lib/push'
import { getGids } from './shared'

// ===== نصوص الإشعارات =====
export const NOTE = {
  newOrderAdmin: 'طلب جديد',
  newOrderMerchant: 'عندك طلب جديد - جهزه',
  preparingCustomer: 'طلبك جاري تجهيزه',
  preparingStaff: 'المتجر استلم الطلب وبيجهزه',
  readyCustomer: 'طلبك جاهز وبينتظر الكابتن',
  readyCaptain: 'الطلب جاهز في المتجر — روح استلمه',
  readyStaff: 'المتجر جهّز الطلب وبينتظر الكابتن',
  pickedUp: 'الكابتن استلم الطلب وفي الطريق ليك',
  arrived: 'الكابتن وصل عندك',
  confirmAsk: 'أكد استلام طلبك',
}

// رقم الطلب + اسم المتجر + الحالة
export const noteBody = (o, status) => `طلب #${o.order_no || ''} · ${o.store_name || ''} · الحالة: ${status}`

const URL_OF = { customer: (o) => `#/orders/${o.order_id || o.id}`, merchant: () => '#/merchant', admin: () => '#/admin', captain: () => '#/captain' }

/**
 * يبعت إشعار جوه التطبيق (صف في notifications بيشوفه صاحبه بس) + إشعار على الموبايل.
 * notes: [{ role: 'customer'|'merchant'|'admin', userId?, title, status, kind }]
 * إشعارات الإدارة بتوصل الموبايل من السيرفر لحظة ما الصف يتكتب.
 * أي فشل هنا مابيوقفش الطلب نفسه.
 */
export async function sendNotes(order, fromId, notes) {
  try {
    const gids = await getGids()
    const orderId = order.order_id || order.id
    await Promise.allSettled(notes.map(async (n) => {
      if (n.role !== 'admin' && !n.userId) return
      const body = noteBody(order, n.status)
      const url = URL_OF[n.role](order)
      const row = {
        to_role: n.role, to_user: n.role === 'admin' ? '' : n.userId, from_id: fromId,
        title: n.title, body, order_id: orderId, order_no: order.order_no || '', store_name: order.store_name || '',
        status_label: n.status, url: url.replace(/^#/, ''), kind: n.kind || '',
      }
      const id = `${orderId}:${n.kind || n.title}:${n.role}`
      await db.insertShared('notifications', row, id, {
        groupId: gids.users,
        visibleTo: n.role === 'admin' ? 'creator-and-admin' : 'user:' + n.userId,
      }).catch(() => {})
      if (n.role !== 'admin') {
        await push.send(n.userId, { title: n.title, body, url, sound: 'bell' }).catch(() => {})
      }
    }))
  } catch { /* الإشعار مابيوقفش الطلب */ }
}

// ===== صوت التنبيه (جوه التطبيق) — تشغيل / إيقاف من الإعدادات، على الجهاز ده =====
const SOUND_KEY = 'qareeb_notif_sound'
let soundOn = (() => { try { return localStorage.getItem(SOUND_KEY) !== '0' } catch { return true } })()
const soundSubs = new Set()
export function setSoundOn(v) {
  soundOn = !!v
  try { localStorage.setItem(SOUND_KEY, v ? '1' : '0') } catch {}
  soundSubs.forEach((f) => f())
}
export function useSoundOn() {
  return useSyncExternalStore((cb) => { soundSubs.add(cb); return () => soundSubs.delete(cb) }, () => soundOn)
}

let ctx = null
function audioCtx() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  } catch { return null }
}
// المتصفح بيسمح بالصوت بعد أول لمسة — بنجهّزه من بدري
if (typeof window !== 'undefined') {
  const unlock = () => { audioCtx(); window.removeEventListener('pointerdown', unlock) }
  window.addEventListener('pointerdown', unlock)
}

export function playAlert(force = false) {
  if (!soundOn && !force) return
  const c = audioCtx()
  if (!c) return
  const t = c.currentTime
  const tones = [[880, 0], [1175, 0.18], [1568, 0.36]]
  for (const [f, d] of tones) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t + d)
    g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32)
    o.connect(g).connect(c.destination)
    o.start(t + d)
    o.stop(t + d + 0.35)
  }
  try { navigator.vibrate?.([120, 60, 120]) } catch {}
}

// ===== آخر مرة الشخص فتح الإشعارات (على الجهاز) =====
const seenSubs = new Set()
export function getSeen(key) { try { return Number(localStorage.getItem('qareeb_seen_' + key)) || 0 } catch { return 0 } }
export function markSeen(key) {
  try { localStorage.setItem('qareeb_seen_' + key, String(Date.now())) } catch {}
  seenSubs.forEach((f) => f())
}
export function useSeen(key) {
  return useSyncExternalStore((cb) => { seenSubs.add(cb); return () => seenSubs.delete(cb) }, () => getSeen(key))
}

// ===== التقييم: بنفتكر على الجهاز إن الطلب اتقيّم عشان مانسألش تاني =====
export function isRated(key) { try { return localStorage.getItem('qareeb_rated_' + key) === '1' } catch { return false } }
export function setRated(key) { try { localStorage.setItem('qareeb_rated_' + key, '1') } catch {} }
