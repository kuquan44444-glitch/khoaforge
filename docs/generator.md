# KhoaForge Generator

Trang `/generator/` tạo dự án frontend hoàn chỉnh trong trình duyệt, không cần máy chủ. Mã của Generator chỉ được tải khi mở trang này.

## Luồng xử lý

1. `core/validate.ts` nhận bất kỳ dữ liệu nào (biểu mẫu, liên kết chia sẻ, localStorage) và trả về một cấu hình hợp lệ kèm danh sách lỗi.
2. `core/resolve.ts` tính dependency, gói kéo theo và xung đột.
3. `core/generate.ts` gom mọi thứ thành một `plan`, rồi gọi generator của framework để ghi vào hệ thống tệp ảo (`core/vfs.ts`).
4. Phần xem mã nguồn và ZIP (`core/zip.ts`) dùng cùng một kết quả. Cùng cấu hình luôn cho cùng một tệp ZIP.

| Thư mục | Nội dung |
| --- | --- |
| `src/components/generator/` | Giao diện React và `generator.css` |
| `src/generator/i18n.ts`, `search.ts`, `file-tree.ts`, `highlight.ts` | Tiếng Việt và tiếng Anh, tìm kiếm, cây tệp, tô màu mã |
| `src/generator/catalog/` | Framework, dependency, phiên bản, preset, theme, icon, badge, thư viện |
| `src/generator/core/` | Engine, không phụ thuộc giao diện, chạy được trong Node.js |
| `src/generator/generators/` | Mã nguồn được tạo ra cho từng framework |

## Thư viện

`catalog/library.ts` đọc cùng các tệp JSON trong `src/data/` mà website dùng, nên mẫu mới thêm vào thư viện tự có trong Generator. Mỗi mẫu trở thành một component của framework:

- HTML được chuyển sang cú pháp của framework (`core/markup.ts`).
- CSS nằm trong `@scope (.kf-<id>)`, không ảnh hưởng phần khác. Cần Chrome 118, Safari 17.4, Firefox 128 trở lên.
- JavaScript thành hàm `mount(element)`, tự dọn sự kiện và bộ đếm khi component bị gỡ. Vì vậy phần hành vi thao tác DOM trực tiếp thay vì dùng state của framework.
- Mẫu có nền và bảng màu riêng giữ màu gốc. Các mẫu còn lại đổi theo theme.

Bản Flutter Web hiển thị component và template trong iframe. Icon, badge và theme là widget Dart thật.

## Trang

`config.pages` là danh sách trang, trang đầu tiên là trang chủ. Mỗi trang dùng một template (`templateId`) hoặc các component xếp từ trên xuống (`blocks`). Một dự án có tối đa 12 trang.

- Trang ghép thành view riêng, ví dụ `src/views/HomeView`. Template dùng thẳng component của nó.
- Từ hai trang, dự án có menu và route của chính framework. React + Vite và Vue + Vite tự thêm React Router hoặc Vue Router. Svelte + Vite đọc `location.pathname`, bản HTML có một tệp `.html` cho mỗi trang.
- Tên và đường dẫn được kiểm tra trong `core/validate.ts`. Đường dẫn chỉ có một đoạn, và một số tên như `library`, `api` hay `con` đã có người dùng.
- Trong trang ghép, component cao bằng nội dung của nó (`--item-height` trong `library/base.css`).
- Nút và liên kết bên trong component là mẫu cho tới khi bạn chọn nơi chúng mở (xem bên dưới).

## Sửa nội dung

`config.edits` giữ các thay đổi của từng mẫu: chữ theo ngôn ngữ, liên kết và ảnh. Không có gì được ghi vào HTML gốc.

- `slotsOf` trong `core/edits.ts` đánh số chữ và phần tử của một mẫu: `3` là chữ thứ 4 trong HTML, `p7` là chữ gợi ý của phần tử 7, `s2` là câu thứ 3 trong JavaScript. `sum` là mã của mẫu lúc sửa. Mẫu đổi thì thay đổi cũ bị bỏ, vì số có thể chỉ sang chỗ khác.
- `generators/preview-edit.ts` chạy trong bản xem trước và báo phần được nhấn. Giao diện tự kiểm tra lại mọi thứ nó nhận.
- Chữ trong HTML hiện ngay trên bản xem trước. Chữ do JavaScript viết ra, liên kết và ảnh cần vẽ lại trang.
- Mẫu dùng ở hai nơi có chung một nội dung.
- Ảnh được thu nhỏ còn tối đa 1600 px và lưu dạng data URL trong `config.images`. Dự án tạo ra có tệp ảnh thật.
- Phần hoàn toàn do JavaScript tạo ra, ví dụ số đếm, không sửa ở đây được.

## Ngôn ngữ, SEO và triển khai

- `config.siteLanguages` có một hoặc hai ngôn ngữ (`vi`, `en`), ngôn ngữ đầu là mặc định. Với hai ngôn ngữ, dự án có nút đổi và nhớ lựa chọn của người xem. Hai bản dùng chung một địa chỉ, nên máy tìm kiếm thấy ngôn ngữ mặc định.
- Mỗi trang có mô tả riêng. Thẻ Open Graph, favicon và `robots.txt` luôn có. `sitemap.xml` và ảnh chia sẻ cần địa chỉ trang (`config.siteUrl`).
- GitHub Pages, Vercel và Netlify nằm trong danh sách thư viện (`github-pages`, `vercel`, `netlify`) và thêm tệp cấu hình tương ứng (`generators/site.ts`). Generator không tự đưa gì lên web.

## Hoàn tác và dự án đã lưu

