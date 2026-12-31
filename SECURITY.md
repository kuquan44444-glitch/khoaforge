# Chính sách bảo mật

## Preview

Danh sách hiển thị 230 mẫu của thư viện như component của trang, vì mã đó nằm trong kho mã này và được duyệt như phần còn lại của website. Trang chi tiết, Generator và mọi mẫu nhập từ bản sao lưu chạy mã trong iframe có sandbox, không cấp allow-same-origin. CSP chặn tài nguyên mạng mặc định, chỉ cho phép script và style nội tuyến, ảnh data/blob và font từ website. Biểu mẫu không được gửi ra ngoài.

Sandbox không giới hạn CPU hoặc bộ nhớ và không bảo đảm mã lạ hoàn toàn an toàn. Chỉ chạy mã đáng tin cậy, tránh nhập bí mật. Không dùng dữ liệu localStorage để lưu khóa API hoặc mật khẩu.

## Tài khoản

Firebase Authentication giữ mật khẩu và phiên đăng nhập. Website không nhìn thấy mật khẩu đã lưu. [firestore.rules](firestore.rules) chỉ cho mỗi người đọc và ghi tài liệu của chính mình, theo đúng cấu trúc và kích thước cho phép. Cấu hình Firebase trong mã nguồn là thông tin công khai, không phải khóa bí mật.

Phiên đăng nhập nằm trong trình duyệt theo từng tên miền. Trên GitHub Pages, mọi dự án của cùng một chủ dùng chung tên miền, nên chỉ xuất bản ở đó mã đáng tin cậy.

## Phiên bản được hỗ trợ

Chỉ phiên bản mới nhất trên nhánh `main` được sửa lỗi bảo mật.

## Báo lỗi bảo mật

**Không tạo issue công khai.** Gửi email tới [dev.dangkh0a229@gmail.com](mailto:dev.dangkh0a229@gmail.com) với tiêu đề bắt đầu bằng "Bảo mật", gồm:

- mô tả lỗi và mức ảnh hưởng
- các bước tái hiện
- trình duyệt, thiết bị và ảnh chụp nếu có

Bạn sẽ nhận được phản hồi qua email. Thông tin cá nhân trong báo cáo chỉ được dùng để xử lý lỗi.

Vui lòng không công bố chi tiết trước khi lỗi được sửa, và không truy cập hay thay đổi dữ liệu của người khác khi kiểm thử. Dùng tài khoản của chính bạn, không thử gây quá tải.

## Sự cố về dữ liệu cá nhân

Cách KhoSkill thông báo khi có sự cố nằm trong mục 8 của [Chính sách quyền riêng tư](PRIVACY.md). Các bước xử lý dành cho người vận hành có trong [docs/legal.md](docs/legal.md).
