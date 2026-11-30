import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Loader2, Search } from 'lucide-react'
import { storage } from '../lib/storage'
import { useBrand } from '../shared'

export function Portal({ children }) {
  const el = document.getElementById('app-shell') || document.body
  return createPortal(children, el)
}

export function Spinner({ className = '' }) {
  return <Loader2 className={`animate-spin text-primary ${className}`} />
}

export function PageLoader() {
  return (
    <div className="h-full flex items-center justify-center">
      <Spinner className="w-8 h-8" />
    </div>
  )
}

export function Btn({ variant = 'primary', className = '', busy, children, ...rest }) {
  const v = {
    primary: 'bg-primary text-white hover:brightness-90 shadow-[0_8px_20px_-10px_rgb(var(--color-primary)/0.7)]',
    soft: 'bg-secondary text-primary hover:bg-[#e8ece9]',
    outline: 'border-2 border-primary/20 text-primary bg-white hover:border-primary/50',
    danger: 'bg-red-50 text-red-700 hover:bg-red-100',
    ghost: 'text-primary hover:bg-secondary',
  }[variant]
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={`min-h-[50px] px-5 rounded-2xl font-bold text-[16px] inline-flex items-center justify-center gap-2 transition active:scale-[.98] disabled:opacity-50 disabled:active:scale-100 ${v} ${className}`}
    >
      {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : children}
    </button>
  )
}

// الصور اللي اتحملت قبل كده في الجلسة — بتظهر على طول من غير انتظار
const loadedUrls = new Set()

// الصورة الافتراضية: خلفية رمادية عليها لوجو قريب (أو اسم التطبيق لو مفيش لوجو)
function ImgPlaceholder({ pulse }) {
  const b = useBrand()
  const [logoOk, setLogoOk] = useState(true)
  const name = (b.name || 'قريب').trim()
  const fs = name.length <= 5 ? 26 : name.length <= 8 ? 19 : 14
  return (
    <div className={`absolute inset-0 flex items-center justify-center bg-stone-200 ${pulse ? 'animate-pulse' : ''}`}>
      {b.logo && logoOk ? (
        <img src={b.logo} alt="" onError={() => setLogoOk(false)} className="w-1/2 h-1/2 object-contain opacity-60 grayscale" />
      ) : (
        <svg viewBox="0 0 100 100" className="w-3/4 h-3/4" aria-hidden="true">
          <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize={fs} fontWeight="800" fill="#a8a29e" style={{ fontFamily: 'var(--font-main), Cairo, sans-serif' }}>{name}</text>
        </svg>
      )}
    </div>
  )
}

// عرض صورة بأمان: الصورة الأصلية دايمًا، ولو لسه بتحمل أو مش موجودة أو بايظة
// بتظهر الصورة الافتراضية الرمادية بلوجو قريب.
export function Img({ src, fallbackSrc, alt = '', className = '', eager = false }) {
  const list = useMemo(() => {
    const out = []
    const chain = [src, ...(Array.isArray(fallbackSrc) ? fallbackSrc : [fallbackSrc])]
    for (const u of chain) {
      const v = typeof u === 'string' ? u.trim() : ''
      if (v && !out.includes(v)) out.push(v)
    }
    return out
  }, [src, fallbackSrc])
  const chainKey = list.join('|')
  const initState = () => (!list.length ? 'error' : loadedUrls.has(list[0]) ? 'ok' : 'loading')
  const [step, setStep] = useState(() => ({ i: 0, tick: 0, state: initState() }))
  const url = list[step.i]

  // مصدر جديد => ارجع لأول صورة
  const firstKey = useRef(chainKey)
  useEffect(() => {
    if (firstKey.current === chainKey) return
    firstKey.current = chainKey
    setStep({ i: 0, tick: 0, state: initState() })
  }, [chainKey])

  // الصورة البطيئة بتفضل تحمل لحد ما تخلص (من غير ما نسيبها)، والصورة الافتراضية ظاهرة تحتها
  const onLoad = () => { if (url) loadedUrls.add(url); setStep((s) => ({ ...s, state: 'ok' })) }
  // محاولة تانية سريعة لنفس الصورة، وبعدها البديل، وبعدها الخانة الملوّنة
  const onError = () => setStep((s) => {
    if (s.tick === 0) return { ...s, tick: 1, state: 'loading' }
    if (s.i + 1 < list.length) return { i: s.i + 1, tick: 0, state: 'loading' }
    return { ...s, state: 'error' }
  })

  return (
    <div className={`relative overflow-hidden bg-stone-200 ${className}`}>
      {step.state !== 'ok' && <ImgPlaceholder pulse={step.state === 'loading'} />}
      {url && step.state !== 'error' && (
        <img
          key={`${step.i}-${step.tick}`}
          src={url}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={onLoad}
          onError={onError}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${step.state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  )
}

// تصغير الصورة قبل الرفع: أسرع في التحميل ومساحة أقل
export async function shrinkImage(file, max = 900, quality = 0.78) {
  try {
    if (!file?.type?.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, max / Math.max(bmp.width || 1, bmp.height || 1))
    if (scale >= 1 && file.size < 200 * 1024) { bmp.close?.(); return file }
    const w = Math.max(1, Math.round((bmp.width || 1) * scale))
    const h = Math.max(1, Math.round((bmp.height || 1) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close?.()
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality))
    if (!blob || blob.size >= file.size) return file
    const name = (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } catch { return file }
}

export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <Portal>
      <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center" style={{ height: 'var(--visual-height, 100dvh)' }} onClick={onClose}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full md:max-w-lg bg-white rounded-t-[28px] md:rounded-[28px] flex flex-col rise"
          style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
          dir="rtl"
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
            <h3 className="font-display font-extrabold text-xl text-primary">{title}</h3>
            <button onClick={onClose} className="w-11 h-11 rounded-full bg-secondary flex items-center justify-center" aria-label="إغلاق">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="px-5 pb-5 overflow-y-auto flex-1">{children}</div>
          {footer && <div className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] border-t border-black/5 shrink-0">{footer}</div>}
        </div>
      </div>
    </Portal>
  )
}

export function Confirm({ open, title, text, confirmText = 'تأكيد', danger, onConfirm, onClose, busy }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<div className="flex gap-3"><Btn className="flex-1" variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirmText}</Btn><Btn variant="soft" className="flex-1" onClick={onClose}>رجوع</Btn></div>}>
      <p className="text-[17px] leading-relaxed text-stone-700">{text}</p>
    </Sheet>
  )
}

