"""Kiểm tra lõi và chạy thực nghiệm so sánh. Chạy: py thu_nghiem.py

Kết quả thực nghiệm được ghi vào ket_qua_thu_nghiem.md để lấy số liệu làm slide.
"""
import random
import sys
from pathlib import Path

from dinh_danh import CACH_TIM, GOC, NUT, VUNG_A, VUNG_B, LoiThaoTac, Mang, bam, quan_ly

LO_TRINH = (9, 17, 25)  # XE01 đăng ký ở nút 3 rồi đi qua 3 nút này
NHOM = (17, 25)


def bi_tu_choi(ham, *tham_so):
    try:
        ham(*tham_so)
    except LoiThaoTac:
        return True
    return False


def kiem_tra():
    # Mỗi khóa trên vòng thuộc đúng một nút.
    assert all(sum(quan_ly(k, n) for n in NUT) == 1 for k in range(32))
    assert [next(n for n in NUT if quan_ly(k, n)) for k in (0, 3, 4, 9, 10, 25, 26, 31)] == [3, 3, 9, 9, 17, 25, 3, 3]

    # Đường đi tính tay cho XE01: 3 -> 9 -> 17 -> 25, nút 9 hỏi.
    m = Mang()
    for dich in LO_TRINH:
        m.di_chuyen("XE01", dich)
    di = {c: m.tim(c, "XE01", 9, NHOM)["lien_he"] for c in CACH_TIM}
    assert di["broadcast"] == [3, 17, 25]
    assert di["multicast"] == [17, 25]
    assert di["con_tro"] == [3, 17, 25]  # tin đi 9, 3, 9, 17, 25. Nút 9 là nút hỏi nên không tính
    assert di["home"] == [3]
    assert di["phan_cap"] == [VUNG_A, GOC, VUNG_B, 25]
    giu = next(n for n in NUT if quan_ly(bam("XE01"), n))
    assert di["chord"] == ([] if giu == 9 else [n for n in (17, 25, 3)][:(17, 25, 3).index(giu) + 1])
    assert m.tim("multicast", "XE01", 3, (3, 9))["dia_chi"] is None  # xe ở ngoài nhóm

    # Xe quay lại nút cũ không tạo vòng con trỏ.
    m.di_chuyen("XE01", 3)
    assert m.tim("con_tro", "XE01", 9)["lien_he"] == [3]

    # Định danh đã xóa không được cấp lại, dữ liệu sai bị từ chối.
    m.xoa("XE05")
    assert m.them("Xe mới", "con", 9) == "XE06"
    assert bi_tu_choi(m.di_chuyen, "XE01", 3) and bi_tu_choi(m.di_chuyen, "XE01", 4)
    assert bi_tu_choi(m.tim, "home", "XE05", 3) and bi_tu_choi(m.them, "  ", "con", 3)
    assert bi_tu_choi(m.them, "Xe lạ", "tàu", 3)
    assert bi_tu_choi(m.tim, "multicast", "XE01", 3, ())

    # Sau 3000 thao tác ngẫu nhiên, mọi cách tìm vẫn ra đúng địa chỉ từ mọi nút hỏi.
    ngau_nhien = random.Random(4)
    m = Mang()
    for _ in range(3000):
        ma = ngau_nhien.choice(list(m.xe))
        viec = ngau_nhien.random()
        if viec < 0.03 and len(m.xe) > 2:
            m.xoa(ma)
            continue
        if viec < 0.06:
            m.them("Xe thử", "con", ngau_nhien.choice(NUT))
            continue
        hien_tai = m.xe[ma]["hanh_trinh"][-1]
        m.di_chuyen(ma, ngau_nhien.choice([n for n in NUT if n != hien_tai]))
        dung = next(n.xe[ma] for n in m.nut.values() if ma in n.xe)
        assert sum(ma in n.xe for n in m.nut.values()) == 1
        for hoi in NUT:
            for cach in CACH_TIM:
                assert m.tim(cach, ma, hoi)["dia_chi"] == dung, (cach, ma, hoi)


def bang(tieu_de, dong):
    return "\n".join(["| " + " | ".join(map(str, d)) + " |" for d in (tieu_de, ["---"] * len(tieu_de), *dong)])


def so(x):
    return f"{x:g}".replace(".", ",")


def thuc_nghiem():
    m = Mang()
    theo_buoc = {c: [] for c in CACH_TIM}
    for i in range(len(LO_TRINH) + 1):
        if i:
            m.di_chuyen("XE01", LO_TRINH[i - 1])
        for c in CACH_TIM:
            kq = [m.tim(c, "XE01", hoi, NHOM) for hoi in NUT]
            tb = so(sum(k["so_nut"] for k in kq) / len(NUT))
            theo_buoc[c].append(tb if kq[0]["dia_chi"] else f"{tb} (không thấy)")
    cuoi = [(k["ten"],
             (", " if k["cach"] in ("broadcast", "multicast") else " → ").join(map(str, k["lien_he"])) or "không cần",
             k["so_nut"], k["so_tin"], k["dia_chi"] or "không thấy") for k in m.so_sanh("XE01", 9, NHOM)]
    return "\n\n".join([
        "# Kết quả thực nghiệm Dấu Xe",
        f"XE01 đăng ký ở nút 3, sau đó đi qua các nút {', '.join(map(str, LO_TRINH))}. "
        f"Khóa băm của XE01 là {bam('XE01')}. Nhóm multicast gồm nút {' và '.join(map(str, NHOM))}. "
        "Số nút liên hệ không tính nút hỏi.",
        "## Nút 9 tìm XE01 sau khi xe đi hết lộ trình",
        bang(["Cách tìm", "Các nút phải liên hệ", "Số nút", "Số tin", "Địa chỉ tìm được"], cuoi),
        "## Số nút liên hệ trung bình khi cả 4 nút lần lượt hỏi",
        bang(["Cách tìm", "Chưa di chuyển", "Sau 1 lần", "Sau 2 lần", "Sau 3 lần"],
             [[CACH_TIM[c], *v] for c, v in theo_buoc.items()]),
    ]) + "\n"


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    kiem_tra()
    ket_qua = thuc_nghiem()
    Path(__file__).with_name("ket_qua_thu_nghiem.md").write_text(ket_qua, encoding="utf-8")
    print("Mọi kiểm tra đều đạt.\n\n" + ket_qua)
