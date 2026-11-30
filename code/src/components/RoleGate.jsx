import React from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, ShieldAlert, ShieldCheck } from 'lucide-react'
import TeamLogin from './TeamLogin'
import { team } from '../lib/team'
import { Btn, Brand, PageLoader } from './ui'
import { useMe, USER_ROLES } from '../shared'

// Sign-in gate for the merchant / captain apps: only the matching role gets in.
export default function RoleGate({ appName, subtitle, role, roleLabel, extra = null, children }) {
  const me = useMe()
  const navigate = useNavigate()
  const privacy = (
    <button type="button" onClick={() => navigate(`/${role}/privacy`)} className="min-h-[44px] mx-auto mt-3 inline-flex items-center gap-1.5 text-primary font-bold underline underline-offset-4">
      <ShieldCheck className="w-4 h-4" />سياسة الخصوصية
    </button>
  )
  if (me.loading) return <PageLoader />
  if (!me.user) {
    return (
      <TeamLogin
        fullScreen
        appName={appName}
        ownerSignIn={false}
        userRoles={USER_ROLES}
        bgClassName="bg-white"
        brand={<div className="mb-2"><Brand small /><p className="text-center text-stone-500 mt-2">{subtitle}</p><div className="flex justify-center">{privacy}</div>{extra && <div className="flex justify-center">{extra}</div>}</div>}
        onSignedIn={() => {}}
      />
    )
  }
  if (me.member?.role !== role) {
    return (
      <div className="h-full overflow-y-auto flex items-center justify-center p-6 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)]">
        <div className="max-w-sm w-full text-center">
          <ShieldAlert className="w-14 h-14 text-primary mx-auto" />
          <p className="font-display font-extrabold text-[22px] text-primary mt-3">الحساب ده مش حساب {roleLabel}</p>
          <p className="text-stone-500 mt-2 leading-relaxed">
            ادخل بالحساب الصحيح. لو لسه مسجّل جديد، استنى لحد ما الإدارة تفعّل حسابك.
          </p>
          <Btn variant="soft" className="w-full mt-5" onClick={() => team.logout()}><LogOut className="w-5 h-5" />تسجيل الخروج</Btn>
          {privacy}
        </div>
      </div>
    )
  }
  return children(me)
}
