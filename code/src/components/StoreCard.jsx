import React from 'react'
import { Link } from 'react-router-dom'
import { Phone, MapPin, Clock, Bike, CalendarClock, Pill } from 'lucide-react'
import { Img } from './ui'
import { km, egp, categoryMode, deliveryType } from '../shared'
import { categoryPhoto, categoryPhotoFallbacks } from '../categoryArt'

export default function StoreCard({ store, category, distance, delay = 0 }) {
  const closed = !store.is_open
  const mode = categoryMode(category)
  return (
    <Link to={`/store/${store.id}`}
      className={`card p-3.5 flex gap-3.5 items-center rise transition hover:-translate-y-0.5 ${closed ? 'opacity-60 grayscale' : ''}`}
      style={{ animationDelay: `${delay}ms` }}>
      <Img
        src={store.logo || categoryPhoto(category)}
        fallbackSrc={store.logo ? categoryPhoto(category) : categoryPhotoFallbacks(category)}
        emoji={store.logo ? undefined : category?.icon}
        label={store.name}
        className="w-[76px] h-[76px] rounded-2xl shrink-0 bg-white"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="font-display font-bold text-[18px] text-[#17211c] truncate">{store.name}</h3>
          {store.is_demo && <span className="shrink-0 text-[13px] font-bold rounded-full px-2.5 py-0.5 bg-amber-100 text-amber-800">تجريبي</span>}
        </div>
        <p className="text-stone-500 text-[16px] truncate">{category ? `${category.icon || ''} ${category.name}` : ''}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[16px]">
          {closed ? (
            <span className="inline-flex items-center gap-1 font-bold text-stone-600"><Clock className="w-4 h-4" />مقفول{store.closed_note ? ` · ${store.closed_note}` : ''}</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-bold text-primary"><span className="w-2 h-2 rounded-full bg-primary" />مفتوح</span>
          )}
          {mode === 'booking' && <span className="inline-flex items-center gap-1 font-bold text-primary"><CalendarClock className="w-4 h-4" />طلب حجز موعد</span>}
          {mode === 'pharmacy' && <span className="inline-flex items-center gap-1 font-bold text-primary"><Pill className="w-4 h-4" />طلب دواء بالروشتة</span>}
          {mode === 'shop' && deliveryType(store) === 'free' && <span className="inline-flex items-center gap-1 font-bold text-primary"><Bike className="w-4 h-4" />توصيل مجاني</span>}
          {mode === 'shop' && deliveryType(store) === 'fixed' && <span className="inline-flex items-center gap-1 text-stone-500"><Bike className="w-4 h-4" />توصيل {egp(store.delivery_fee)}</span>}
          {mode === 'shop' && deliveryType(store) === 'distance' && <span className="inline-flex items-center gap-1 text-stone-500"><Bike className="w-4 h-4" />توصيل حسب المسافة</span>}
          {distance != null && <span className="inline-flex items-center gap-1 text-stone-500"><MapPin className="w-4 h-4" />{km(distance)}</span>}
          {store.phone && <span className="inline-flex items-center gap-1 text-stone-500" dir="ltr"><Phone className="w-3.5 h-3.5" />{store.phone}</span>}
        </div>
        {mode === 'booking' && (
          <span className="mt-2 inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-secondary text-primary font-bold text-[15px]">
            <CalendarClock className="w-4 h-4" />طلب حجز موعد
          </span>
        )}
      </div>
    </Link>
  )
}
