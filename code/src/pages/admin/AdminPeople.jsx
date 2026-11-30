import React, { useEffect, useState, useCallback } from 'react'
import { RefreshCw, UserCheck, Users, Settings2, KeyRound, UserX, UserCog, Copy, Trash2, Phone } from 'lucide-react'
import { team } from '../../lib/team'
import { Btn, Empty, PageLoader, Sheet, toast } from '../../components/ui'
import { errText, fmtDate, USER_ROLES, TEAM_ROLES } from '../../shared'

const ROLE_LABEL = { customer: 'عميل', merchant: 'صاحب متجر', captain: 'كابتن' }

export function AdminApprovals() {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => team.listPending({ list: 'users' }).then(setList).catch((e) => { setList([]); toast(errText(e)) }), [])
  useEffect(() => { load() }, [load])

  const approve = async (req) => {
    setBusy(req.userId)
    try {
      const role = req.role || 'customer'
      if (role === 'captain') await team.approveMember(req.userId, 'captain', 'team')
      else await team.approveMember(req.userId, role, 'users')
      toast('تمت الموافقة ✓'); load()
    } catch (e) { toast(errText(e)) } finally { setBusy('') }
  }
  const reject = async (req) => {
    setBusy(req.userId)
    try { await team.rejectMember(req.userId); toast('تم الرفض'); load() } catch (e) { toast(errText(e)) } finally { setBusy('') }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="font-display font-extrabold text-[26px] text-primary">طلبات التسجيل</h1>
        <Btn variant="soft" onClick={load}><RefreshCw className="w-5 h-5" />تحديث</Btn>
      </div>
      <p className="text-stone-500 mb-4">أي عميل أو صاحب متجر أو كابتن بيسجّل، بيستنى موافقتك هنا قبل ما يقدر يدخل.</p>
      {list === null ? <PageLoader /> : list.length === 0 ? <Empty icon={UserCheck} title="مفيش طلبات مستنية" /> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map((r) => (
            <div key={r.userId} className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[18px] truncate">{r.displayName || r.handle}</p>
                  <p className="text-stone-500" dir="ltr">{r.handle}</p>
                </div>
                <span className="shrink-0 text-[16px] font-bold rounded-full px-3 py-1 bg-white text-primary">{ROLE_LABEL[r.role] || r.role || 'عميل'}</span>
              </div>
              {r.requestedAt && <p className="text-stone-400 text-[16px] mt-1">{fmtDate(r.requestedAt)}</p>}
              <div className="flex gap-2 mt-3">
                <Btn className="flex-1" busy={busy === r.userId} onClick={() => approve(r)}>موافقة</Btn>
                <Btn variant="danger" className="flex-1" disabled={busy === r.userId} onClick={() => reject(r)}>رفض</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminPeople() {
  const [tab, setTab] = useState('customer')
  const [users, setUsers] = useState(null)
  const [crew, setCrew] = useState(null)
  const [busy, setBusy] = useState('')
  const [manage, setManage] = useState(null)
  const load = useCallback(() => {
    team.listMembers({ list: 'users' }).then(setUsers).catch(() => setUsers([]))
    team.listMembers().then(setCrew).catch(() => setCrew([]))
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (id, fn, msg) => {
    setBusy(id)
    try { await fn(); toast(msg); load() } catch (e) { toast(errText(e)) } finally { setBusy('') }
  }

  const loading = users === null || crew === null
  const customers = (users || []).filter((m) => (m.role || m.disabledRole) === 'customer')
  const merchants = (users || []).filter((m) => (m.role || m.disabledRole) === 'merchant')
  // Captains: on the delivery team; anyone approved on the users list as captain still needs activating.
  const captains = (crew || []).filter((m) => (m.role || m.disabledRole) === 'captain')
  const waitingCaptains = (users || []).filter((m) => m.role === 'captain')
  const rows = tab === 'customer' ? customers : tab === 'merchant' ? merchants : captains

  const tabs = [
    { id: 'customer', label: 'العملاء', n: customers.length },
    { id: 'merchant', label: 'أصحاب المتاجر', n: merchants.length },
    { id: 'captain', label: 'الكباتن', n: captains.length },
  ]

  const liveManage = manage ? [...(crew || []), ...(users || [])].find((m) => m.userId === manage.userId) || manage : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="font-display font-extrabold text-[26px] text-primary">العملاء والكباتن</h1>
        <div className="flex gap-2">
          <Btn variant="soft" onClick={load}><RefreshCw className="w-5 h-5" /></Btn>
          <Btn variant="outline" onClick={() => team.openAdmin({ roles: TEAM_ROLES, userRoles: USER_ROLES }).then(load)}><Settings2 className="w-5 h-5" />إدارة الحسابات</Btn>
        </div>
      </div>
      <div className="flex gap-2 mb-4 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 min-h-[44px] px-4 rounded-full font-bold ${tab === t.id ? 'bg-primary text-white' : 'bg-secondary text-primary'}`}>{t.label} ({t.n})</button>
        ))}
      </div>

      {tab === 'captain' && waitingCaptains.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-4 mb-4">
          <p className="font-bold text-amber-900 mb-2">كباتن متوافق عليهم بس محتاجين تفعيل:</p>
          {waitingCaptains.map((m) => (
            <div key={m.userId} className="flex items-center justify-between gap-2 py-1">
              <span className="min-w-0 truncate">{m.displayName || m.handle} <span dir="ltr" className="text-stone-500">{m.handle}</span></span>
              <Btn className="!min-h-[42px] shrink-0" busy={busy === m.userId} onClick={() => run(m.userId, () => team.moveToList(m.userId, 'team', 'captain'), 'تم تفعيل الكابتن ✓')}>تفعيل</Btn>
            </div>
          ))}
        </div>
      )}

      {loading ? <PageLoader /> : rows.length === 0 ? <Empty icon={Users} title="مفيش حد هنا لسه" /> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {rows.map((m) => {
            const disabled = m.status === 'disabled'
            return (
              <div key={m.userId} className={`card p-4 flex items-center gap-3 ${disabled ? 'opacity-60' : ''}`}>
                <span className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg shrink-0">{(m.displayName || m.handle || '؟').slice(0, 1)}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[17px] truncate">{m.displayName || m.handle}</p>
                  <a href={`tel:${m.handle}`} className="text-stone-500" dir="ltr">{m.handle}</a>
                  {disabled && <p className="text-red-600 text-[15px] font-bold">موقوف</p>}
                </div>
                <button onClick={() => setManage(m)} className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shrink-0" aria-label="إدارة الحساب"><UserCog className="w-5 h-5 text-primary" /></button>
              </div>
            )
          })}
        </div>
      )}

      <Sheet open={!!liveManage} onClose={() => setManage(null)} title="إدارة الحساب">
        {liveManage && <ManagePerson member={liveManage} busy={busy} run={run} onDone={() => setManage(null)} onReload={load} />}
      </Sheet>
    </div>
  )
}

