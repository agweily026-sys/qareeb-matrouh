import React, { useEffect, useState } from 'react'
import { Bike, CheckCircle2, Store } from 'lucide-react'
import { db } from '../lib/db'
import { team } from '../lib/team'
import { Btn, Field, Sheet, ImageUpload } from './ui'
import { normalizePhone, phoneError, VEHICLES, errText, readCrewLink } from '../shared'

const fieldCls = (bad) => `field ${bad ? '!border-red-500 ring-2 ring-red-200' : ''}`
function Err({ text }) {
  if (!text) return null
  return <p className="text-red-600 text-[15px] font-semibold mt-1.5">{text}</p>
}

const PROFILE_KEY = 'qareeb_crew_profile'

/** طلب انضمام الكابتن لمتجر معيّن — بيوصل لصاحب المتجر بس، وهو اللي بيوافق. */
export async function submitCrewRequest(link, { uid, name, phone, vehicle, photo }) {
  const store = await db.getShared('stores', link.store).catch(() => null)
  if (!store) throw { say: 'لينك المتجر مش صحيح، اطلب لينك جديد من صاحب المتجر' }
  try {
    await db.insertShared('captain_requests', {
      store_id: store.id, store_name: store.name || '', store_owner_id: store.owner_id || '', crew_gid: link.crew,
      user_id: uid, name: name || '', phone: normalizePhone(phone), vehicle: vehicle || 'motorcycle', photo: photo || '', status: 'pending',
    }, `${store.id}:${uid}`, { groupId: link.crew, visibleTo: 'creator-and-admin' })
  } catch (e) {
    const t = `${e?.code || ''} ${e?.message || ''}`
    if (/EXIST|DUPLICATE|CONFLICT|23505/i.test(t)) return store
    throw e
  }
  return store
}
export function savedCrewProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || {} } catch { return {} }
}

