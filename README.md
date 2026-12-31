# Dấu Xe

Mô phỏng 4 nút mạng (3, 9, 17, 25) và các ô tô di chuyển giữa chúng. Mỗi ô tô có định danh cố định, còn địa chỉ đổi theo nút. Chương trình tìm địa chỉ hiện tại bằng nhiều cách rồi so sánh số nút phải liên hệ. Bài thực hành 04: Định danh.

![Dấu Xe đang so sánh sáu cách tìm: hồ ở giữa, bốn nút là bốn trạm bên đường vành đai](anh/giao_dien.png)

## Cách 1: tải bản .exe (Windows x64)

Vào mục **Releases**, tải `DauXe.exe` rồi nhấp đúp. Trình duyệt tự mở trang của ứng dụng. Không cần cài Python. Tệp chưa ký số nên Windows có thể cảnh báo: chọn **More info > Run anyway**.

## Cách 2: chạy từ mã nguồn

Cần Python 3.10 trở lên, không cần cài thêm thư viện. Nhấp đúp `chay_demo.bat` hoặc chạy `py dau_xe.py`.

Đóng trang khoảng 10 giây thì chương trình tự dừng. Dữ liệu không được lưu lại giữa các lần chạy.

Chạy kiểm tra và thực nghiệm: `py thu_nghiem.py`. Số liệu được ghi vào `ket_qua_thu_nghiem.md`.

## Sử dụng

Bấm **Trình diễn** để xem trọn bài trong khoảng 90 giây: xe đi qua 3 nút, lần lượt sáu cách tìm, rồi so sánh.

Muốn tự làm thì đi theo ba màn:

| Màn | Làm gì |
|---|---|
| 1. Di chuyển xe | Chọn xe, bấm số nút. Định danh giữ nguyên, địa chỉ lật sang số mới. Xe để lại biển chỉ đường ở nút cũ và báo địa chỉ về nhà |
| 2. Tìm xe | Chọn nút hỏi, chọn một trong sáu cách. Các nút trả lời bằng bong bóng thoại. Có thể dừng, lùi, tiến từng bước và đổi tốc độ |
| 3. So sánh | Cả sáu cách cùng đi tìm một xe, cuối cùng xếp theo số nút phải hỏi |

Bấm vào một trạm hoặc đám mây để xem bảng bên trong nút đó.

Đường vành đai quanh hồ cũng là vòng băm Chord: vị trí 0 ở xa nhất, tăng theo chiều kim đồng hồ. Đám mây là các thư mục trong cách phân cấp.

| Tên trên màn hình | Tên kỹ thuật |
|---|---|
| Hỏi tất cả | Broadcast |
| Hỏi một nhóm | Multicast |
| Lần theo dấu | Forwarding Pointers |
| Hỏi về nhà | Home-based |
| Tra theo vòng | DHT – Chord, chỉ dùng successor |
| Hỏi lên cấp trên | Hierarchical |

## Slide

[`Slide_Dau_Xe.pptx`](Slide_Dau_Xe.pptx): 8 slide về bài toán, sáu cách tìm, kết quả thực nghiệm và demo. Slide 7 có video quay trọn nút Trình diễn; nút **Mở ứng dụng** ở đó chạy `chay_demo.bat` nên cần để tệp slide trong thư mục này. Nhấn F5 để xem đủ hiệu ứng, mỗi lần bấm là sang slide tiếp theo. Chuyển cảnh Morph cần PowerPoint 2019 trở lên hoặc Microsoft 365, bản cũ hơn sẽ thay bằng mờ dần. Lời thuyết trình nằm trong phần ghi chú.

## Yêu cầu đề bài nằm ở đâu

| Yêu cầu | Trên trang | Trong `dinh_danh.py` |
|---|---|---|
| 1. Quản lý, di chuyển, cập nhật địa chỉ | Màn 1 | `them`, `xoa`, `di_chuyen` |
| 2. Broadcast, Multicast | Màn 2 | `_phat` |
| 2. Forwarding Pointers | Màn 2 | `_tim_con_tro` |
| 2. Home-based | Màn 2 | `_tim_home` |
| 2. DHT – Chord | Màn 2 | `_tim_chord` |
| 2. Hierarchical | Màn 2 | `_tim_phan_cap` |
| 3. Đi qua 3 nút, hiện quá trình, so sánh | **Trình diễn**, màn 3 | `so_sanh` |

## Quy ước

- Nút hỏi chỉ biết định danh xe và nút gốc, tức là nơi xe đăng ký lần đầu.
- Số nút liên hệ là số nút khác nhau nhận được câu hỏi, không tính nút hỏi. Thư mục trong cách phân cấp cũng tính là một nút.
- Việc tìm kết thúc khi biết địa chỉ hiện tại, chưa tính bước kết nối tới xe sau đó.
- Chord dùng vòng 5 bit (0 đến 31). Khóa băm là SHA-1 của định danh, lấy dư cho 32. Mỗi nút giữ các khóa nằm sau nút trước nó, tới hết số của nó.
- Cây thư mục: gốc, vùng A gồm nút 3 và 9, vùng B gồm nút 17 và 25.
- Địa chỉ có thể cấp lại cho xe khác. Định danh thì không, kể cả khi xe đã bị xóa.
