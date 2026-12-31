"use strict";
const $ = (s, goc = document) => goc.querySelector(s);
const cho = (ms) => new Promise((xong) => setTimeout(xong, ms));
const itDong = matchMedia("(prefers-reduced-motion: reduce)");
const KICH_HINH = { con: [92, 33], suv: [98, 41], ban_tai: [108, 40], tai: [126, 53], khach: [140, 49], sieu: [106, 28] };
const MAU_XE = ["#1f9484", "#c98f12", "#6a66b3", "#d06a26", "#be5880", "#74862a", "#2b86b5", "#8a6a4f"];
const MO_TA = {
  broadcast: "Hỏi mọi nút cùng một lúc. Nút đang giữ xe trả lời.",
  multicast: "Chỉ hỏi các nút trong nhóm. Xe ở ngoài nhóm thì không tìm thấy.",
  con_tro: "Đến nơi xe đăng ký, rồi lần theo con trỏ xe để lại ở từng nút.",
  home: "Hỏi nút gốc. Xe đi đâu cũng báo địa chỉ mới về đó.",
  chord: "Đi theo successor quanh vòng tới nút giữ khóa băm của xe.",
  phan_cap: "Hỏi lên thư mục cấp trên tới khi gặp bản ghi, rồi đi xuống.",
};

let tt; // trạng thái máy chủ gửi về
let kq = []; // kết quả của sáu cách tìm, rỗng khi chưa tìm
let nhip = 0; // bản đồ đang ở nhịp nào
let nhipLan = 0; // các làn đã chạy tới nhịp nào, xem lại không làm lùi
let lanChieu = 0; // tăng lên thì lần chiếu đang chạy tự dừng
let dangChieu = false;
let dangBan = false;
const chon = { ma: "XE01", hoi: 9, cach: "con_tro", nhom: new Set([17, 25]), mo: null };

/* ---------- Tiện ích */
function gan(e, thuocTinh, con) {
  for (const [k, v] of Object.entries(thuocTinh))
    if (k.startsWith("on")) e[k] = v;
    else if (v != null && v !== false) e.setAttribute(k, v === true ? "" : v);
  e.append(...con.filter((c) => c != null));
  return e;
}
const tao = (ten, thuocTinh = {}, ...con) => gan(document.createElement(ten), thuocTinh, con);
const ve = (ten, thuocTinh = {}, ...con) => gan(document.createElementNS("http://www.w3.org/2000/svg", ten), thuocTinh, con);
const tenNut = (n) => (typeof n === "number" ? `Nút ${n}` : n);
const xeTheoMa = (ma) => tt.xe.find((x) => x.ma === ma);
const mauXe = (ma) => MAU_XE[(Number(ma.slice(2)) - 1) % MAU_XE.length];
const danhSach = (ds) => (ds.length > 1 ? `${ds.slice(0, -1).join(", ")} và ${ds.at(-1)}` : String(ds[0]));

function hinhXe(x, tiLe) {
  const [w, h] = KICH_HINH[x.loai];
  return ve("svg", { class: "hinh-xe", viewBox: `0 0 ${w} ${h}`, width: w * tiLe, height: h * tiLe, style: `color:${mauXe(x.ma)}`, "aria-hidden": "true" },
    ve("use", { href: "#v-" + x.loai }));
}

function noi(chu, loi = false) {
  $("#loi-ke").textContent = chu;
  $("#loi-ke").classList.toggle("loi", loi);
}

