# Dấu Xe

Mô phỏng 4 nút mạng (3, 9, 17, 25) và các ô tô di chuyển giữa chúng. Mỗi ô tô có định danh cố định, còn địa chỉ đổi theo nút. Chương trình tìm địa chỉ hiện tại bằng nhiều cách rồi so sánh số nút phải liên hệ. Bài thực hành 04: Định danh.

Đây là bản thô: đủ chức năng, chưa làm giao diện.

## Cách 1: tải bản .exe (Windows x64)

Vào mục **Releases**, tải `DauXe.exe` rồi nhấp đúp. Trình duyệt tự mở http://127.0.0.1:5020. Không cần cài Python. Tệp chưa ký số nên Windows có thể cảnh báo: chọn **More info > Run anyway**.

## Cách 2: chạy từ mã nguồn

Cần Python 3.10 trở lên, không cần cài thêm thư viện. Nhấp đúp `chay_demo.bat` hoặc chạy `py dau_xe.py`.

Đóng trang khoảng 10 giây thì chương trình tự dừng. Dữ liệu không được lưu lại giữa các lần chạy.

Chạy kiểm tra và thực nghiệm: `py thu_nghiem.py`. Số liệu được ghi vào `ket_qua_thu_nghiem.md`.

## Yêu cầu đề bài nằm ở đâu

| Yêu cầu | Trên trang | Trong `dinh_danh.py` |
|---|---|---|
| 1. Quản lý, di chuyển, cập nhật địa chỉ | Bảng **Ô tô**, **Nhật ký di chuyển** | `them`, `xoa`, `di_chuyen` |
| 2. Broadcast, Multicast | **Tìm xe** | `_phat` |
| 2. Forwarding Pointers | **Tìm xe** | `_tim_con_tro` |
| 2. Home-based | **Tìm xe** | `_tim_home` |
| 2. DHT – Chord, chỉ dùng successor | **Tìm xe** | `_tim_chord` |
| 2. Hierarchical | **Tìm xe** | `_tim_phan_cap` |
| 3. Đi qua 3 nút, hiện quá trình, so sánh | **Cho xe qua 3 nút rồi so sánh** | `so_sanh` |

## Quy ước

- Nút hỏi chỉ biết định danh xe và nút gốc, tức là nơi xe đăng ký lần đầu.
- Số nút liên hệ là số nút khác nhau nhận được câu hỏi, không tính nút hỏi. Thư mục trong cách phân cấp cũng tính là một nút.
- Việc tìm kết thúc khi biết địa chỉ hiện tại, chưa tính bước kết nối tới xe sau đó.
- Chord dùng vòng 5 bit (0 đến 31). Khóa băm là SHA-1 của định danh, lấy dư cho 32. Mỗi nút giữ các khóa nằm sau nút trước nó, tới hết số của nó.
- Cây thư mục: gốc, vùng A gồm nút 3 và 9, vùng B gồm nút 17 và 25.
- Địa chỉ có thể cấp lại cho xe khác. Định danh thì không, kể cả khi xe đã bị xóa.
