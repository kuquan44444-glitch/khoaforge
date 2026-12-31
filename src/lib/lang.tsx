'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'vi' | 'en'
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'vi', setLang: () => {} })
export const useLang = () => useContext(Ctx)

// Vietnamese is the default; the choice is kept on this device.
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>('vi')
  useEffect(() => {
    const saved = localStorage.getItem('khoskill-lang')
    if (saved === 'en') queueMicrotask(() => set('en'))
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = (l: Lang) => {
    set(l)
    try {
      localStorage.setItem('khoskill-lang', l)
    } catch {}
  }
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>
}

const TEXT: Record<string, [string, string]> = {
  search: ['Tìm kiếm…', 'Search…'],
  signIn: ['Đăng nhập', 'Sign in'],
  saved: ['Đã lưu', 'Saved'],
  profile: ['Hồ sơ & cài đặt', 'Profile & settings'],
  home: ['Trang chủ', 'Home'],
  notifications: ['Thông báo', 'Notifications'],
  copy: ['Sao chép', 'Copy'],
  copied: ['Đã chép', 'Copied'],
  code: ['Mã nguồn', 'Source code'],
  copyPrompt: ['Sao chép prompt để AI dựng lại mẫu này', 'Copy a prompt for AI to rebuild this design'],
  copyCode: ['Sao chép toàn bộ mã HTML / CSS / JS', 'Copy the full HTML / CSS / JS code'],
  noMatch: ['Không có mẫu phù hợp.', 'No matching designs.'],
  back: ['Quay lại', 'Back'],
  related: ['Mẫu liên quan', 'Related designs'],
  purpose: ['Mục đích', 'Purpose'],
  features: ['Tính năng', 'Features'],
  usage: ['Cách dùng', 'How to use'],
  customization: ['Tùy chỉnh', 'Customization'],
  responsive: ['Responsive', 'Responsive'],
  technologies: ['Công nghệ', 'Technologies'],
  viewAll: ['Xem tất cả', 'View all'],
  privacy: ['Quyền riêng tư', 'Privacy'],
  terms: ['Điều khoản sử dụng', 'Terms of use'],
  licenses: ['Giấy phép và ghi công', 'Licenses & credits'],
  admin: ['Quản trị:', 'Admin:'],
  sampleData: ['Lượt thích ban đầu và nội dung trong mẫu là số liệu minh họa.', 'Initial likes and sample content are illustrative.'],
  libraryLine: ['Thư viện UI KhoSkill, dựa trên KhoaForge.', 'The KhoSkill UI library, based on KhoaForge.'],
  generatorLine: ['Ghép trang và tải về cả dự án.', 'Compose pages and download the whole project.'],
  docsLine: ['Hướng dẫn, phím tắt và khắc phục sự cố.', 'Guides, shortcuts and troubleshooting.'],
  templatesIntro: ['Giao diện hoàn chỉnh, sẵn sàng để tùy chỉnh.', 'Complete interfaces, ready to customize.'],
  componentsIntro: ['Thành phần giao diện sẵn sàng sao chép và tùy chỉnh.', 'Interface parts ready to copy and customize.'],
  featuredOnly: ['Chỉ mẫu nổi bật', 'Featured only'],
  sortPopular: ['Phổ biến nhất', 'Most popular'],
  sortNewest: ['Mới nhất', 'Newest'],
  sortName: ['Tên A–Z', 'Name A–Z'],
  allCategories: ['Tất cả danh mục', 'All categories'],
  results: ['mẫu', 'designs'],
  grid: ['Lưới', 'Grid'],
  detail: ['Chi tiết', 'Details'],
  copyCodeShort: ['Sao chép mã', 'Copy code'],
}
export function useText() {
  const { lang } = useLang()
  return (key: keyof typeof TEXT) => TEXT[key][lang === 'en' ? 1 : 0]
}
// Category names are stored in English; Vietnamese labels for the main ones.
const CATEGORY_VI: Record<string, string> = {
  Buttons: 'Nút bấm', Cards: 'Thẻ', Inputs: 'Ô nhập', Tabs: 'Tab', Dialogs: 'Hộp thoại', Avatars: 'Ảnh đại diện',
  Badges: 'Huy hiệu', Tooltips: 'Chú thích', Dropdowns: 'Menu thả', Accordions: 'Accordion', 'Sign In': 'Đăng nhập',
  'Sign Up': 'Đăng ký', Select: 'Chọn lựa', Checkbox: 'Hộp kiểm', Radio: 'Radio', Toggle: 'Công tắc', Slider: 'Thanh trượt',
  'Date Picker': 'Chọn ngày', Textarea: 'Vùng văn bản', Charts: 'Biểu đồ', Tables: 'Bảng', Dashboards: 'Bảng điều khiển',
  Stats: 'Thống kê', Progress: 'Tiến trình', Toast: 'Thông báo nổi', Alerts: 'Cảnh báo', Notifications: 'Thông báo',
  Loaders: 'Đang tải', 'Empty States': 'Trạng thái trống', Sidebar: 'Thanh bên', Menu: 'Menu', Breadcrumb: 'Đường dẫn',
  Pagination: 'Phân trang', Dock: 'Dock', Hero: 'Hero', Features: 'Tính năng', Pricing: 'Bảng giá',
  Testimonials: 'Đánh giá', CTA: 'Kêu gọi hành động', Footer: 'Chân trang', Navbar: 'Thanh điều hướng',
  Background: 'Nền', Typography: 'Chữ', Navigation: 'Điều hướng', 'Hero & Backgrounds': 'Hero & nền',
  'Forms & Input': 'Biểu mẫu & nhập liệu', 'Inputs & Search': 'Nhập liệu & tìm kiếm', 'Commerce & Pricing': 'Thương mại & giá',
  'Social Proof': 'Bằng chứng xã hội', 'Menus & Tabs': 'Menu & tab', 'Alerts & Feedback': 'Cảnh báo & phản hồi',
  'Sign-in & Sign-up': 'Đăng nhập & đăng ký', 'Cards & Content': 'Thẻ & nội dung', 'Sections & Content': 'Mục & nội dung',
  'App Screens': 'Màn hình ứng dụng', 'Loading & Progress': 'Tải & tiến trình', 'Empty & Error States': 'Trống & lỗi',
  'Promos & Rewards': 'Khuyến mãi & thưởng', 'Text Motion': 'Chuyển động chữ', 'Scroll Motion': 'Chuyển động cuộn',
  'Cursor & Hover': 'Con trỏ & hover', 'Widgets & Charts': 'Widget & biểu đồ', 'Data Motion': 'Chuyển động dữ liệu',
  'Site Builder Tools': 'Công cụ dựng trang', 'Analytics & Data': 'Phân tích & dữ liệu', 'Workflow & Systems': 'Quy trình & hệ thống',
  'Document & Data Editing': 'Tài liệu & chỉnh dữ liệu', 'Layout, Schedule & Design': 'Bố cục, lịch & thiết kế',
  'Toggles & Pickers': 'Công tắc & chọn lựa',
}
export function categoryLabel(category: string, lang: Lang) {
  return lang === 'vi' ? (CATEGORY_VI[category] ?? category) : category
}
