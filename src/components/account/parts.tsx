'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { loadFirebase, useAccount, useAccounts } from '../../lib/account/account'
import { pageAfterSignIn } from '../../lib/account/return'
import { explain, wasCancelled } from '../../lib/account/errors'
import { Icon, type UiIcon } from '../icon'
import { Link } from '../link'

export const MIN_PASSWORD = 8

// The frame of every account page. A version of the site without a Firebase project says so.
export function AccountFrame({ children }: { children: ReactNode }) {
  const enabled = useAccounts()
  useEffect(() => {
    if (enabled) loadFirebase().catch(console.warn)
  }, [enabled])
  return <div className="account">{enabled ? children : <Message icon="user" title="Chưa có tài khoản" text="Bản KhoSkill này chưa bật tài khoản. Bạn dùng được mọi thứ, mục đã lưu và cài đặt nằm trong trình duyệt."><Link className="pill pill-soft" href="/profile/">Mở cài đặt</Link></Message>}</div>
}
export function Message({ icon, title, text, children }: { icon: UiIcon; title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="box text-center" role="status">
      <span className="account-mark">
        <Icon name={icon} size={26} />
      </span>
      <h2 className="text-lg font-semibold mt-4">{title}</h2>
      {text && <p className="text-sm text-ink2 mt-2 leading-relaxed">{text}</p>}
      {children && <div className="flex flex-wrap justify-center gap-3 mt-6">{children}</div>}
    </div>
  )
}
// Someone who is signed in has no use for the pages that lead there.
export function useLeaveSignedIn() {
  const router = useRouter()
  const account = useAccount()
  useEffect(() => {
    if (account) router.replace(account.password && !account.verified ? '/verify-email/' : pageAfterSignIn())
  }, [account, router])
}
// Runs one action at a time and keeps what went wrong.
export function useAction() {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  async function run(name: string, action: () => Promise<unknown>) {
    if (busy) return false
    setBusy(name)
    setError('')
    try {
      await action()
      return true
    } catch (reason) {
      if (!wasCancelled(reason)) setError(explain(reason))
      return false
    } finally {
      setBusy('')
    }
  }
  return { busy, error, setError, run }
}
export function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="account-problem" hidden={!children}>
      {children}
    </p>
  )
}
export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button className="pill pill-main w-full" disabled={busy} aria-busy={busy}>
      {busy ? 'Đang xử lý…' : children}
    </button>
  )
}
export const onSubmit = (act: (data: Record<string, string>) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  act(Object.fromEntries([...new FormData(e.currentTarget)].map(([key, value]) => [key, String(value)])))
}
export function EmailField({ autoFocus }: { autoFocus?: boolean }) {
  return (
    <label className="field">
      Email
      <input name="email" type="email" required maxLength={254} autoComplete="email" inputMode="email" placeholder="ban@example.com" autoFocus={autoFocus} />
    </label>
  )
}
interface PasswordProps {
  name?: string
  label?: string
  // A new password has rules, an existing one does not.
  fresh?: boolean
}
export function PasswordField({ name = 'password', label = 'Mật khẩu', fresh }: PasswordProps) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={shown ? 'text' : 'password'}
          required
          minLength={fresh ? MIN_PASSWORD : undefined}
          maxLength={200}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          aria-describedby={fresh ? id + '-hint' : undefined}
          className="w-full !pr-16"
        />
        <button type="button" className="account-reveal" aria-pressed={shown} aria-label={`Hiện ${label.toLowerCase()}`} onClick={() => setShown(!shown)}>
          {shown ? 'Ẩn' : 'Hiện'}
        </button>
      </div>
      {fresh && (
        <span className="text-[13px]" id={id + '-hint'}>
          Ít nhất {MIN_PASSWORD} ký tự.
        </span>
      )}
    </div>
  )
}
