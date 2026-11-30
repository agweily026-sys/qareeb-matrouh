import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { team } from '../lib/team'
import { Btn, Field, Sheet, toast } from './ui'
import { normalizePhone } from '../shared'

// نافذة دخول العميل — رقم الموبايل وكلمة السر بس، ومفيهاش أي اختيار للكابتن.
// الحساب الجديد بيتعمل من صفحة التسجيل (عميل أو تاجر).
const subs = new Set()
let resolver = null
export function openCustomerLogin() {
  return new Promise((resolve) => {
    resolver = resolve
    subs.forEach((f) => f(true))
  })
}
function finish(result) {
  const r = resolver
  resolver = null
  subs.forEach((f) => f(false))
  r?.(result)
}

const fieldCls = (bad) => `field ${bad ? '!border-red-500 ring-2 ring-red-200' : ''}`

export function CustomerLoginHost() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => { subs.add(setOpen); return () => subs.delete(setOpen) }, [])
  useEffect(() => { if (open) { setErrs({}); setPassword('') } }, [open])

  const submit = async (e) => {
    e?.preventDefault?.()
    const er = {}
    if (!phone.trim()) er.phone = 'اكتب رقم الموبايل'
    if (!password) er.password = 'اكتب كلمة السر'
    setErrs(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      const digits = normalizePhone(phone)
      const r = await team.login({ handle: /^[\d\s+\-\u0660-\u0669\u06f0-\u06f9]+$/.test(phone.trim()) ? digits : phone.trim(), password })
      toast('أهلاً بيك ✓')
      finish(r)
    } catch (e2) {
      const txt = `${e2?.code || ''} ${e2?.message || ''}`
      if (/PENDING|APPROV/i.test(txt)) setErrs({ form: 'حسابك لسه مستني موافقة الإدارة' })
      else if (/DISABLED|SUSPEND/i.test(txt)) setErrs({ form: 'الحساب ده موقوف، كلّم الإدارة' })
      else if (/RATE|TOO_MANY/i.test(txt)) setErrs({ form: 'محاولات كتير، استنى شوية وجرّب تاني' })
      else if (/NETWORK|FETCH|OFFLINE/i.test(txt)) setErrs({ form: 'مفيش اتصال بالإنترنت، جرّب تاني' })
      else setErrs({ password: 'رقم الموبايل أو كلمة السر مش صح' })
    } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={() => finish(null)} title="تسجيل الدخول">
      <form onSubmit={submit} className="space-y-4">
        <Field label="رقم الموبايل">
          <input className={fieldCls(errs.phone)} value={phone} dir="ltr" inputMode="numeric" autoComplete="username" placeholder="01xxxxxxxxx"
            onChange={(e) => { setPhone(e.target.value); setErrs((p) => ({ ...p, phone: '', form: '' })) }} />
          {errs.phone && <p className="text-red-600 text-[15px] font-semibold mt-1.5">{errs.phone}</p>}
        </Field>
        <Field label="كلمة السر">
          <input className={fieldCls(errs.password)} value={password} type="password" autoComplete="current-password" placeholder="••••••"
            onChange={(e) => { setPassword(e.target.value); setErrs((p) => ({ ...p, password: '', form: '' })) }} />
          {errs.password && <p className="text-red-600 text-[15px] font-semibold mt-1.5">{errs.password}</p>}
        </Field>
        {errs.form && <p className="text-[16px] font-bold text-red-700 bg-red-50 rounded-xl px-3 py-2">{errs.form}</p>}
        <Btn type="submit" className="w-full" busy={busy}>دخول</Btn>
        <button type="button" onClick={() => { finish(null); navigate('/signup') }}
          className="w-full min-h-[48px] rounded-2xl bg-secondary text-primary font-bold text-[16px] inline-flex items-center justify-center gap-2 hover:bg-[#e8ece9]">
          <UserPlus className="w-5 h-5" />حساب جديد؟ سجّل دلوقتي
        </button>
        <p className="text-center text-[15px] text-stone-500 leading-relaxed">نسيت كلمة السر؟ كلّم الإدارة وهتظبطلك كلمة سر جديدة.</p>
      </form>
    </Sheet>
  )
}
