"""Lõi của Dấu Xe: 4 nút mạng, ô tô di chuyển và các cách tìm ô tô theo định danh.

Mỗi cách tìm chỉ được đọc bảng của nút đang được hỏi, giống như trong mạng thật. Nút hỏi biết sẵn
định danh xe và nút gốc của xe (nơi xe đăng ký lần đầu), không biết xe đang ở đâu.
"""
import hashlib

NUT = (3, 9, 17, 25)  # theo chiều vòng Chord
VONG = 2 ** 5  # vòng băm 5 bit, vị trí 0 đến 31, đủ chứa nút 25

GOC = "Thư mục gốc"
VUNG_A, VUNG_B = "Thư mục vùng A", "Thư mục vùng B"
CHA = {3: VUNG_A, 9: VUNG_A, 17: VUNG_B, 25: VUNG_B, VUNG_A: GOC, VUNG_B: GOC}

CACH_TIM = {
    "broadcast": "Broadcast",
    "multicast": "Multicast",
    "con_tro": "Forwarding Pointers",
    "home": "Home-based",
    "chord": "DHT – Chord",
    "phan_cap": "Hierarchical",
}

LOAI_XE = {"con": "Xe con", "suv": "SUV 7 chỗ", "ban_tai": "Bán tải", "tai": "Xe tải", "khach": "Xe khách",
           "sieu": "Siêu xe"}
XE_MAU = (("Xe công tác", "con", 3), ("Xe tuyến 1", "khach", 9), ("Xe trình diễn", "sieu", 17),
          ("Xe giao hàng", "tai", 25), ("Xe cứu hộ", "ban_tai", 3))


class LoiThaoTac(ValueError):
    """Lỗi có câu giải thích để hiện cho người dùng."""


def bam(ma):
    """Khóa băm của một định danh trên vòng Chord."""
    return int.from_bytes(hashlib.sha1(ma.encode()).digest(), "big") % VONG


def nut_sau(n):
    return NUT[(NUT.index(n) + 1) % len(NUT)]


def nut_truoc(n):
    return NUT[NUT.index(n) - 1]


def quan_ly(khoa, n):
    """Nút n có giữ khóa này không: khóa nằm trong (nút trước, n] trên vòng."""
    truoc = nut_truoc(n)
    return 0 < (khoa - truoc) % VONG <= (n - truoc) % VONG


def ten_nut(n):
    return f"Nút {n}" if n in NUT else n


class Nut:
    def __init__(self, so):
        self.so = so
        self.xe = {}  # xe đang ở nút này -> địa chỉ
        self.con_tro = {}  # Forwarding Pointers: xe đã rời đi -> nút kế tiếp
        self.home = {}  # Home-based: xe có gốc ở đây -> địa chỉ hiện tại
        self.khoa = {}  # Chord: xe có khóa băm do nút này giữ -> địa chỉ hiện tại

    def cap_dia_chi(self, ma):
        """Cấp địa chỉ còn trống nhỏ nhất. Địa chỉ được dùng lại, định danh thì không."""
        dang_dung = set(self.xe.values())
        for may in range(10, 255):
            dia_chi = f"10.0.{self.so}.{may}:5000"
            if dia_chi not in dang_dung:
                self.xe[ma] = dia_chi
                return dia_chi
        raise LoiThaoTac(f"Nút {self.so} đã hết địa chỉ trống")


class LanTim:
    """Ghi lại từng tin trong một lần tìm. Nút hỏi tra bảng của chính nó nên không tính là liên hệ."""

    def __init__(self, nut_hoi):
        self.nut_hoi = nut_hoi
        self.buoc, self.lien_he = [], []

    def hoi(self, tu, den, noi_dung):
        if den == tu:
            return
        self.buoc.append({"tu": tu, "den": den, "loai": "hoi", "noi_dung": noi_dung})
        if den != self.nut_hoi and den not in self.lien_he:
            self.lien_he.append(den)

    def tra_loi(self, tu, noi_dung):
        if tu != self.nut_hoi:
            self.buoc.append({"tu": tu, "den": self.nut_hoi, "loai": "tra_loi", "noi_dung": noi_dung})


