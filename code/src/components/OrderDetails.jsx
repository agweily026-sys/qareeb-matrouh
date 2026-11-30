import React, { useRef } from 'react'
import { Copy, Printer, Phone, MapPin } from 'lucide-react'
import { print } from '../lib/print'
import { Btn, Sheet, toast } from './ui'
import { egp, orderStatusLabel, brandName } from '../shared'

const fullDate = (d) => {
  try { return new Date(d).toLocaleString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) } catch { return '' }
}
const mapLink = (o) => (o.lat != null && o.lng != null ? `https://maps.google.com/?q=${o.lat},${o.lng}` : '')
const feeText = (o) => (Number(o.delivery_fee) === 0 ? 'مجانًا' : egp(o.delivery_fee))

// نص الطلب كامل للنسخ
export function orderText(o) {
  const lines = [
    `طلب رقم #${o.order_no}`,
    `التاريخ: ${fullDate(o.createdAt)}`,
    `الحالة: ${orderStatusLabel(o)}`,
    '',
    `المتجر: ${o.store_name || ''}`,
    o.store_phone ? `تليفون المتجر: ${o.store_phone}` : '',
    o.store_address ? `عنوان المتجر: ${o.store_address}` : '',
    '',
    `العميل: ${o.customer_name || ''}`,
    o.customer_phone ? `تليفون العميل: ${o.customer_phone}` : '',
    `الحي: ${[o.district_name, o.zone_name].filter(Boolean).join(' — ')}`,
    `العنوان: ${o.address || ''}`,
    mapLink(o) ? `الموقع على الخريطة: ${mapLink(o)}` : '',
    o.notes ? `ملاحظات: ${o.notes}` : '',
    '',
    'الأصناف:',
    ...(o.items || []).map((i) => `- ${i.qty} × ${i.name} = ${egp(i.price * i.qty)}`),
    '',
    `سعر الطلب: ${egp(o.subtotal)}`,
    `رسوم التوصيل: ${feeText(o)}`,
    `الإجمالي: ${egp(o.total)}`,
    'الدفع: كاش عند الاستلام',
    o.captain_name ? `\nالكابتن: ${o.captain_name}${o.captain_phone ? ` (${o.captain_phone})` : ''}` : '',
  ]
  return lines.filter((l, idx, arr) => l !== '' || (arr[idx - 1] !== '' && idx > 0)).join('\n').trim()
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch { return false }
  }
}

function Row({ k, v, ltr }) {
  if (v === undefined || v === null || v === '') return null
  return (
    <div className="flex justify-between gap-3 py-1">
      <span className="text-stone-500 shrink-0">{k}</span>
      <span className="font-semibold text-left break-words min-w-0" dir={ltr ? 'ltr' : undefined}>{v}</span>
    </div>
  )
}

// ورقة الطلب الكاملة: نسخ + طباعة
export default function OrderDetailsSheet({ order, onClose, children }) {
  const ref = useRef(null)
  const o = order
  const copy = async () => {
    const ok = await copyText(orderText(o))
    toast(ok ? 'تم نسخ تفاصيل الطلب ✓' : 'مقدرناش ننسخ، حاول تاني')
  }
  const doPrint = () => {
    try { print.printElement(ref, { title: `طلب #${o?.order_no || ''}` }) } catch { toast('مقدرناش نفتح الطباعة') }
  }
  return (
    <Sheet open={!!o} onClose={onClose} title={o ? `تفاصيل الطلب #${o.order_no}` : ''}
      footer={o && (
        <div className="flex gap-3">
          <Btn variant="soft" className="flex-1" onClick={copy}><Copy className="w-5 h-5" />نسخ</Btn>
          <Btn className="flex-1" onClick={doPrint}><Printer className="w-5 h-5" />طباعة</Btn>
        </div>
      )}>
      {o && (
        <>
          <div ref={ref} dir="rtl" className="bg-white text-[16px] text-stone-900">
            <div className="text-center border-b border-dashed border-black/20 pb-3 mb-2">
              <p className="font-display font-extrabold text-[24px] text-primary">{brandName()}</p>
              <p className="font-bold text-[18px]">طلب رقم #{o.order_no}</p>
              <p className="text-stone-500">{fullDate(o.createdAt)}</p>
              <p className="mt-1 font-bold">{orderStatusLabel(o)}</p>
            </div>

            <p className="font-bold text-primary mt-3">المتجر</p>
            <Row k="الاسم" v={o.store_name} />
            <Row k="التليفون" v={o.store_phone} ltr />
            <Row k="العنوان" v={o.store_address} />

            <p className="font-bold text-primary mt-3">العميل</p>
            <Row k="الاسم" v={o.customer_name} />
            <Row k="التليفون" v={o.customer_phone} ltr />
            <Row k="الحي" v={[o.district_name, o.zone_name].filter(Boolean).join(' — ')} />
            <Row k="العنوان" v={o.address} />
            <Row k="ملاحظات" v={o.notes} />

            <p className="font-bold text-primary mt-3">الأصناف</p>
            <div className="border-y border-dashed border-black/20 py-2 mt-1 space-y-1">
              {(o.items || []).map((i, idx) => (
                <div key={i.id || idx} className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{i.qty} × {i.name} <span className="text-stone-500">({egp(i.price)})</span></span>
                  <span className="shrink-0 font-semibold">{egp(i.price * i.qty)}</span>
                </div>
              ))}
            </div>
            <Row k="سعر الطلب" v={egp(o.subtotal)} />
            <Row k="رسوم التوصيل" v={feeText(o)} />
            <div className="flex justify-between gap-3 py-1.5 font-extrabold text-[19px] text-primary border-t border-black/10 mt-1">
              <span>الإجمالي</span><span>{egp(o.total)}</span>
            </div>
            <Row k="الدفع" v="كاش عند الاستلام" />
            {o.captain_name && (
              <>
                <p className="font-bold text-primary mt-3">الكابتن</p>
                <Row k="الاسم" v={o.captain_name} />
                <Row k="التليفون" v={o.captain_phone} ltr />
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            {o.customer_phone && <a href={`tel:${o.customer_phone}`} className="min-h-[44px] px-4 rounded-2xl bg-secondary text-primary font-bold inline-flex items-center gap-1.5"><Phone className="w-4 h-4" />اتصل بالعميل</a>}
            {mapLink(o) && <a href={mapLink(o)} target="_blank" rel="noreferrer" className="min-h-[44px] px-4 rounded-2xl bg-secondary text-primary font-bold inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" />مكان العميل</a>}
          </div>
          {children}
        </>
      )}
    </Sheet>
  )
}
