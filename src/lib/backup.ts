import { ask, notify, toast } from './feedback.ts'
import { IN_APP } from './device.ts'
import { loadLibrary } from './library.ts'
import type { Item } from './types.ts'
import { cleanPrefs, isItem, save, strings, userData } from './user-data.ts'

export function saveFile(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
export function downloadBackup() {
  const { prefs, items, likes, saves } = userData()
  const backup = { type: 'khoaforge-backup', version: 1, prefs, items, likes, saves }
  saveFile(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `khoskill-${new Date().toISOString().slice(0, 10)}.json`)
  if (IN_APP) toast('Nếu không thấy tệp tải về, hãy mở bằng Chrome hoặc Safari.')
}
// Adds the content of a backup to this browser, after asking.
export async function restoreBackup(file: File) {
  try {
    const data = JSON.parse(await file.text())
    if (data?.type !== 'khoaforge-backup' || !Array.isArray(data.items)) throw Error('Not a backup')
    const user = userData()
    const taken = new Set([...(await loadLibrary()).keys(), ...user.items.map((v) => v.id)])
    const items = data.items.filter((v: unknown): v is Item => isItem(v) && !taken.has(v.id) && !!taken.add(v.id))
    const sure = await ask(`Khôi phục cài đặt và thêm ${items.length} mẫu?`, {
      detail: 'Mã trong mẫu sẽ chạy trong sandbox. Chỉ tiếp tục nếu bạn tin tưởng tệp.',
      yes: 'Khôi phục',
    })
    if (!sure) return
    const merge = (own: string[], added: unknown) => [...new Set([...own, ...strings(added)])]
    const done =
      save('items', [...user.items, ...items]) &&
      save('likes', merge(user.likes, data.likes)) &&
      save('saves', merge(user.saves, data.saves)) &&
      save('prefs', cleanPrefs({ ...user.prefs, ...data.prefs }))
    if (done) notify('Đã khôi phục dữ liệu')
  } catch {
    toast('Tệp không phải bản sao lưu KhoSkill.')
  }
}