// خانة بحث موحّدة (الطلبات والأقسام) — بزرار مسح سريع
export function SearchBox({ value, onChange, placeholder = 'ابحث…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-5 h-5 absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
      <input
        type="search"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-[52px] rounded-2xl bg-white border-2 border-black/5 pr-12 pl-11 text-[16px] outline-none focus:border-primary/40 transition"
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} aria-label="مسح البحث"
          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-stone-400 hover:bg-secondary">
          <X className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  )
}

export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="text-center py-14 px-6">
      {Icon && <div className="mx-auto w-20 h-20 rounded-full bg-secondary flex items-center justify-center mb-4"><Icon className="w-9 h-9 text-primary/60" /></div>}
      <p className="font-display font-bold text-xl text-primary">{title}</p>
      {text && <p className="text-stone-500 mt-2 leading-relaxed">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block font-bold text-[16px] mb-1.5 text-stone-800">{label}</span>
      {children}
      {hint && <span className="block text-sm text-stone-500 mt-1">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center justify-between w-full min-h-[52px] gap-3">
      <span className="font-bold text-[16px] text-stone-800 text-right">{label}</span>
      <span className={`relative w-14 h-8 rounded-full transition shrink-0 ${checked ? 'bg-primary' : 'bg-stone-300'}`}>
        <span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-all ${checked ? 'right-7' : 'right-1'}`} />
      </span>
    </button>
  )
}

export function ImageUpload({ value, onChange, label = 'الصورة' }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true); setErr('')
    try {
      const small = await shrinkImage(f)
      const { url } = await storage.upload(small, small.name || f.name || 'image.jpg')
      onChange(url)
    } catch (e2) {
      setErr(e2?.say || 'مقدرناش نرفع الصورة، حاول تاني')
    } finally { setBusy(false) }
  }
  return (
    <div>
      <span className="block font-bold text-[16px] mb-1.5 text-stone-800">{label}</span>
      <div className="flex items-center gap-3">
        <Img src={value} className="w-20 h-20 rounded-2xl shrink-0" />
        <label className="flex-1 min-h-[50px] rounded-2xl border-2 border-dashed border-primary/25 flex items-center justify-center text-primary font-bold cursor-pointer hover:bg-secondary">
          {busy ? <Spinner className="w-5 h-5" /> : value ? 'تغيير الصورة' : 'اختيار صورة'}
          <input type="file" accept="image/*" className="hidden" onChange={pick} disabled={busy} />
        </label>
      </div>
      {err && <p className="text-red-600 text-sm mt-1">{err}</p>}
    </div>
  )
}

// Simple global toast
const toastListeners = new Set()
export function toast(msg) { toastListeners.forEach((l) => l(msg)) }
export function Toaster() {
  const [msg, setMsg] = useState(null)
  useEffect(() => {
    let t
    const l = (m) => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 2800) }
    toastListeners.add(l)
    return () => { toastListeners.delete(l); clearTimeout(t) }
  }, [])
  if (!msg) return null
  return (
    <Portal>
      <div className="fixed top-[calc(env(safe-area-inset-top,0px)+1rem)] inset-x-0 z-[60] flex justify-center px-4 pointer-events-none" dir="rtl">
        <div className="bg-[#17211c] text-white px-5 py-3 rounded-2xl shadow-xl text-[16px] font-semibold rise max-w-md text-center">{msg}</div>
      </div>
    </Portal>
  )
}

export function Brand({ light, small }) {
  const b = useBrand()
  return (
    <div className="text-center">
      {b.logo && <BrandLogo className={`${small ? 'w-16 h-16' : 'w-20 h-20'} mx-auto mb-3`} />}
      <div className={`font-display font-extrabold leading-none ${small ? 'text-3xl' : 'text-5xl'} ${light ? 'text-white' : 'text-primary'}`}>{b.name}</div>
      {b.name_en && <div className={`mt-1 text-sm font-semibold tracking-[0.2em] ${light ? 'text-white/70' : 'text-primary/60'}`}>{b.name_en}</div>}
    </div>
  )
}

// The admin-uploaded logo (renders nothing when none is set)
export function BrandLogo({ className = 'w-10 h-10' }) {
  const b = useBrand()
  if (!b.logo) return null
  return <Img src={b.logo} label={b.name} eager className={`rounded-2xl bg-white shrink-0 ${className}`} />
}
