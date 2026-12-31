# KhoSkill

**Design. Build. Create.** · Đăng Khoa

Thư viện UI tiếng Việt viết bằng TypeScript, Next.js, React và Tailwind CSS. Hiện có 630 component (gồm 480 mẫu di trú từ Lucian UX/UI Prompt, MIT), 82 template, 30 theme và 500 icon SVG.

## Chạy local

Cần Node.js 24 trở lên.

```sh
npm ci
npm run dev
```

Mở [localhost:3000](http://localhost:3000/). Để xem đúng bản sẽ đưa lên mạng, chạy `npm run build` rồi `npm start` và mở [localhost:4173/KhoSkill](http://localhost:4173/KhoSkill/).

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `src/app/` | Mỗi trang là một thư mục (App Router). `globals.css` khai báo token và lớp giao diện của Tailwind, `motion.css` chứa hiệu ứng |
| `src/components/` | Component React của website |
| `src/lib/` | Dữ liệu trong trình duyệt, theme, cuộn, hộp thoại, preview, hiệu ứng |
| `src/data/` | Component, template, theme, icon, badge và danh mục dạng JSON. `preview-css.ts` là CSS nền của mọi mẫu |
| `src/designs/` | 230 component React tạo từ `src/data/` bằng `npm run designs`. Tự chạy trước dev, build và check, không sửa tay |
| `src/generator/` | Engine của KhoSkill Generator. Xem [docs/generator.md](docs/generator.md) |
| `public/` | Biểu tượng, manifest và trang chuyển hướng `generator.html` |
| `scripts/` | Hoàn thiện bản build, máy chủ xem thử, kiểm tra dự án được tạo ra |
| `tests/` | Kiểm tra dữ liệu, engine và giao diện |

Website là trang tĩnh (`output: 'export'`), không cần máy chủ Node.js. Thêm một mẫu bằng cách thêm bản ghi vào `src/data/components.json` hoặc `templates.json`, trang chi tiết được tạo khi build.

## Build và kiểm tra

| Lệnh | Việc |
| --- | --- |
| `npm run check` | Kiểu TypeScript, ESLint, dữ liệu và engine |
| `npm run build` | Xuất website ra `out/`, kèm service worker cho chế độ ngoại tuyến |
| `npm run pictures` | Chụp lại ảnh xem trước trong `public/previews/` cho các mẫu mới hoặc đã đổi. Cần Chromium của Playwright, hoặc đặt `CHANNEL=chrome` |
| `npm run test:browser` | Dùng thử bản build trong trình duyệt |
| `npm run test:account` | Thử các trang tài khoản với bộ giả lập của Firebase. Cần Java 21 trở lên, lần đầu sẽ tải bộ giả lập |
| `npm run test:library` | So ảnh 232 mẫu gốc với component mà Generator tạo ra và component của website |

Ba lệnh cuối cần `npx playwright install chromium`, hoặc đặt `CHANNEL=chrome` để dùng Chrome có sẵn.

## Dùng thư viện

| Khu vực | Thao tác |
| --- | --- |
| `/components/` | Lọc theo danh mục, tag, từ khóa và thứ tự. Ctrl/Cmd + K mở tìm kiếm toàn thư viện. |
| `/component/glass-dashboard/` | Thử đổi tuần, kích thước, nền preview. Copy Code lấy tài liệu HTML hoàn chỉnh. Copy All kèm thông tin và hướng dẫn. Các tab React, Vue, Svelte, Angular… lấy riêng mẫu này cho dự án có sẵn, kèm lệnh `npx shadcn add` cho React. |
| `/components/?page=2` | Components, Templates, Themes, Icons và Badges chia trang, số trang nằm trong địa chỉ. |
| `/icons/` | Rê chuột hoặc nhấn để xem hoạt ảnh, chọn kiểu hoạt ảnh. Copy động lấy SVG kèm CSS chuyển động. |
| `/badges/` | Tìm theo tên trong 500 badge, xem trước và nhấn vào thẻ để sao chép Markdown. |
| `/generator/` | Tạo dự án frontend hoàn chỉnh và tải về dạng ZIP. Cần đăng nhập. |
| `/profile/` | Hồ sơ, tài khoản, giao diện, hiệu năng và dữ liệu trên một trang. Cần đăng nhập. Địa chỉ cũ `/settings/` chuyển tới đây. |
| `/login/`, `/register/` | Tài khoản mở Generator, hồ sơ, lưu và thích mẫu, và giữ chúng trên mọi thiết bị. Khi không có dự án Firebase, website không có tài khoản và mở mọi trang cho mọi người, xem [docs/accounts.md](docs/accounts.md). |
| `/docs/` | Đọc hướng dẫn, xem phím tắt và cách sao lưu dữ liệu. |

## KhoSkill Generator

Mở `/generator/` để tạo dự án frontend chạy được ngay. Mọi thứ diễn ra trong trình duyệt, không cần máy chủ.

1. Đặt tên dự án, chọn framework, ngôn ngữ và trình quản lý gói.
2. Tạo một hoặc nhiều trang. Mỗi trang dùng một template hoặc được ghép từ component. Nếu cần, chọn thêm component, theme, icon, badge và dependency.
3. Nhấn **Sửa nội dung** rồi nhấn vào chữ, hình hoặc nút trong bản xem trước để đổi chữ, thay ảnh, chọn trang mà nút sẽ mở.
4. Nếu cần, thêm ngôn ngữ thứ hai, mô tả trang, favicon, ảnh chia sẻ và cấu hình GitHub Pages, Vercel hoặc Netlify.
5. Xem mã nguồn, rồi nhấn **Generate ZIP**.
6. Giải nén và làm theo README trong dự án, ví dụ `npm install` rồi `npm run dev`.

Ctrl+Z hoàn tác, Ctrl+Shift+Z làm lại. **Dự án của tôi** lưu nhiều dự án trong trình duyệt, nhân bản, xuất và nhập tệp.

| Nhóm | Framework |
| --- | --- |
| npm, pnpm, yarn | React, Vue, Svelte (Vite), Next.js, Nuxt, SvelteKit, Angular, Astro |
| SDK riêng | Blazor WebAssembly (.NET), Vaadin (Java, Maven), Flutter Web (Dart) |
| Không cần cài đặt | HTML, CSS, JavaScript |

Generator dùng thư viện gốc của KhoSkill: 150 component, 82 template, 30 theme và 500 icon (480 mẫu Lucian nằm ở thư viện, không vào Generator). Icon và badge cũng tải riêng được. Cách hoạt động, thêm framework và cập nhật phiên bản nằm trong [docs/generator.md](docs/generator.md).

## Dữ liệu và giới hạn

Danh mục `src/data/badges.json` gồm 381 badge từ [Badge Preview Service](https://github.com/dangkhoa2004/badge-preview-service) theo giấy phép MIT và 119 badge bổ sung dựa trên dữ liệu [Simple Icons](https://simpleicons.org/). KhoSkill chỉ tải danh mục khi mở Badges. Ảnh xem trước cần kết nối đến Shields.io và chỉ tải khi thẻ xuất hiện trên màn hình. Tìm kiếm chạy trong trình duyệt.

Lượt thích ban đầu là số liệu minh họa. Mục Popular xếp theo số liệu này. Bookmark, lượt thích mới, hồ sơ, lịch sử và thông báo lưu trong localStorage theo từng địa chỉ website và hồ sơ trình duyệt. Khi đã bật tài khoản và người dùng đăng nhập, hồ sơ, giao diện, bookmark và lượt thích được đồng bộ qua Firebase. Google Analytics chỉ chạy sau khi người xem đồng ý, và không chạy trên `localhost`.

Trong danh sách, mỗi mẫu của thư viện là một component React hiển thị thẳng trong trang, chỉ tải khi thẻ ở gần màn hình và chỉ chuyển động khi được trỏ hoặc chạm vào. Trang chi tiết và mẫu nhập từ bản sao lưu chạy trong iframe sandbox giới hạn tài nguyên mạng. Tài liệu HTML sao chép ra ngoài chạy độc lập với sandbox của KhoSkill.

## Triển khai GitHub Pages

1. Mở **Settings → Pages → Build and deployment** và chọn **Source: GitHub Actions**. Chỉ cần làm một lần.
2. Đẩy lên nhánh `main`. Workflow [ci.yml](.github/workflows/ci.yml) kiểm tra, build rồi triển khai thư mục `out/`.

Website chạy dưới `/KhoSkill/`. Để build cho gốc của một tên miền, đặt biến môi trường `BASE_PATH` thành chuỗi rỗng. Các liên kết cũ dạng `#/components` tự chuyển sang địa chỉ mới.

Font Be Vietnam Pro được phân phối kèm [giấy phép OFL](OFL.txt).

## Giấy phép và pháp lý

Mã dự án theo [giấy phép MIT](LICENSE). Xem thêm [Chính sách quyền riêng tư](PRIVACY.md), [Điều khoản sử dụng](TERMS.md), [Giấy phép và ghi công](THIRD_PARTY.md), [Chính sách bảo mật](SECURITY.md) và [Khả năng tiếp cận](ACCESSIBILITY.md). Nếu bạn tự vận hành một bản sao có tài khoản, đọc [docs/legal.md](docs/legal.md) trước.

## Contributors

Các trợ lý AI hỗ trợ phát triển KhoSkill

- Codex
- Antigravity
- Claude
