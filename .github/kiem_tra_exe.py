"""Mở tệp .exe vừa đóng gói, cho một xe đi qua 3 nút rồi so sánh, sau đó chờ nó tự dừng."""
import json
import subprocess
import sys
import time
import urllib.request

GOC = "http://127.0.0.1:5020"


def goi(duong_dan, yc=None):
    du_lieu = yc and json.dumps(yc).encode()
    yeu_cau = urllib.request.Request(GOC + duong_dan, du_lieu, {"Content-Type": "application/json"})
    with urllib.request.urlopen(yeu_cau, timeout=3) as tra:
        return tra.read().decode()


p = subprocess.Popen([sys.argv[1], "--khong-mo-web"])
try:
    for _ in range(60):
        try:
            trang = goi("/")
            break
        except OSError:
            time.sleep(1)
    else:
        sys.exit("Ứng dụng không mở được cổng 5020")
    assert "Dấu Xe" in trang
    for tep in ("/dau_xe.css", "/dau_xe.js", "/canh.js"):
        goi(tep)
    for nut in (9, 17, 25):
        goi("/lenh", {"lam": "di_chuyen", "ma": "XE01", "nut": nut})
    kq = json.loads(goi("/lenh", {"lam": "so_sanh", "ma": "XE01", "nut_hoi": 9, "nhom": [17, 25]}))["ket_qua"]
    assert {k["cach"]: k["so_nut"] for k in kq} == {
        "broadcast": 3, "multicast": 2, "con_tro": 3, "home": 1, "chord": 2, "phan_cap": 4}, kq
    p.wait(90)  # không có trang nào mở nên ứng dụng phải tự dừng
    print("Tệp .exe chạy đúng và tự dừng.")
finally:
    p.kill()
