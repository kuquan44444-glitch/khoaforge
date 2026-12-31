'use client'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { chooseAnalytics, countPage, useAnalytics } from '../lib/analytics'
import { Link } from './link'
import { Row } from './panel'

// Asks once whether visits may be counted, and counts them after a yes.
export function Analytics() {
  const pathname = usePathname()
  const choice = useAnalytics()
  useEffect(() => {
    if (choice !== 'yes') return
    // The title of a new page arrives shortly after its address.
    const timer = setTimeout(() => countPage(pathname), 300)
    return () => clearTimeout(timer)
  }, [choice, pathname])
  if (choice !== 'unasked') return null
  return (
    <section className="consent box" aria-label="Thống kê truy cập">
      <p>
        Cho phép KhoSkill dùng Google Analytics để biết trang nào được xem nhiều? Google sẽ nhận trang bạn mở, địa chỉ IP, loại thiết bị và đặt cookie trong 180 ngày. Đây là dữ liệu theo dõi hành vi, thuộc nhóm nhạy cảm theo pháp luật. Từ chối không làm mất chức năng nào. <Link href="/privacy/">Xem chi tiết</Link>
      </p>
      <div className="flex gap-2">
        <button type="button" className="pill pill-soft" data-do="analytics-no" onClick={() => chooseAnalytics(false)}>
          Không
        </button>
        <button type="button" className="pill pill-soft" data-do="analytics-yes" onClick={() => chooseAnalytics(true)}>
          Đồng ý
        </button>
      </div>
    </section>
  )
}
// The place to change that answer later. Nothing where visits are never counted.
export function AnalyticsSwitch() {
  const choice = useAnalytics()
  if (!choice) return null
  return (
    <Row title="Thống kê truy cập" text="Cho KhoSkill biết trang nào được xem nhiều, qua Google Analytics.">
      <input type="checkbox" role="switch" className="switch" name="analytics" aria-label="Thống kê truy cập" checked={choice === 'yes'} onChange={(e) => chooseAnalytics(e.target.checked)} />
    </Row>
  )
}
export function AnalyticsChoice() {
  return useAnalytics() ? (
    <section className="box mt-5 max-w-[78ch]" id="analytics" aria-label="Lựa chọn của bạn">
      <AnalyticsSwitch />
    </section>
  ) : null
}