class Mang:
    def __init__(self):
        self.nut = {n: Nut(n) for n in NUT}
        self.thu_muc = {GOC: {}, VUNG_A: {}, VUNG_B: {}}  # xe -> nhánh con đang chứa xe
        self.xe = {}
        self._so_da_cap = 0
        for ten, loai, nut in XE_MAU:
            self.them(ten, loai, nut)

    # --- Yêu cầu 1: quản lý ô tô và di chuyển ---

    def lay(self, ma):
        if ma not in self.xe:
            raise LoiThaoTac(f"Không có xe mang định danh {ma}")
        return self.xe[ma]

    @staticmethod
    def _kiem_nut(n):
        if n not in NUT:
            raise LoiThaoTac(f"Không có nút {n}")

    def them(self, ten, loai, nut):
        self._kiem_nut(nut)
        if loai not in LOAI_XE:
            raise LoiThaoTac("Hãy chọn loại xe")
        ten = " ".join(str(ten).split())[:40]
        if not ten:
            raise LoiThaoTac("Hãy đặt tên cho xe")
        ma = f"XE{self._so_da_cap + 1:02d}"
        dia_chi = self.nut[nut].cap_dia_chi(ma)
        self._so_da_cap += 1  # định danh đã cấp thì không cấp lại, kể cả khi xe bị xóa
        self.xe[ma] = {"ma": ma, "ten": ten, "loai": loai, "nut_goc": nut, "khoa": bam(ma), "hanh_trinh": [nut]}
        self._ghi_dia_chi(ma, dia_chi)
        con = nut
        while cha := CHA.get(con):
            self.thu_muc[cha][ma] = con
            con = cha
        return ma

    def xoa(self, ma):
        self.lay(ma)
        for n in self.nut.values():
            for bang in (n.xe, n.con_tro, n.home, n.khoa):
                bang.pop(ma, None)
        for bang in self.thu_muc.values():
            bang.pop(ma, None)
        del self.xe[ma]

    def di_chuyen(self, ma, dich):
        """Chuyển xe sang nút khác. Trả về những bảng phải cập nhật theo từng cách tìm."""
        xe = self.lay(ma)
        self._kiem_nut(dich)
        cu = xe["hanh_trinh"][-1]
        if dich == cu:
            raise LoiThaoTac(f"{ma} đang ở nút {cu} rồi")
        dia_chi = self.nut[dich].cap_dia_chi(ma)
        dia_chi_cu = self.nut[cu].xe.pop(ma)
        xe["hanh_trinh"].append(dich)

        self.nut[cu].con_tro[ma] = dich
        self.nut[dich].con_tro.pop(ma, None)  # xe quay lại nút cũ: bỏ con trỏ cũ để chuỗi không thành vòng
        giu_khoa = self._ghi_dia_chi(ma, dia_chi)
        thu_muc = self._chuyen_nhanh(ma, dich)
        return {"ma": ma, "tu": cu, "den": dich, "dia_chi_cu": dia_chi_cu, "dia_chi": dia_chi,
                "cap_nhat": {"con_tro": [cu], "home": [xe["nut_goc"]], "chord": [giu_khoa], "phan_cap": thu_muc}}

    def _ghi_dia_chi(self, ma, dia_chi):
        """Báo địa chỉ mới cho nút gốc và cho nút giữ khóa băm."""
        xe = self.xe[ma]
        self.nut[xe["nut_goc"]].home[ma] = dia_chi
        giu_khoa = next(n for n in NUT if quan_ly(xe["khoa"], n))
        self.nut[giu_khoa].khoa[ma] = dia_chi
        return giu_khoa

    def _chuyen_nhanh(self, ma, dich):
        """Ghi từ lá mới đi lên tới thư mục đầu tiên đã biết xe, rồi xóa nhánh cũ."""
        con, cha, da_sua = dich, CHA[dich], []
        while ma not in self.thu_muc[cha]:
            self.thu_muc[cha][ma] = con
            da_sua.append(cha)
            con, cha = cha, CHA[cha]
        nhanh_cu = self.thu_muc[cha][ma]
        self.thu_muc[cha][ma] = con
        da_sua.append(cha)
        while nhanh_cu in self.thu_muc:
            da_sua.append(nhanh_cu)
            nhanh_cu = self.thu_muc[nhanh_cu].pop(ma)
        return da_sua

    # --- Yêu cầu 2: tìm ô tô theo định danh ---

    def tim(self, cach, ma, nut_hoi, nhom=NUT):
        self.lay(ma)
        self._kiem_nut(nut_hoi)
        if cach not in CACH_TIM:
            raise LoiThaoTac("Không có cách tìm này")
        lan = LanTim(nut_hoi)
        if cach == "multicast":
            nhom = [n for n in NUT if n in nhom]
            if not nhom:
                raise LoiThaoTac("Hãy chọn ít nhất một nút cho nhóm multicast")
            dia_chi = self._phat(lan, ma, nhom)
        elif cach == "broadcast":
            dia_chi = self._phat(lan, ma, NUT)
        else:
            dia_chi = getattr(self, f"_tim_{cach}")(lan, ma)
        return {"cach": cach, "ten": CACH_TIM[cach], "ma": ma, "nut_hoi": nut_hoi, "dia_chi": dia_chi,
                "buoc": lan.buoc, "lien_he": lan.lien_he, "so_nut": len(lan.lien_he), "so_tin": len(lan.buoc)}

    def _phat(self, lan, ma, nhom):
        for n in nhom:
            lan.hoi(lan.nut_hoi, n, f"Ai đang giữ {ma}?")
        for n in nhom:
            if dia_chi := self.nut[n].xe.get(ma):
                lan.tra_loi(n, f"{ma} ở đây, địa chỉ {dia_chi}")
                return dia_chi
        return None

    def _tim_con_tro(self, lan, ma):
        n = self.xe[ma]["nut_goc"]
        lan.hoi(lan.nut_hoi, n, f"Đến địa chỉ ban đầu của {ma}")
        while ma not in self.nut[n].xe:
            ke_tiep = self.nut[n].con_tro[ma]
            lan.hoi(n, ke_tiep, f"{ma} đã rời đi, con trỏ chỉ sang nút {ke_tiep}")
            n = ke_tiep
        dia_chi = self.nut[n].xe[ma]
        lan.tra_loi(n, f"{ma} ở đây, địa chỉ {dia_chi}")
        return dia_chi

    def _tim_home(self, lan, ma):
        goc = self.xe[ma]["nut_goc"]
        lan.hoi(lan.nut_hoi, goc, f"Hỏi nút gốc của {ma}")
        dia_chi = self.nut[goc].home[ma]
        lan.tra_loi(goc, f"Địa chỉ mới nhất {ma} báo về là {dia_chi}")
        return dia_chi

    def _tim_chord(self, lan, ma):
        khoa, n = bam(ma), lan.nut_hoi
        while not quan_ly(khoa, n):
            sau = nut_sau(n)
            lan.hoi(n, sau, f"Khóa {khoa} không thuộc ({nut_truoc(n)}, {n}], chuyển cho successor {sau}")
            n = sau
        dia_chi = self.nut[n].khoa[ma]
        lan.tra_loi(n, f"Nút {n} giữ khóa {khoa}, địa chỉ {dia_chi}")
        return dia_chi

    def _tim_phan_cap(self, lan, ma):
        n = lan.nut_hoi
        if ma not in self.nut[n].xe:
            while ma not in self.thu_muc.get(n, ()):
                lan.hoi(n, CHA[n], f"{ten_nut(n)} không có bản ghi {ma}, hỏi lên cấp trên")
                n = CHA[n]
            while n in self.thu_muc:
                con = self.thu_muc[n][ma]
                lan.hoi(n, con, f"Bản ghi {ma} chỉ xuống {ten_nut(con)}")
                n = con
        dia_chi = self.nut[n].xe[ma]
        lan.tra_loi(n, f"{ma} ở đây, địa chỉ {dia_chi}")
        return dia_chi

    # --- Yêu cầu 3: so sánh ---

    def so_sanh(self, ma, nut_hoi, nhom):
        return [self.tim(cach, ma, nut_hoi, nhom) for cach in CACH_TIM]

    def anh_chup(self):
        """Toàn bộ trạng thái để trang web vẽ lại."""
        return {
            "nut": [{"so": n.so, "sau": nut_sau(n.so), "truoc": nut_truoc(n.so), "xe": n.xe, "con_tro": n.con_tro,
                     "home": n.home, "khoa": n.khoa} for n in self.nut.values()],
            "thu_muc": self.thu_muc,
            "xe": [{**x, "nut": x["hanh_trinh"][-1], "dia_chi": self.nut[x["hanh_trinh"][-1]].xe[x["ma"]]}
                   for x in self.xe.values()],
        }
