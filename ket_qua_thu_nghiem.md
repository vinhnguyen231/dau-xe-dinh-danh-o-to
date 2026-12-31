# Kết quả thực nghiệm Dấu Xe

XE01 đăng ký ở nút 3, sau đó đi qua các nút 9, 17, 25. Khóa băm của XE01 là 19. Nhóm multicast gồm nút 17 và 25. Số nút liên hệ không tính nút hỏi.

## Nút 9 tìm XE01 sau khi xe đi hết lộ trình

| Cách tìm | Các nút phải liên hệ | Số nút | Số tin | Địa chỉ tìm được |
| --- | --- | --- | --- | --- |
| Broadcast | 3, 17, 25 | 3 | 4 | 10.0.25.11:5000 |
| Multicast | 17, 25 | 2 | 3 | 10.0.25.11:5000 |
| Forwarding Pointers | 3 → 17 → 25 | 3 | 5 | 10.0.25.11:5000 |
| Home-based | 3 | 1 | 2 | 10.0.25.11:5000 |
| DHT – Chord | 17 → 25 | 2 | 3 | 10.0.25.11:5000 |
| Hierarchical | Thư mục vùng A → Thư mục gốc → Thư mục vùng B → 25 | 4 | 5 | 10.0.25.11:5000 |

## Số nút liên hệ trung bình khi cả 4 nút lần lượt hỏi

| Cách tìm | Chưa di chuyển | Sau 1 lần | Sau 2 lần | Sau 3 lần |
| --- | --- | --- | --- | --- |
| Broadcast | 3 | 3 | 3 | 3 |
| Multicast | 1,5 (không thấy) | 1,5 (không thấy) | 1,5 | 1,5 |
| Forwarding Pointers | 0,75 | 1,5 | 2,25 | 3 |
| Home-based | 0,75 | 0,75 | 0,75 | 0,75 |
| DHT – Chord | 1,5 | 1,5 | 1,5 | 1,5 |
| Hierarchical | 2,5 | 2,5 | 2,5 | 2,5 |
