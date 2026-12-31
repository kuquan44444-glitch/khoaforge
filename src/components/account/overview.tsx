'use client'
import { useEffect, useState } from 'react'
import { changePassword, deleteAccount, resendVerification, signOut, startAccount, syncNow, useAccount, type Account } from '../../lib/account/account'
import { isPending, syncStore } from '../../lib/account/sync'
import { ask, toast } from '../../lib/feedback'
import { useStore } from '../../lib/store'
import { Button } from '../button'
import { Panel, Row } from '../panel'
import { Bone } from '../skeleton'
import { onSubmit, PasswordField, Problem, useAction } from './parts'

const PROVIDER_NAMES: Record<string, string> = { 'google.com': 'Google', 'github.com': 'GitHub' }

// The part of the profile page about the account: who is signed in, syncing, password and leaving.
export function AccountPanel() {
  const account = useAccount()
  // Other pages wait until the browser is idle.
  useEffect(startAccount, [])
  return (
    <Panel id="account" icon="user" title="Tài khoản" text="Giữ hồ sơ, giao diện, mục đã lưu và lượt thích giống nhau trên mọi thiết bị.">
      {account ? <SignedIn account={account} /> : <Bone className="h-16 w-full" />}
    </Panel>
  )
}
function SignedIn({ account }: { account: Account }) {
  const ways = [account.password && 'mật khẩu', ...account.providers.map((id) => PROVIDER_NAMES[id] ?? id)].filter(Boolean).join(', ')
  return (
    <>
      <Row title="Email" text={<><span id="account-email" className="break-all">{account.email}</span>. Đăng nhập bằng {ways}.</>} />
      {account.password && !account.verified && <Unverified />}
      <Sync />
      {account.password && <ChangePassword email={account.email} />}
      <Leave password={account.password} />
    </>
  )
}
function Unverified() {
  const action = useAction()
  return (
    <>
      <Row title="Email chưa được xác minh" text="Xác minh để chắc chắn bạn lấy lại được tài khoản khi quên mật khẩu.">
        <Button className="chip" disabled={!!action.busy} onClick={async () => (await action.run('resend', resendVerification)) && toast('Đã gửi lại email')}>
          Gửi lại email
        </Button>
      </Row>
      <Problem>{action.error}</Problem>
    </>
  )
}
function Sync() {
  const { state, time } = useStore(syncStore, syncStore.get())
  const text = state === 'busy' ? 'Đang đồng bộ…' : state === 'failed' ? 'Chưa đồng bộ được. KhoSkill sẽ thử lại khi có mạng.' : time ? 'Đã đồng bộ lúc ' + new Date(time).toLocaleTimeString('vi-VN') + '.' : 'Chưa đồng bộ.'
  return (
    <Row title="Đồng bộ" text={<><span role="status" id="sync-state" data-state={state}>{text}</span> Dự án Generator và mẫu bạn tự nhập chỉ nằm trên thiết bị này.</>}>
      <Button className="chip" icon="reset" data-do="sync" disabled={state === 'busy'} onClick={() => void syncNow()}>
        Đồng bộ ngay
      </Button>
    </Row>
  )
}
function ChangePassword({ email }: { email: string }) {
  const action = useAction()
  const [open, setOpen] = useState(false)
  async function change({ old, password, again }: Record<string, string>) {
    if (password !== again) return action.setError('Hai mật khẩu mới không giống nhau.')
    if (!(await action.run('password', () => changePassword(old, password)))) return
    setOpen(false)
    toast('Đã đổi mật khẩu')
  }
  function close() {
    setOpen(false)
    action.setError('')
  }
  return (
    <>
      <Row title="Mật khẩu" text="Bạn cần nhập mật khẩu hiện tại để đổi.">
        {!open && (
          <Button className="chip" data-do="change-password" onClick={() => setOpen(true)}>
            Đổi mật khẩu
          </Button>
        )}
      </Row>
      {open && (
        <form className="grid gap-4 pb-5" id="change-password" onSubmit={onSubmit((data) => void change(data))}>
          <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
          <PasswordField name="old" label="Mật khẩu hiện tại" />
          <PasswordField label="Mật khẩu mới" fresh />
          <PasswordField name="again" label="Nhập lại mật khẩu mới" fresh />
          <Problem>{action.error}</Problem>
          <div className="flex flex-wrap gap-3">
            <button className="pill pill-main" disabled={!!action.busy}>
              {action.busy ? 'Đang xử lý…' : 'Đổi mật khẩu'}
            </button>
            <Button disabled={!!action.busy} onClick={close}>
              Hủy
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
function Leave({ password }: { password: boolean }) {
  const action = useAction()
  const [deleting, setDeleting] = useState(false)
  async function leave() {
    if (isPending() && !(await syncNow())) {
      const sure = await ask('Vẫn đăng xuất?', { detail: 'Thay đổi gần nhất chưa đồng bộ được và sẽ mất khi bạn đăng xuất.', yes: 'Đăng xuất', danger: true })
      if (!sure) return
    }
    // MembersPage leaves for the start page.
    if (await action.run('out', signOut)) toast('Đã đăng xuất')
  }
  async function remove(given: string) {
    const sure = await ask('Xóa tài khoản vĩnh viễn?', { detail: 'Email và dữ liệu đồng bộ bị xóa khỏi máy chủ. Hồ sơ, mục đã lưu và lượt thích trên máy này cũng bị xóa. Bạn không thể hoàn tác.', yes: 'Xóa tài khoản', danger: true })
    if (sure && (await action.run('delete', () => deleteAccount(given)))) toast('Đã xóa tài khoản')
  }
  return (
    <>
      <Row title="Đăng xuất" text="Hồ sơ, mục đã lưu và lượt thích rời khỏi máy này, và hiện lại khi bạn đăng nhập. Lịch sử và thông báo bị xóa. Dự án Generator và mẫu bạn tự nhập vẫn ở lại.">
        <Button className="chip" data-do="sign-out" disabled={!!action.busy} onClick={leave}>
          {action.busy === 'out' ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </Button>
      </Row>
      <Row title="Xóa tài khoản" text="Xóa email và dữ liệu đồng bộ khỏi máy chủ và máy này.">
        {!deleting && (
          <Button className="chip pill-risk" icon="trash" data-do="delete-account" onClick={() => setDeleting(true)}>
            Xóa tài khoản
          </Button>
        )}
      </Row>
      {deleting && (
        <form className="grid gap-4" id="delete-account" onSubmit={onSubmit((data) => void remove(data.password ?? ''))}>
          {password ? <PasswordField label="Mật khẩu hiện tại" /> : <p className="text-sm text-ink2">Bạn sẽ được yêu cầu đăng nhập lại để xác nhận.</p>}
          <div className="flex flex-wrap gap-3">
            <button className="pill pill-danger" disabled={!!action.busy}>
              {action.busy === 'delete' ? 'Đang xử lý…' : 'Xóa vĩnh viễn'}
            </button>
            <Button disabled={!!action.busy} onClick={() => setDeleting(false)}>
              Hủy
            </Button>
          </div>
        </form>
      )}
      <Problem>{action.error}</Problem>
    </>
  )
}