/* Vẽ lại thay toàn bộ phần tử, nên trả con trỏ bàn phím về đúng nút có cùng data-k. */
function giuTieuDiem(lam) {
  const k = document.activeElement?.dataset?.k;
  lam();
  if (k && !document.activeElement?.dataset?.k) $(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}

async function lenh(lam, them = {}) {
  let tra;
  try {
    tra = await fetch("/lenh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lam, ...them }) });
  } catch {
    throw Error("Dấu Xe đã dừng. Hãy mở lại ứng dụng rồi tải lại trang.");
  }
  const d = await tra.json();
  if (!tra.ok) throw Error(d.loi);
  tt = d.trang_thai;
  if (!xeTheoMa(chon.ma)) chon.ma = tt.xe[0]?.ma;
  return d.ket_qua;
}

/* Bỏ qua lần bấm mới khi việc trước chưa xong, để hai việc không chồng lên nhau. */
async function lamViec(viec) {
  if (dangBan) return;
  dangBan = true;
  document.body.classList.add("ban");
  try {
    await viec();
  } catch (loi) {
    noi(loi.message, true);
  }
  dangBan = false;
  document.body.classList.remove("ban");
}

/* ---------- Hình học: vòng băm Chord cũng là đường vành đai */
let kh = {};
function doKhung() {
  const { width: w, height: h } = $("#ban").getBoundingClientRect();
  const rx = w / 2 - 170, r = Math.min(h / 2 - 68, rx), thang = 2 * (rx - r);
  kh = { w, h, cx: w / 2, cy: h / 2, rx, r, thang, dai: 2 * thang + 2 * Math.PI * r };
}
/* Điểm ở vị trí băm v (0 đến 32) trên vành đai: 0 ở giữa cạnh trên, tăng theo chiều kim đồng hồ.
   lech dương là ra ngoài vòng, (nx, ny) là hướng ra ngoài. */
function tren(v, lech = 0) {
  const { cx, cy, r, thang, dai } = kh, cung = Math.PI * r;
  let s = (((v % 32) + 32) % 32) / 32 * dai, x = cx, y = cy, nx = 0, ny = -1;
  if (s < thang / 2) x += s;
  else if ((s -= thang / 2) < cung) [x, nx, ny] = [cx + thang / 2, Math.sin(s / r), -Math.cos(s / r)];
  else if ((s -= cung) < thang) [x, ny] = [cx + thang / 2 - s, 1];
  else if ((s -= thang) < cung) [x, nx, ny] = [cx - thang / 2, -Math.sin(s / r), Math.cos(s / r)];
  else x -= thang / 2 - (s - cung);
  return { x: x + nx * (r + lech), y: y + ny * (r + lech), nx, ny };
}
function viTri(n) {
  if (typeof n === "number") return { ...tren(n, -52), rong: 30, cao: 34 };
  if (n === "Thư mục gốc") return { x: kh.cx, y: kh.cy - 0.42 * kh.r, rong: 50, cao: 22 };
  // Thư mục vùng đứng giữa hai nút của nó. Vùng A hạ thấp để nhánh lên gốc không cắt qua nút 3.
  const [a, b, y] = n === "Thư mục vùng A" ? [viTri(3), viTri(9), 0.4] : [viTri(17), viTri(25), 0.1];
  return { x: (a.x + b.x) / 2 - 20, y: kh.cy + y * kh.r, rong: 50, cao: 22 };
}
const noiDiem = (ds) => "M" + ds.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
const ngoaiO = (p, o) => Math.abs(p.x - o.x) > o.rong || Math.abs(p.y - o.y) > o.cao;

/* Đường của một tin: Chord đi dọc vòng, cách khác đi thẳng hơi cong để hai chiều không đè nhau. */
function duongTin(tu, den, docVong) {
  const a = viTri(tu), b = viTri(den), ds = [];
  const quang = (den - tu + 32) % 32;
  const cong = Math.min(0.12, 44 / Math.hypot(b.x - a.x, b.y - a.y)); // tin đi xa cong ít lại để không chạm cột ở giữa
  const mx = (a.x + b.x) / 2 - (b.y - a.y) * cong, my = (a.y + b.y) / 2 + (b.x - a.x) * cong;
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, u = 1 - t;
    const p = docVong ? tren(tu + quang * t, -52)
      : { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
    if (ngoaiO(p, a) && ngoaiO(p, b)) ds.push(p);
  }
  return ds.length > 1 ? noiDiem(ds) : noiDiem([a, b]);
}

/* ---------- Kết quả tìm */
/* Broadcast và Multicast gửi mọi câu hỏi cùng lúc nên chỉ tốn một nhịp. */
function themNhip(k) {
  const cungLuc = k.cach === "broadcast" || k.cach === "multicast";
  k.buoc.forEach((b, i) => (b.nhip = !cungLuc ? i + 1 : b.loai === "hoi" ? 1 : 2));
  k.cuoi = k.buoc.at(-1)?.nhip ?? 0;
  return k;
}
const dangXem = () => kq.find((k) => k.cach === chon.cach);

function xoaKetQua() {
  lanChieu++;
  dangChieu = false;
  kq = [];
  nhip = nhipLan = 0;
}

/* ---------- Bản đồ */
function veBan() {
  if (!kh.w) return;
  const x = xeTheoMa(chon.ma), k = dangXem(), laChord = chon.cach === "chord";
  const nen = [ve("defs", {}, ...[["mui", "#0b559c"], ["mui-tra", "#17703f"], ["mui-con", "#7a6a45"]].map(([id, mau]) =>
    ve("marker", { id, viewBox: "0 0 10 10", refX: 7, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: "userSpaceOnUse", orient: "auto-start-reverse" },
      ve("path", { d: "M0 0L10 5L0 10z", fill: mau, stroke: "none" }))))];
  const vong = { x: kh.cx - kh.rx, y: kh.cy - kh.r, width: 2 * kh.rx, height: 2 * kh.r, rx: kh.r };
  nen.push(ve("rect", { ...vong, class: "duong" }), ve("rect", { ...vong, class: "vach-duong" }));

  // Cấu trúc mà cách tìm đang xem dựa vào.
  const the = [];
  const ganThe = (n, chu, lop = "") => the.push([n, chu, lop]);
  if (x && chon.cach === "con_tro")
    for (const n of tt.nut) if (n.con_tro[x.ma]) nen.push(ve("path", { class: "con-tro", d: duongTin(n.so, n.con_tro[x.ma]), "marker-end": "url(#mui-con)" }));
  if (x && chon.cach === "home") ganThe(x.nut_goc, `Gốc của ${x.ma}`);
  if (x && laChord) {
    const giu = tt.nut.find((n) => x.ma in n.khoa), rong = (giu.so - giu.truoc + 32) % 32, ds = [];
    for (let i = 0; i <= 40; i++) ds.push(tren(giu.truoc + (rong * i) / 40, -21));
    nen.push(ve("path", { class: "cung-khoa", d: noiDiem(ds) }));
    const p = tren(x.khoa, -21), chu = tren(x.khoa, -44);
    nen.push(ve("circle", { class: "moc-khoa", cx: p.x, cy: p.y, r: 7 }), ve("text", { x: chu.x, y: chu.y + 4 }, `Khóa ${x.khoa}`));
    ganThe(giu.so, "Giữ khóa");
  }
  if (chon.cach === "phan_cap")
    for (const [con, cha] of [[3, "Thư mục vùng A"], [9, "Thư mục vùng A"], [17, "Thư mục vùng B"], [25, "Thư mục vùng B"], ["Thư mục vùng A", "Thư mục gốc"], ["Thư mục vùng B", "Thư mục gốc"]]) {
      const a = viTri(con), b = viTri(cha);
      nen.push(ve("path", { class: "nhanh", d: noiDiem([a, b]) }));
    }

  // Dấu của các tin đã gửi.
  const daGui = k ? k.buoc.filter((b) => b.nhip <= nhip) : [];
  for (const b of daGui) nen.push(vet(b, laChord));
  $("#nen").replaceChildren(...nen);

  const lop = [];
  const lopTrangThai = (n) => (daGui.some((b) => b.loai === "tra_loi" && b.tu === n) ? " tra-loi" : daGui.some((b) => b.loai === "hoi" && b.den === n) && n !== chon.hoi ? " da-hoi" : "") + (chon.mo === n ? " dang-mo" : "");
  for (const n of tt.nut) {
    const p = viTri(n.so), q = tren(n.so, 25);
    lop.push(tao("button", { class: "cot" + lopTrangThai(n.so) + (chon.cach === "multicast" && !chon.nhom.has(n.so) ? " ngoai-nhom" : ""), style: `left:${p.x}px;top:${p.y}px`,
      "data-nut": n.so, "data-k": "cot" + n.so, "aria-label": `Xem bên trong nút ${n.so}`, "aria-expanded": String(chon.mo === n.so), onclick: () => moNut(n.so) }, String(n.so)));
    const ma = Object.keys(n.xe), hien = ma.slice(0, 6);
    lop.push(tao("div", { class: "bai", style: `left:${q.x}px;top:${q.y}px;transform:translate(${(q.nx - 1) * 50}%,${(q.ny - 1) * 50}%);width:${Math.abs(q.nx) > 0.75 ? 146 : Math.min(hien.length + (ma.length > 6), 7) * 74}px` },
      ...hien.map((m) => tao("button", { class: "o-xe" + (m === chon.ma ? " chon" : ""), "data-xe": m, "data-k": "xe" + m, "aria-pressed": String(m === chon.ma), title: `${xeTheoMa(m).ten}, ${n.xe[m]}`, onclick: () => chonXe(m) }, hinhXe(xeTheoMa(m), 0.4), m)),
      ma.length > 6 ? tao("span", { class: "ma" }, `+${ma.length - 6}`) : null));
  }
  if (chon.cach === "phan_cap")
    for (const n of Object.keys(tt.thu_muc)) {
      const p = viTri(n);
      lop.push(tao("button", { class: "thu-muc" + lopTrangThai(n), style: `left:${p.x}px;top:${p.y}px`, "data-nut": n, "data-k": n, "aria-label": `Xem bên trong ${n.toLowerCase()}`, "aria-expanded": String(chon.mo === n), onclick: () => moNut(n) }, n.replace("Thư mục ", "").replace(/^./, (c) => c.toUpperCase())));
    }
  const soThe = {};
  for (const [n, chu, lopThe] of [[chon.hoi, "Nút hỏi", "hoi"], ...the]) {
    const p = viTri(n);
    soThe[n] = (soThe[n] ?? -1) + 1;
    lop.push(tao("span", { class: "the-nut " + lopThe, style: `left:${p.x}px;top:${p.y + (p.ny > 0.8 ? -54 - soThe[n] * 23 : 31 + soThe[n] * 23)}px` }, chu));
  }
  $("#lop").replaceChildren(...lop);
}

const vet = (b, docVong) => ve("path", { class: "vet" + (b.loai === "tra_loi" ? " tra" : ""), d: duongTin(b.tu, b.den, docVong && b.loai === "hoi"), "marker-end": `url(#mui${b.loai === "tra_loi" ? "-tra" : ""})` });

function khungHinh(ms, moi) {
  return new Promise((xong) => {
    let dau;
    const chay = (luc) => {
      dau ??= luc;
      const t = Math.min((luc - dau) / ms, 1);
      if (moi(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) === false || t === 1) xong();
      else requestAnimationFrame(chay);
    };
    requestAnimationFrame(chay);
  });
}

/* Một gói tin chạy từ nút này sang nút kia. */
async function guiTin(b, lan) {
  if (itDong.matches) return;
  const duong = vet(b, chon.cach === "chord"), goi = ve("circle", { class: "goi-tin" + (b.loai === "tra_loi" ? " tra" : ""), r: 8 });
  $("#nen").append(goi);
  const dai = duong.getTotalLength();
  await khungHinh(650, (t) => {
    if (lan !== lanChieu || !goi.isConnected) return false;
    const p = duong.getPointAtLength(dai * t);
    goi.setAttribute("cx", p.x);
    goi.setAttribute("cy", p.y);
  });
  goi.remove();
}

/* Xe chạy theo đường vành đai, chọn chiều ngắn hơn. */
async function laiXe(ma, tu, den) {
  const o = $(`.o-xe[data-xe="${ma}"]`);
  if (!o || itDong.matches) return;
  const x = xeTheoMa(ma), xe = tao("div", { class: "xe-chay" }, hinhXe(x, 0.5));
  const xuoi = (den - tu + 32) % 32, quang = xuoi <= 16 ? xuoi : xuoi - 32;
  o.style.visibility = "hidden";
  $("#lop").append(xe);
  let truoc = tren(tu, 44);
  await khungHinh(700 + Math.abs(quang) * 85, (t) => {
    if (!xe.isConnected) return false;
    const p = tren(tu + quang * t, 44 * Math.max(0, 1 - t * 8, 1 - (1 - t) * 8));
    xe.style.left = p.x + "px";
    xe.style.top = p.y + "px";
    if (Math.abs(p.x - truoc.x) > 0.3) xe.firstChild.style.transform = p.x < truoc.x ? "scaleX(-1)" : "";
    truoc = p;
  });
  xe.remove();
  o.style.visibility = "";
}

function nhay(ds) {
  for (const n of ds) {
    const e = $(`#lop [data-nut="${n}"]`);
    e?.classList.add("nhay");
    e?.addEventListener("animationend", () => e.classList.remove("nhay"), { once: true });
  }
}

/* ---------- Sáu làn */
function veLan() {
  const xong = kq.length && nhipLan >= Math.max(...kq.map((k) => k.cuoi));
  const itNhat = xong ? Math.min(...kq.filter((k) => k.dia_chi).map((k) => k.so_nut)) : -1;
  $("#lan").replaceChildren(...Object.entries(tt.cach_tim).map(([cach, ten]) => {
    const k = kq.find((q) => q.cach === cach), daTinh = new Set(), chip = [];
    let tin = 0;
    for (const b of k?.buoc ?? []) {
      if (b.nhip > nhipLan) break;
      tin++;
      if (b.loai === "tra_loi") continue;
      const tinh = b.den !== k.nut_hoi && !daTinh.has(b.den);
      if (tinh) daTinh.add(b.den);
      chip.push(tao("span", tinh ? { class: b.den === "Thư mục gốc" && "chu" } : { class: "bo" + (b.den === "Thư mục gốc" ? " chu" : ""), title: b.den === k.nut_hoi ? "Không tính: đây là nút hỏi" : "Không tính: nút này đã hỏi rồi" }, String(b.den).replace("Thư mục vùng ", "").replace("Thư mục gốc", "Gốc")));
    }
    const het = k && nhipLan >= k.cuoi;
    if (het) chip.push(k.dia_chi ? tao("span", { class: "duoc", role: "img", "aria-label": "Đã có địa chỉ", title: "Đã có địa chỉ" }, "✓") : tao("span", { class: "truot chu" }, "Không thấy"));
    return tao("div", { class: "lan" + (cach === chon.cach ? " xem" : "") + (het && k.dia_chi && k.so_nut === itNhat ? " it-nhat" : "") },
      tao("div", { class: "o-ten-lan" }, tao("button", { class: "ten", "data-k": "lan" + cach, "aria-pressed": String(cach === chon.cach), onclick: () => xemCach(cach) }, ten), cach === "multicast" ? nhomMulticast() : null),
      tao("div", { class: "chip" }, ...chip),
      tao("span", { class: "so" }, k ? String(daTinh.size) : ""), tao("span", { class: "so tin" }, k ? String(tin) : ""));
  }));
  const tim = kq.filter((k) => k.dia_chi), nhieu = Math.max(...tim.map((k) => k.so_nut));
  const ten = (n) => danhSach(tim.filter((k) => k.so_nut === n).map((k) => k.ten));
  $("#nhan-xet").textContent = !kq.length ? "Bấm Tìm xe để cả sáu cách cùng chạy." : !xong ? "" :
    itNhat === nhieu ? `Các cách tìm được xe đều liên hệ ${nhieu} nút.` : `Ít nút nhất: ${ten(itNhat)} (${itNhat}). Nhiều nhất: ${ten(nhieu)} (${nhieu}).`;
}

const nhomMulticast = () => tao("span", { class: "nhom", role: "group", "aria-label": "Nhóm multicast", title: "Chọn các nút trong nhóm" }, ...tt.nut.map(({ so }) =>
  tao("button", { "data-k": "nhom" + so, "aria-pressed": String(chon.nhom.has(so)), onclick: () => doiNhom(so) }, String(so))));

/* ---------- Từng bước */
function veBuoc() {
  const k = dangXem();
  $("#tua-buoc").textContent = tt.cach_tim[chon.cach];
  $("#mo-ta").textContent = MO_TA[chon.cach];
  $("#dieu-khien").hidden = !k?.buoc.length;
  const nut = $('[data-lam="chay"]'), chu = dangChieu ? "Tạm dừng" : "Chạy";
  nut.title = chu;
  nut.setAttribute("aria-label", chu);
  $("use", nut).setAttribute("href", dangChieu ? "#i-ngung" : "#i-chay");
  $("#buoc").replaceChildren(...(k?.buoc ?? []).map((b) => tao("li", { "data-so": b.nhip, class: (b.loai === "tra_loi" ? "tra" : "") + (b.nhip > nhip ? " chua" : b.nhip === nhip ? " dang" : "") },
    tao("span", {}, tao("b", {}, `${tenNut(b.tu)} → ${tenNut(b.den)} `), b.noi_dung))));
}

function keBuoc() {
  const k = dangXem();
  if (!k) return;
  const b = k.buoc.filter((q) => q.nhip === nhip);
  if (nhip >= k.cuoi)
    noi(`${k.ten}: ${k.dia_chi ? `tìm được ${k.ma} tại ${k.dia_chi}` : `không thấy ${k.ma} trong nhóm`}. ` + (k.so_nut ? `Liên hệ ${k.so_nut} nút, ${k.so_tin} tin.` : `Nút ${k.nut_hoi} có sẵn câu trả lời.`));
  else if (nhip) noi(`Bước ${nhip}/${k.cuoi}. ` + (b.length > 1 ? `Nút ${k.nut_hoi} hỏi nút ${danhSach(b.map((q) => q.den))} cùng lúc.` : `${tenNut(b[0].tu)} → ${tenNut(b[0].den)}: ${b[0].noi_dung}`));
}

/* ---------- Cột phải */
function veBen() {
  $("#ben").replaceChildren(...(chon.mo == null ? benDoiXe() : benNut(chon.mo)));
}

function benDoiXe() {
  return [
    tao("div", { class: "dau-ben" }, tao("h2", {}, `Đội xe (${tt.xe.length})`), tao("button", { "data-k": "them", onclick: moThem }, bieuTuong("cong"), "Thêm xe")),
    ...tt.xe.map((x) => {
      const la = x.ma === chon.ma, ht = x.hanh_trinh;
      return tao("div", { class: "dong-xe" + (la ? " chon" : "") },
        tao("button", { "data-k": "dong" + x.ma, "aria-pressed": String(la), onclick: () => chonXe(x.ma) }, hinhXe(x, 0.42),
          tao("span", {}, tao("span", { class: "ten" }, x.ten), tao("br"), tao("span", { class: "ma" }, `${x.ma}  ${x.dia_chi}`))),
        la ? tao("div", { class: "chi-tiet" },
          tao("div", { class: "chuyen", role: "group", "aria-label": `Chuyển ${x.ma} tới nút` }, "Chuyển tới", ...tt.nut.map(({ so }) =>
            tao("button", { "data-k": "toi" + so, "aria-disabled": so === x.nut ? "true" : null, title: so === x.nut ? "Xe đang ở đây" : null, onclick: () => so !== x.nut && lamViec(() => chuyen(x.ma, so)) }, String(so)))),
          tao("p", { class: "chu-phu" }, `Đăng ký tại nút ${x.nut_goc}. ` + (ht.length > 1 ? `Đã đi: ${(ht.length > 7 ? ["…", ...ht.slice(-6)] : ht).join(" → ")}` : "Chưa di chuyển.")),
          tao("button", { class: "nhe xoa", onclick: () => moXoa(x) }, `Xóa ${x.ma}`)) : null);
    }),
    tao("details", { id: "nhat-ky", open: tt.nhat_ky.length > 0 }, tao("summary", {}, "Nhật ký"), tao("ul", {}, ...(tt.nhat_ky.length ? tt.nhat_ky : ["Chưa có gì."]).slice(0, 12).map((d) => tao("li", {}, d)))),
  ];
}

function benNut(n) {
  const muc = (tua, giai, bang, chu) => {
    const ds = Object.entries(bang);
    return tao("div", { class: "bang" }, tao("h3", {}, tua), tao("p", {}, giai), tao("ul", {}, ...(ds.length ? ds.map(([ma, v]) => tao("li", { class: ma === chon.ma ? "chon" : "" }, tao("b", {}, ma), tao("span", {}, chu(v, ma)))) : [tao("li", { class: "chu-phu" }, "Trống")])));
  };
  const y = (v) => v, dau = tao("div", { class: "dau-ben" }, tao("h2", {}, tenNut(n)), tao("button", { "data-k": "dong-nut", onclick: () => moNut(n) }, bieuTuong("dong"), "Đóng"));
  if (typeof n !== "number") return [dau, muc("Bản ghi", "Mỗi bản ghi chỉ xuống nhánh đang chứa xe.", tt.thu_muc[n], (v) => tenNut(v))];
  const o = tt.nut.find((q) => q.so === n);
  return [dau,
    muc("Xe đang ở đây", "Địa chỉ do nút này cấp.", o.xe, y),
    muc("Con trỏ chuyển tiếp", "Xe đã rời đi và nơi nó tới.", o.con_tro, (v) => `sang nút ${v}`),
    muc("Home", "Xe đăng ký ở đây và địa chỉ mới nhất.", o.home, y),
    muc("Khóa Chord", `Giữ khóa từ ${(o.truoc + 1) % 32} đến ${n}. Successor là nút ${o.sau}.`, o.khoa, (v, ma) => `khóa ${xeTheoMa(ma).khoa}, ${v}`)];
}

const bieuTuong = (ten) => ve("svg", { "aria-hidden": "true" }, ve("use", { href: "#i-" + ten }));

/* ---------- Vẽ lại tất cả */
function veLai() {
  giuTieuDiem(() => {
    const doi = (o, ds, gt) => {
      o.replaceChildren(...ds.map(([v, chu]) => tao("option", { value: v }, chu)));
      o.value = gt;
    };
    doi($("#nut-hoi"), tt.nut.map((n) => [n.so, `Nút ${n.so}`]), chon.hoi);
    doi($("#xe-tim"), tt.xe.map((x) => [x.ma, `${x.ma}, ${x.ten}`]), chon.ma);
    veBan();
    veLan();
    veBuoc();
    veBen();
  });
}

/* ---------- Chiếu từng nhịp */
async function toiNhip(lan) {
  const k = dangXem(), tin = k.buoc.filter((b) => b.nhip === nhip + 1);
  await Promise.all(tin.length && !itDong.matches ? tin.map((b) => guiTin(b, lan)) : [cho(500)]);
  if (lan !== lanChieu) return false;
  nhip++;
  nhipLan = Math.max(nhipLan, nhip);
  veLai();
  keBuoc();
  nhay(tin.map((b) => b.den));
  return true;
}

async function chieu(tu, den) {
  const lan = ++lanChieu;
  nhip = tu;
  dangChieu = true;
  veLai();
  while (nhip < den) {
    if (!(await toiNhip(lan))) return;
    await cho(280);
    if (lan !== lanChieu) return;
  }
  dangChieu = false;
  keBuoc();
  veBuoc();
}

function dungChieu() {
  lanChieu++;
  dangChieu = false;
}

/* ---------- Việc người dùng làm */
async function timXe() {
  if (!chon.ma) throw Error("Chưa có xe nào. Bấm Thêm xe trước.");
  const ds = await lenh("so_sanh", { ma: chon.ma, nut_hoi: chon.hoi, nhom: [...chon.nhom] });
  xoaKetQua();
  kq = ds.map(themNhip);
  noi(`Nút ${chon.hoi} tìm ${chon.ma}.`);
  chieu(0, Math.max(...kq.map((k) => k.cuoi)));
}

async function chuyen(ma, nut) {
  const tu = xeTheoMa(ma).nut;
  xoaKetQua();
  chon.ma = ma;
  const d = await lenh("di_chuyen", { ma, nut });
  veLai();
  noi(`${ma} rời nút ${tu}, sang nút ${nut}.`);
  await laiXe(ma, tu, nut);
  const { con_tro, home, chord, phan_cap } = d.cap_nhat;
  noi(`${ma} có địa chỉ mới ${d.dia_chi}. Đã ghi con trỏ ở nút ${con_tro}, home ở nút ${home}, khóa ở nút ${chord} và ${phan_cap.length} thư mục.`);
  nhay({ con_tro, home, chord, phan_cap }[chon.cach] ?? [nut]);
}

function doi(lam) {
  if (dangBan) return;
  lam();
  xoaKetQua();
  noi("");
  veLai();
}
const chonXe = (ma) => ma !== chon.ma ? doi(() => (chon.ma = ma)) : null;

function doiNhom(so) {
  if (chon.nhom.has(so) && chon.nhom.size === 1) return noi("Nhóm multicast cần ít nhất một nút.", true);
  doi(() => {
    chon.nhom.has(so) ? chon.nhom.delete(so) : chon.nhom.add(so);
    chon.cach = "multicast";
  });
}

function xemCach(cach) {
  if (dangBan) return;
  chon.cach = cach;
  if (!kq.length) return veLai();
  chieu(0, Math.max(dangXem().cuoi, nhipLan < Math.max(...kq.map((k) => k.cuoi)) ? Math.max(...kq.map((k) => k.cuoi)) : 0));
}

function moNut(n) {
  chon.mo = chon.mo === n ? null : n;
  veLai();
}

$("#cau-hoi").onsubmit = (e) => {
  e.preventDefault();
  lamViec(timXe);
};
$("#nut-hoi").onchange = (e) => doi(() => (chon.hoi = Number(e.target.value)));
$("#xe-tim").onchange = (e) => doi(() => (chon.ma = e.target.value));
$("#kich-ban").onclick = () => lamViec(async () => {
  if (!chon.ma) throw Error("Chưa có xe nào. Bấm Thêm xe trước.");
  const vong = tt.nut.map((n) => n.so), dau = vong.indexOf(xeTheoMa(chon.ma).nut);
  for (let i = 1; i <= 3; i++) {
    await chuyen(chon.ma, vong[(dau + i) % 4]);
    await cho(900);
  }
  await timXe();
});
$("#dat-lai").onclick = () => lamViec(async () => {
  await lenh("dat_lai");
  Object.assign(chon, { ma: "XE01", hoi: 9, mo: null });
  xoaKetQua();
  noi("Đã đặt lại năm xe mẫu.");
  veLai();
});
$("#dieu-khien").onclick = (e) => {
  const lam = e.target.closest("button")?.dataset.lam, k = dangXem();
  if (!lam || !k) return;
  if (lam === "chay" && dangChieu) {
    dungChieu();
    return veLai();
  }
  const tiep = nhip < k.cuoi ? nhip : 0;
  if (lam === "chay" || lam === "dau") return chieu(lam === "dau" ? 0 : tiep, k.cuoi);
  dungChieu();
  if (lam === "toi") return nhip < k.cuoi && toiNhip(lanChieu);
  nhip = Math.max(0, Math.min(nhip, k.cuoi) - 1);
  veLai();
  nhip ? keBuoc() : noi(`Nút ${k.nut_hoi} tìm ${k.ma}.`);
};

/* ---------- Hộp thoại */
document.querySelectorAll("[data-dong]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
function moThem() {
  const luaChon = (ten, ds, macDinh) => ds.map(([gt, ...con]) => tao("label", {}, tao("input", { type: "radio", name: ten, value: gt, checked: gt === macDinh }), ...con));
  $("#chon-loai").replaceChildren(...luaChon("loai", Object.entries(tt.loai_xe).map(([loai, ten]) => [loai, hinhXe({ loai, ma: "XE01" }, 0.7), ten]), "con"));
  $("#chon-nut").replaceChildren(...luaChon("nut", tt.nut.map((n) => [n.so, String(n.so)]), chon.hoi));
  $("#hop-them form").reset();
  $("#hop-them").showModal();
}
$("#hop-them form").onsubmit = (e) => {
  const f = new FormData(e.target);
  lamViec(async () => {
    await lenh("them", { ten: f.get("ten"), loai: f.get("loai"), nut: Number(f.get("nut")) });
    xoaKetQua();
    const x = tt.xe.at(-1);
    chon.ma = x.ma;
    veLai();
    noi(`Đã thêm ${x.ten}, định danh ${x.ma}, địa chỉ ${x.dia_chi}.`);
  });
};
function moXoa(x) {
  $("#tua-xoa").textContent = `Xóa ${x.ten} (${x.ma})?`;
  $("#hop-xoa form").onsubmit = () => lamViec(async () => {
    await lenh("xoa", { ma: x.ma });
    xoaKetQua();
    veLai();
    noi(`Đã xóa ${x.ten} (${x.ma}).`);
  });
  $("#hop-xoa").showModal();
}

/* ---------- Mở trang */
new EventSource("/dang-mo"); // giữ kết nối để chương trình biết trang còn mở
fetch("/api/trang-thai").then((t) => t.json()).then((d) => {
  tt = d;
  chon.ma = tt.xe[0]?.ma;
  veLai();
  noi("Chọn một xe rồi chuyển nút, hoặc bấm Tìm xe. Bấm vào cột cây số để xem bên trong nút.");
  new ResizeObserver(() => {
    doKhung();
    veBan();
  }).observe($("#ban"));
});