- `use-history.ts` giữ 100 bước gần nhất. Gõ liên tục là một bước.
- Dự án đã lưu nằm trong IndexedDB (`src/lib/projects.ts`), vì ảnh quá lớn cho `localStorage`. Dự án đang mở tự lưu mọi thay đổi.
- Tệp xuất ra có đuôi `.khoaforge.json` và chứa cả ảnh. Tệp nhập vào được kiểm tra như mọi cấu hình khác.

## Một mẫu cho dự án có sẵn

`core/item.ts` chạy generator của framework cho một mẫu rồi chỉ giữ các tệp của mẫu đó. Trang chi tiết dùng nó cho các tab framework. `library/base.css` ở đây có thêm bảng màu sáng và tối (theo `.dark` hoặc `data-theme="dark"`) và phần bỏ tác dụng của CSS reset như của Tailwind.

`scripts/finish-build.ts` ghi cùng các tệp đó vào `out/r/<id>.json` theo [định dạng registry của shadcn](https://ui.shadcn.com/docs/registry/registry-item-json):

```bash
npx shadcn@latest add https://dangkhoa2004.github.io/KhoaForge/r/sky-toggle.json
```

Tệp được chép vào `components/khoaforge/`. Mọi mẫu dùng chung `r/base.json`.

## Theme riêng

`config.customThemes` có tối đa 5 theme: bảy màu, độ bo góc và một font có sẵn trên máy người xem. Màu chữ trên nền nhấn và màu trạng thái được tính từ các màu đó (`catalog/themes.ts`).

`core/contrast.ts` tính độ tương phản theo WCAG. Giao diện cảnh báo các cặp màu khó đọc và có thể tự sửa, nhưng không chặn việc tải. Mẫu có bảng màu riêng cũng giữ nguyên góc và font. CSS chỉ chứa `--roundness` và `--theme-font` khi có theme đổi góc hoặc font.

## Dự án được hỗ trợ

| Framework | Ngôn ngữ | Cách cài |
| --- | --- | --- |
| React, Vue, Svelte (Vite), Next.js, Nuxt, SvelteKit, Astro | TypeScript, JavaScript | npm, pnpm, yarn |
| Angular | TypeScript | npm, pnpm, yarn |
| Blazor WebAssembly | C# | .NET SDK |
| Vaadin Flow | Java | JDK, Maven |
| Flutter Web | Dart | Flutter SDK |
| HTML | JavaScript | Không cần |

Dependency nào dùng được với framework nào được khai báo trong `catalog/dependencies.ts`. Lựa chọn không dùng được bị ẩn hoặc báo xung đột kèm cách sửa.

## Cập nhật phiên bản

Mọi phiên bản nằm trong `catalog/versions.ts`, được ghim chính xác, không dùng `latest`.

1. Chạy `node scripts/check-versions.ts` để xem gói npm nào có bản mới. Script bỏ qua bản phát hành dưới 3 ngày. Phiên bản .NET, Vaadin, Flutter và GitHub Actions phải xem bằng tay.
2. Sửa phiên bản, tăng `CATALOG.version` và `CATALOG.checkedAt`. Xem lại `CATALOG.node` nếu một gói đổi yêu cầu Node.js.
3. Chạy `npm test` rồi build thật các framework bị ảnh hưởng (xem bên dưới).

TypeScript được giữ ở 6.0 vì typescript-eslint và eslint-config-next chưa nhận 6.1.

## Thêm framework hoặc dependency

- **Framework:** thêm mục vào `catalog/frameworks.ts`, viết `generators/<tên>.ts` và thêm dự án mẫu vào `scripts/matrix.ts`.
- **Dependency:** thêm mục vào `catalog/dependencies.ts` và phiên bản vào `catalog/versions.ts`. Chỉ thêm khi dự án tạo ra thật sự dùng gói đó.

Test sẽ báo lỗi nếu thiếu phần nào.

## Kiểm tra

| Lệnh | Việc |
| --- | --- |
| `npm run check` | Kiểu TypeScript, ESLint và `npm test` |
| `npm test` | Dữ liệu thư viện và engine: mọi framework với mọi template, dependency, tên, lỗi, liên kết, ZIP |
| `npm run test:browser` | Giao diện của bản build trong Chromium, chạy sau `npm run build` |
| `npm run test:library` | So ảnh 231 mẫu gốc với component được tạo ra và component của website |
| `npm run test:generated -- --only=vue-full --dir=../kf-out` | Cài, lint, kiểm tra kiểu, test và build dự án thật, ngoài thư mục này |
| `node scripts/check-built.ts ../kf-out` | Mở dự án đã build trong trình duyệt |

Các lệnh trình duyệt cần Chromium của Playwright: `npx playwright install chromium`, hoặc đặt `CHANNEL=chrome` để dùng Chrome có sẵn. Blazor, Vaadin và Flutter cần SDK tương ứng trong PATH.

## Liên kết và lưu trữ

Liên kết chia sẻ có dạng `/generator/#…` và chỉ chứa phần khác mặc định. Phần sau dấu `#` không được gửi tới máy chủ. Liên kết cũ dạng `#/generator?…` vẫn mở được. Dữ liệu hỏng hoặc lạ được thay bằng giá trị hợp lệ. `generator.html` là địa chỉ cũ và chuyển tới `/generator/`, giữ nguyên tham số. Liên kết không chứa ảnh. Cấu hình gần nhất nằm trong `localStorage` (`khoaforge:generator`), ảnh của nó trong IndexedDB. Cả hai không có trong bản sao lưu ở Cài đặt.

## Giới hạn

- Không tạo backend, không tạo lockfile. Lockfile xuất hiện sau lần cài đầu tiên.
- Mã JavaScript của mẫu trong thư viện là JavaScript cả trong dự án TypeScript, có kiểu cho hàm `mount`.
- Danh sách phiên bản được kiểm tra vào ngày ghi trong `CATALOG.checkedAt`.
