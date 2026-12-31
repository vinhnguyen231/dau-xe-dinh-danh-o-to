# Dấu Xe

Mô phỏng 4 nút mạng (3, 9, 17, 25) và các ô tô di chuyển giữa chúng. Mỗi ô tô có định danh cố định, còn địa chỉ đổi theo nút. Chương trình tìm địa chỉ hiện tại bằng nhiều cách rồi so sánh số nút phải liên hệ. Bài thực hành 04: Định danh.

![Giao diện Dấu Xe: nút 9 tìm XE01 bằng con trỏ chuyển tiếp, bên dưới là kết quả của sáu cách tìm](anh/giao_dien.png)

## Cách 1: tải bản .exe (Windows x64)

Vào mục **Releases**, tải `DauXe.exe` rồi nhấp đúp. Trình duyệt tự mở http://127.0.0.1:5020. Không cần cài Python. Tệp chưa ký số nên Windows có thể cảnh báo: chọn **More info > Run anyway**.

## Cách 2: chạy từ mã nguồn

Cần Python 3.10 trở lên, không cần cài thêm thư viện. Nhấp đúp `chay_demo.bat` hoặc chạy `py dau_xe.py`.

Đóng trang khoảng 10 giây thì chương trình tự dừng. Dữ liệu không được lưu lại giữa các lần chạy.

Chạy kiểm tra và thực nghiệm: `py thu_nghiem.py`. Số liệu được ghi vào `ket_qua_thu_nghiem.md`.

## Sử dụng

Đường vành đai trên bản đồ cũng là vòng băm Chord: vị trí 0 ở giữa cạnh trên, tăng theo chiều kim đồng hồ. Mỗi cột cây số là một nút mạng. Xe chạy trên đường, tin nhắn đi bên trong vòng.

| Muốn làm gì | Bấm vào đâu |
|---|---|
| Chuyển xe sang nút khác | Chọn xe, bấm số nút ở mục **Chuyển tới** |
| Tìm một xe | Chọn nút hỏi và xe ở đầu trang, bấm **Tìm xe**. Cả sáu cách cùng chạy |
| Xem đường đi của một cách tìm | Bấm vào tên cách tìm đó |
| Dừng, đi từng bước để giải thích | Các nút ở góc phải mục từng bước |
| Xem bảng bên trong một nút hoặc thư mục | Bấm vào cột cây số hoặc thư mục trên bản đồ |
| Đổi nhóm multicast | Các số cạnh tên **Multicast** |
| Chạy kịch bản của yêu cầu 3 | **Cho xe qua 3 nút rồi tìm** |

Trong sáu làn, ô viền xám là lần chuyển qua chính nút hỏi nên không tính. Broadcast và Multicast gửi mọi câu hỏi cùng lúc nên chỉ tốn một bước.

## Yêu cầu đề bài nằm ở đâu

| Yêu cầu | Trên trang | Trong `dinh_danh.py` |
|---|---|---|
| 1. Quản lý, di chuyển, cập nhật địa chỉ | **Đội xe**, **Chuyển tới**, **Nhật ký** | `them`, `xoa`, `di_chuyen` |
| 2. Broadcast, Multicast | Làn cùng tên | `_phat` |
| 2. Forwarding Pointers | Làn cùng tên | `_tim_con_tro` |
| 2. Home-based | Làn cùng tên | `_tim_home` |
| 2. DHT – Chord, chỉ dùng successor | Làn cùng tên | `_tim_chord` |
| 2. Hierarchical | Làn cùng tên | `_tim_phan_cap` |
| 3. Đi qua 3 nút, hiện quá trình, so sánh | **Cho xe qua 3 nút rồi tìm** | `so_sanh` |

## Quy ước

- Nút hỏi chỉ biết định danh xe và nút gốc, tức là nơi xe đăng ký lần đầu.
- Số nút liên hệ là số nút khác nhau nhận được câu hỏi, không tính nút hỏi. Thư mục trong cách phân cấp cũng tính là một nút.
- Việc tìm kết thúc khi biết địa chỉ hiện tại, chưa tính bước kết nối tới xe sau đó.
- Chord dùng vòng 5 bit (0 đến 31). Khóa băm là SHA-1 của định danh, lấy dư cho 32. Mỗi nút giữ các khóa nằm sau nút trước nó, tới hết số của nó.
- Cây thư mục: gốc, vùng A gồm nút 3 và 9, vùng B gồm nút 17 và 25.
- Địa chỉ có thể cấp lại cho xe khác. Định danh thì không, kể cả khi xe đã bị xóa.
