'use client'
import dynamic from 'next/dynamic'
import { Arrived } from '../entered'
import { Intro } from '../section'
import { GeneratorSkeleton } from '../skeleton'

// The Generator depends on the browser's storage and address, and is too large to load earlier.
export const GeneratorLoader = dynamic(() => import('./generator'), {
  ssr: false,
  loading: () => (
    <>
      <Intro title="KhoSkill Generator">Tạo dự án frontend theo lựa chọn của bạn.</Intro>
      <p className="sr-only" role="status">
        Đang tải Generator…
      </p>
      <GeneratorSkeleton />
      <Arrived />
    </>
  ),
})