export default function CaptainJoin() {
  const [link] = useState(() => readCrewLink())
  const [store, setStore] = useState(null)
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', phone: '', password: '', vehicle: 'motorcycle', photo: '' })
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState('')
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrs((p) => ({ ...p, [k]: '', form: '' })) }

  useEffect(() => {
    if (!link) return
    db.getShared('stores', link.store).then((s) => s && setStore(s)).catch(() => {})
  }, [link])

  const submit = async () => {
    const e = {}
    if (f.name.trim().length < 2) e.name = 'اكتب اسمك بالكامل'
    const pErr = phoneError(f.phone)
    if (pErr) e.phone = pErr
    if (link && f.password.length < 6) e.password = 'كلمة السر 6 حروف أو أرقام على الأقل'
    setErrs(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      if (link) {
        // حساب كابتن جديد + طلب انضمام لمتجر صاحب اللينك
        const phone = normalizePhone(f.phone)
        try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ vehicle: f.vehicle, photo: f.photo })) } catch {}
        let res
        try {
          res = await team.signUp({ handle: phone, password: f.password, displayName: f.name.trim(), role: 'captain' })
        } catch (e2) {
          const t = `${e2?.code || ''} ${e2?.message || ''}`
          if (/TAKEN|EXIST|CONFLICT|DUPLICATE/i.test(t)) { setErrs({ phone: 'الرقم ده مسجل قبل كده — ادخل بيه من شاشة الدخول' }); return }
          if (/CLOSED|SIGNUP/i.test(t)) { setErrs({ form: 'التسجيل مقفول دلوقتي، تواصل مع صاحب المتجر' }); return }
          throw e2
        }
        if (res?.pending) { setSent('pending'); return }
        const uid = res?.user?.id
        if (uid) await submitCrewRequest(link, { uid, name: f.name.trim(), phone, vehicle: f.vehicle, photo: f.photo }).catch(() => {})
        setSent('store')
      } else {
        await db.insertShared('captain_requests', {
          name: f.name.trim(), phone: normalizePhone(f.phone), vehicle: f.vehicle, photo: f.photo || '', status: 'pending',
        }, undefined, { groupId: 'key:captain-requests', visibleTo: 'creator-and-admin' })
        setSent('admin')
      }
    } catch (e2) {
      setErrs({ form: errText(e2, 'مقدرناش نبعت الطلب، حاول تاني') })
    } finally { setBusy(false) }
  }

  return (
    <>
      <button type="button" onClick={() => { setSent(''); setOpen(true) }}
        className="min-h-[48px] mx-auto mt-3 px-5 rounded-2xl bg-secondary text-primary font-bold inline-flex items-center gap-2 hover:bg-[#e8ece9]">
        <Bike className="w-5 h-5" />{link ? `سجّل ككابتن ${store?.name ? 'لـ ' + store.name : 'للمتجر'}` : 'كابتن جديد؟ سجّل طلب انضمام'}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={link ? 'تسجيل كابتن للمتجر' : 'تسجيل كابتن'}>
        {sent ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-14 h-14 text-primary mx-auto" />
            <p className="font-display font-extrabold text-[22px] text-primary mt-3">
              {sent === 'store' ? 'طلبك وصل لصاحب المتجر' : sent === 'pending' ? 'حسابك اتعمل' : 'طلبك وصل للإدارة'}
            </p>
            <p className="text-stone-600 mt-2 leading-relaxed">
              {sent === 'store' ? 'أول ما صاحب المتجر يوافق هتشوف طلبات التوصيل بتاعته هنا على طول.'
                : sent === 'pending' ? 'حسابك مستني التفعيل. بعد التفعيل ادخل برقمك وكلمة السر، وطلبك هيروح لصاحب المتجر.'
                : 'الإدارة هتراجع بياناتك وتبعتلك رقم الدخول وكلمة السر عشان تدخل تطبيق الكابتن.'}
            </p>
            <Btn className="w-full mt-5" onClick={() => setOpen(false)}>تمام</Btn>
          </div>
        ) : (
          <div className="space-y-4">
            {link && (
              <div className="rounded-2xl bg-secondary p-3 flex items-center gap-2.5">
                <Store className="w-5 h-5 text-primary shrink-0" />
                <p className="text-[15px] text-stone-700">هتنضم ككابتن خاص لـ <b>{store?.name || 'المتجر'}</b>، وصاحب المتجر هو اللي بيوافق عليك.</p>
              </div>
            )}
            <Field label="الاسم">
              <input className={fieldCls(errs.name)} value={f.name} onChange={set('name')} placeholder="اسمك بالكامل" />
              <Err text={errs.name} />
            </Field>
            <Field label="رقم الموبايل">
              <input className={fieldCls(errs.phone)} value={f.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" />
              <Err text={errs.phone} />
            </Field>
            {link && (
              <Field label="كلمة السر">
                <input className={fieldCls(errs.password)} type="password" value={f.password} onChange={set('password')} placeholder="6 حروف أو أرقام على الأقل" dir="ltr" autoComplete="new-password" />
                <Err text={errs.password} />
              </Field>
            )}
            <div>
              <span className="block font-bold text-[16px] mb-1.5 text-stone-800">وسيلة التوصيل</span>
              <div className="grid grid-cols-3 gap-2">
                {VEHICLES.map((v) => (
                  <button key={v.id} type="button" onClick={() => setF((p) => ({ ...p, vehicle: v.id }))}
                    className={`min-h-[46px] rounded-2xl font-bold text-[15px] transition ${f.vehicle === v.id ? 'bg-primary text-white' : 'bg-white border border-black/10 text-stone-700'}`}>
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            <ImageUpload label="صورتك (اختياري)" value={f.photo} onChange={(url) => setF((p) => ({ ...p, photo: url }))} />
            {errs.form && <p className="text-[16px] font-bold text-red-700 bg-red-50 rounded-xl px-3 py-2">{errs.form}</p>}
            <Btn className="w-full" busy={busy} onClick={submit}>{link ? 'تسجيل وإرسال الطلب للمتجر' : 'إرسال طلب الانضمام'}</Btn>
          </div>
        )}
      </Sheet>
    </>
  )
}