function ManagePerson({ member, busy, run, onDone, onReload }) {
  const [temp, setTemp] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const disabled = member.status === 'disabled'
  const field = busy === member.userId

  const resetPassword = async () => {
    try {
      const r = await team.resetPassword(member.userId)
      setTemp(r.tempPassword || '')
      toast('اتعملت كلمة سر جديدة ✓')
      onReload()
    } catch (e) { toast(errText(e)) }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(temp); toast('اتنقلت ✓') } catch { toast('انسخها بإيدك') }
  }

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <p className="font-bold text-[19px]">{member.displayName || member.handle}</p>
        <a href={`tel:${member.handle}`} className="text-stone-500 inline-flex items-center gap-1.5 mt-1" dir="ltr"><Phone className="w-4 h-4" />{member.handle}</a>
        <p className="text-stone-500 text-[15px] mt-2">
          {disabled ? 'الحساب موقوف — مش بيقدر يدخل.' : 'الحساب شغال.'}
        </p>
        <p className="text-stone-400 text-[14px] mt-1 leading-relaxed">رقم التليفون هو اسم الدخول نفسه، ومينفعش يتغيّر من هنا. لو نسيت كلمة السر، اعمل واحدة جديدة وابعتله هي.</p>
      </div>

      {temp && (
        <div className="rounded-2xl bg-primary/10 p-4">
          <p className="font-bold text-primary mb-1">كلمة السر الجديدة (تظهر مرة واحدة):</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 break-all bg-white rounded-xl px-3 py-2 font-mono text-[17px]" dir="ltr">{temp}</code>
            <Btn variant="soft" className="!min-h-[44px] !px-3 shrink-0" onClick={copy}><Copy className="w-4 h-4" />نسخ</Btn>
          </div>
          <p className="text-stone-600 text-[15px] mt-2">ابعت الكلمة دي لصاحب الحساب، وخلّيه يغيّرها بعد ما يدخل.</p>
        </div>
      )}

      <Btn variant="soft" className="w-full" disabled={field} onClick={resetPassword}><KeyRound className="w-5 h-5" />إعادة تعيين كلمة السر</Btn>

      <Btn variant={disabled ? 'primary' : 'danger'} className="w-full" busy={field}
        onClick={() => run(member.userId, () => (disabled ? team.enableMember(member.userId) : team.disableMember(member.userId)), disabled ? 'تم التفعيل ✓' : 'تم الإيقاف')}>
        <UserX className="w-5 h-5" />{disabled ? 'إعادة تشغيل الحساب' : 'إيقاف الحساب مؤقتًا'}
      </Btn>

      {!confirmDel ? (
        <Btn variant="ghost" className="w-full !text-red-600" onClick={() => setConfirmDel(true)}><Trash2 className="w-5 h-5" />حذف الحساب نهائيًا</Btn>
      ) : (
        <div className="rounded-2xl bg-red-50 p-4">
          <p className="font-bold text-red-800 mb-3">الحذف نهائي ومش ممكن ترجع الحساب. متاجر وطلبات الشخص هتفضل زي ما هي، بس مش هيقدر يدخل تاني. متأكد؟</p>
          <div className="flex gap-2">
            <Btn variant="danger" className="flex-1" busy={field}
              onClick={async () => {
                try { await team.deleteMember(member.userId); toast('اتحذف الحساب'); setConfirmDel(false); onReload(); onDone() }
                catch (e) { toast(errText(e)) }
              }}>تأكيد الحذف</Btn>
            <Btn variant="soft" className="flex-1" onClick={() => setConfirmDel(false)}>إلغاء</Btn>
          </div>
        </div>
      )}

      <Btn variant="outline" className="w-full" onClick={onDone}>رجوع</Btn>
    </div>
  )
}
