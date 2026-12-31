# Đóng góp cho KhoSkill

Cảm ơn bạn đã quan tâm. Khi tham gia, bạn đồng ý với [Quy tắc ứng xử](CODE_OF_CONDUCT.md).

## Báo lỗi và đề xuất

Tìm trong danh sách issue trước để tránh trùng, rồi tạo issue mới theo mẫu có sẵn. Lỗi bảo mật thì làm theo [Chính sách bảo mật](SECURITY.md), không đăng công khai.

## Gửi thay đổi

1. Fork kho mã nguồn và tạo nhánh mới từ `main`.
2. Cài công cụ bằng `npm ci` (cần Node.js 24 trở lên).
3. Chạy `npm run dev` và sửa mã trong `src/`. Cấu trúc thư mục nằm trong [README](README.md).
4. Chạy `npm run check`, `npm run build` và `npm run test:browser`. Xem lại trang ở cỡ điện thoại và máy tính, cả giao diện sáng và tối.
5. Mở pull request, mô tả thay đổi và kèm ảnh chụp nếu có đổi giao diện.

Khi sửa Generator (`src/generator/`), build thật framework bạn đã sửa, ví dụ `npm run test:generated -- --only=vue-full`. Khi sửa component hoặc template trong `src/data/`, chạy `npm run designs` rồi `npm run test:library` để so bản gốc với bản Generator tạo ra, và chạy `npm run pictures` để chụp lại ảnh trên thẻ. Xem [docs/generator.md](docs/generator.md).

Mỗi pull request nên chỉ giải quyết một việc. Không đưa khóa API, mật khẩu hay thông tin cá nhân vào mã nguồn.

## Bản quyền

- Các đóng góp được phát hành theo [giấy phép MIT](LICENSE) của dự án. Chỉ gửi nội dung bạn tự làm hoặc có quyền phát hành theo giấy phép này.
- Không chép mẫu, icon, ảnh hay font từ website và thư viện khác nếu giấy phép không cho phép. Nếu có dùng, ghi nguồn và giấy phép trong pull request và cập nhật [THIRD_PARTY.md](THIRD_PARTY.md).
- Tên người, công ty và số liệu trong mẫu phải là hư cấu. Không dùng logo hay nhãn hiệu có thật.
- Nói rõ trong pull request nếu phần lớn mã do công cụ AI viết. Bạn vẫn chịu trách nhiệm về mã đó.
