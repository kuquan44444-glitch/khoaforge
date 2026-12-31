# Khả năng tiếp cận

KhoSkill hướng tới giao diện dùng được cho mọi người. Website chưa được bên độc lập đánh giá theo WCAG.

## Mục tiêu

- Hỗ trợ điều hướng bằng bàn phím.
- Đảm bảo độ tương phản màu sắc dễ đọc.
- Cung cấp nhãn cho các thành phần tương tác.
- Tôn trọng tùy chọn giảm chuyển động của hệ điều hành.
- Hỗ trợ giao diện trên nhiều kích thước màn hình.

## Generator

- Mọi lựa chọn dùng được bằng bàn phím. Ô chọn dependency hỗ trợ mũi tên, Enter và Escape.
- Lỗi được nối với ô nhập tương ứng, và nút Generate ZIP đưa tiêu điểm tới lỗi đầu tiên.
- Hộp xác nhận giữ tiêu điểm bên trong, đóng bằng Escape và trả tiêu điểm về nút đã mở nó. Với thao tác xóa, nút Hủy được chọn sẵn.
- Trạng thái được đọc qua `role="status"`. Tệp chỉ được báo là đã tạo khi ZIP đã có.
- Các theme đạt độ tương phản chữ tối thiểu 4.5:1, được kiểm tra tự động.

## Giới hạn đã biết

Component và template trong thư viện giữ màu của thiết kế gốc. Một số màu nhấn, ví dụ tag trạng thái và chữ trang trí, có độ tương phản dưới 4.5:1. Bản Flutter Web hiển thị component trong iframe, nên trình đọc màn hình đọc từng khung riêng.

Một số thành phần và bản xem trước có thể cần cải thiện khả năng tương thích với trình đọc màn hình.

## Báo lỗi tiếp cận

Vui lòng báo cáo vấn đề qua GitHub Issues:

https://github.com/dangkhoa2004/KhoaForge/issues
