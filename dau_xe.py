"""Dấu Xe: chạy mô phỏng và điều khiển trên một trang web.

Chạy: nhấp đúp chay_demo.bat, hoặc  py dau_xe.py
"""
import json
import sys
import threading
import time
import webbrowser
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from dinh_danh import CACH_TIM, LOAI_XE, LoiThaoTac, Mang

HOST, CONG = "127.0.0.1", 5020
DIA_CHI = f"http://{HOST}:{CONG}"
THU_MUC_WEB = Path(__file__).resolve().parent / "web"
TRANG = {"/": ("dau_xe.html", "text/html"), "/dau_xe.css": ("dau_xe.css", "text/css"),
         "/dau_xe.js": ("dau_xe.js", "text/javascript")}


class UngDung:
    def __init__(self):
        self.khoa = threading.Lock()  # mỗi yêu cầu web chạy ở một luồng riêng
        self.dung = threading.Event()
        self.so_trang = 0
        self.dat_lai()

    def dat_lai(self):
        self.mang = Mang()
        self.nhat_ky = deque(maxlen=50)

    def ghi(self, noi_dung):
        self.nhat_ky.appendleft(f"{time.strftime('%H:%M:%S')}  {noi_dung}")

    def anh_chup(self):
        return {**self.mang.anh_chup(), "nhat_ky": list(self.nhat_ky), "cach_tim": CACH_TIM, "loai_xe": LOAI_XE}

    def lam(self, yc):
        viec, ket_qua = yc["lam"], None
        with self.khoa:
            if viec == "them":
                ma = self.mang.them(yc["ten"], yc["loai"], yc["nut"])
                self.ghi(f"Thêm {ma} ({self.mang.xe[ma]['ten']}) tại nút {yc['nut']}")
            elif viec == "xoa":
                self.mang.xoa(yc["ma"])
                self.ghi(f"Xóa {yc['ma']}")
            elif viec == "di_chuyen":
                ket_qua = self.mang.di_chuyen(yc["ma"], yc["nut"])
                self.ghi(f"{yc['ma']}: nút {ket_qua['tu']} → {ket_qua['den']}, "
                         f"{ket_qua['dia_chi_cu']} → {ket_qua['dia_chi']}")
            elif viec == "tim":
                ket_qua = [self.mang.tim(yc["cach"], yc["ma"], yc["nut_hoi"], yc["nhom"])]
            elif viec == "so_sanh":
                ket_qua = self.mang.so_sanh(yc["ma"], yc["nut_hoi"], yc["nhom"])
            elif viec == "dat_lai":
                self.dat_lai()
            else:
                raise ValueError(viec)
            # Đổi thành JSON khi còn giữ khóa, vì anh_chup trỏ thẳng vào dữ liệu đang dùng.
            return json.dumps({"ket_qua": ket_qua, "trang_thai": self.anh_chup()}, ensure_ascii=False).encode()

    def tu_thoat(self):
        """Đóng hết trang web quá 10 giây thì tự dừng, không để tiến trình ẩn chạy ngầm."""
        lan_cuoi = time.monotonic() + 50  # chờ trình duyệt mở lần đầu
        while not self.dung.wait(1):
            if self.so_trang > 0:
                lan_cuoi = time.monotonic()
            elif time.monotonic() - lan_cuoi > 10:
                self.dung.set()


class XuLy(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def _dung_host(self):
        # Chặn trang web khác trỏ tên miền về 127.0.0.1 để điều khiển chương trình.
        if self.headers.get("Host") in (f"{HOST}:{CONG}", f"localhost:{CONG}"):
            return True
        self.send_error(403)
        return False

    def _tra(self, kieu, noi_dung, ma=200):
        self.send_response(ma)
        self.send_header("Content-Type", f"{kieu}; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(noi_dung)

    def _tra_loi_thao_tac(self, loi):
        self._tra("application/json", json.dumps({"loi": loi}, ensure_ascii=False).encode(), 400)

    def do_GET(self):
        ung_dung = self.server.ung_dung
        if not self._dung_host():
            return
        if self.path in TRANG:
            tep, kieu = TRANG[self.path]
            self._tra(kieu, (THU_MUC_WEB / tep).read_bytes())
        elif self.path == "/api/trang-thai":
            with ung_dung.khoa:
                du_lieu = json.dumps(ung_dung.anh_chup(), ensure_ascii=False).encode()
            self._tra("application/json", du_lieu)
        elif self.path == "/dang-mo":  # kết nối giữ suốt lúc trang còn mở, để biết khi nào tự dừng
            with ung_dung.khoa:
                ung_dung.so_trang += 1
            try:
                self._tra("text/event-stream", b"")
                while not ung_dung.dung.wait(1):
                    self.wfile.write(b": con mo\n\n")
            except OSError:
                pass
            finally:
                with ung_dung.khoa:
                    ung_dung.so_trang -= 1
        else:
            self.send_error(404)

    def do_POST(self):
        if not self._dung_host():
            return
        # Bắt buộc JSON: trang web khác không gửi được kiểu này nếu không có CORS.
        if self.path != "/lenh" or self.headers.get("Content-Type") != "application/json":
            self.send_error(400)
            return
        try:
            yc = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self._tra("application/json", self.server.ung_dung.lam(yc))
        except LoiThaoTac as loi:
            self._tra_loi_thao_tac(str(loi))
        except (KeyError, TypeError, ValueError):
            self._tra_loi_thao_tac("Yêu cầu không hợp lệ")


class MayChu(ThreadingHTTPServer):
    # Trên Windows, tùy chọn này cho hai chương trình cùng chiếm một cổng, nên phải tắt.
    allow_reuse_address = sys.platform != "win32"
    daemon_threads = True


def main():
    try:
        may_chu = MayChu((HOST, CONG), XuLy)
    except OSError:
        webbrowser.open(DIA_CHI)  # đã chạy sẵn: chỉ mở lại trang
        return
    ung_dung = may_chu.ung_dung = UngDung()
    threading.Thread(target=may_chu.serve_forever, daemon=True).start()
    if "--khong-mo-web" not in sys.argv:
        webbrowser.open(DIA_CHI)
    try:
        ung_dung.tu_thoat()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
