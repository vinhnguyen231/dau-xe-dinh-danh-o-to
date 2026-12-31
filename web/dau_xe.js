"use strict";
/* Mỗi cách tìm có tên đời thường, màu riêng và cách giải thích riêng. */
const CACH = {
  broadcast: { ten: "Hỏi tất cả", mau: "#5cc8ff", hinh: "i-loa", ta: "Hỏi mọi nút cùng một lúc. Nút nào đang giữ xe thì trả lời." },
  multicast: { ten: "Hỏi một nhóm", mau: "#3fe0b4", hinh: "i-nhom", ta: "Chỉ hỏi các nút trong nhóm. Đỡ tốn hơn, nhưng xe ở ngoài nhóm thì không thấy." },
  con_tro: { ten: "Lần theo dấu", mau: "#ffb13d", hinh: "i-dau", ta: "Xe rời nút nào thì để lại một biển chỉ đường. Cứ theo biển mà tìm." },
  home: { ten: "Hỏi về nhà", mau: "#ff94b4", hinh: "i-nha", ta: "Xe đi đâu cũng báo địa chỉ mới về nhà. Muốn tìm thì hỏi nhà." },
  chord: { ten: "Tra theo vòng", mau: "#bda4ff", hinh: "i-vong", ta: "Định danh được băm thành một số từ 0 đến 31. Đi quanh vòng tới nút giữ số đó." },
  phan_cap: { ten: "Hỏi lên cấp trên", mau: "#c5e85c", hinh: "i-cay", ta: "Vùng mình không có xe thì hỏi lên cấp trên, rồi theo chỉ dẫn đi xuống." },
};
const LUC = "#6ff0a0";

let tt; // trạng thái máy chủ gửi về
let kq = null; // kết quả của sáu cách tìm, null khi trạng thái đã đổi
let nhip = 0; // cách đang xem đã chạy tới nhịp nào
let lan = 0; // tăng lên thì mọi việc đang chiếu tự dừng
let dangChieu = false;
let dangTrinhDien = false;
let dangLai = false;
const chon = { ma: null, hoi: 9, cach: null, nhom: [17, 25], man: 1, mo: null };

/* ---------- Tiện ích */
const xeTheoMa = (ma) => tt.xe.find((x) => x.ma === ma);
const nutSo = (n) => tt.nut.find((q) => q.so === n);
const tenNut = (n) => (typeof n === "number" ? `Nút ${n}` : n.replace("Thư mục ", "").replace(/^./, (c) => c.toUpperCase()));
const tenNgan = (n) => (typeof n === "number" ? String(n) : tenNut(n).replace("Vùng ", ""));
const danhSach = (ds) => (ds.length > 1 ? `${ds.slice(0, -1).join(", ")} và ${ds.at(-1)}` : String(ds[0]));

/* Lời thuyết minh: câu cũ trôi lên, câu mới hiện từ dưới. */
function ke(chu, loi = false) {
  const khung = $("#loi-ke"), cu = khung.lastElementChild;
  if (cu?.textContent === chu) return;
  for (const e of khung.children) {
    e.classList.add("di");
    setTimeout(() => e.remove(), 220);
  }
  khung.append(tao("p", { class: loi ? "loi" : null }, chu));
}

/* Chữ lật từng ký tự như bảng giờ ở nhà ga. Chỉ ký tự nào đổi mới lật. */
function latChu(e, chu) {
  const cu = e.getAttribute("aria-label") ?? "";
  if (cu === chu) return;
  e.setAttribute("aria-label", chu);
  e.replaceChildren(...[...chu].map((c, i) => tao("span", { class: cu && cu[i] !== c ? "lat" : null, style: `--i:${i}`, "aria-hidden": "true" }, c)));
}
function demSo(e, so) {
  if (e.textContent === String(so)) return;
  e.textContent = so;
  if (!itDong.matches) e.animate([{ transform: "translateY(-6px) scale(1.25)" }, { transform: "none" }], { duration: 320, easing: NAY });
}

/* Khớp danh sách với DOM theo khóa: phần tử cũ trượt tới chỗ mới, phần tử mới hiện dần. */
function khop(cha, ds, dung, sua) {
  const cu = new Map([...cha.children].map((e) => [e.dataset.khoa, e])), truoc = new Map([...cu].map(([k, e]) => [k, e.getBoundingClientRect()]));
  let moi = 0;
  ds.forEach(([khoa, d], i) => {
    let e = cu.get(String(khoa));
    cu.delete(String(khoa));
    if (!e) {
      e = dung(d);
      e.dataset.khoa = khoa;
      if (!itDong.matches) e.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(moi++, 5) * 45, easing: EM, fill: "backwards" });
    }
    sua?.(e, d);
    if (cha.children[i] !== e) cha.insertBefore(e, cha.children[i] ?? null);
  });
  for (const e of cu.values()) e.remove();
  if (itDong.matches) return;
  for (const e of cha.children) {
    const a = truoc.get(e.dataset.khoa);
    if (!a) continue;
    const b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 1) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 480, easing: EM });
  }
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
  if (!xeTheoMa(chon.ma)) chon.ma = tt.xe[0]?.ma ?? null;
  return d.ket_qua;
}
const baoLoi = (viec) => async (...a) => {
  try {
    await viec(...a);
  } catch (loi) {
    dungMoiViec();
    ke(loi.message, true);
  }
};

/* ---------- Chuyển màn */
function doiMan(man) {
  chon.man = man;
  document.body.dataset.man = man;
  for (const e of $$("#cac-man button")) e.setAttribute("aria-pressed", String(Number(e.dataset.man) === man));
  for (const e of $$("aside .man")) {
    const la = Number(e.dataset.man) === man;
    e.style.setProperty("--huong", Math.sign(Number(e.dataset.man) - man));
    e.classList.toggle("hien", la);
    e.inert = !la;
  }
  donCanh();
  veGoiY();
  $("#dieu-khien").classList.toggle("hien", man === 2 && !!chon.cach);
}
const LOI_MAN = {
  1: "Chọn một xe rồi bấm số nút để cho xe chạy. Định danh giữ nguyên, địa chỉ thì đổi.",
  2: "Chọn một trong sáu cách. Các nút sẽ tự nói cho bạn biết chúng tìm xe thế nào.",
  3: "Cho cả sáu cách cùng đi tìm một chiếc xe, xem cách nào phải hỏi ít nút nhất.",
};

function dungMoiViec() {
  lan++;
  dangChieu = dangTrinhDien = false;
  $("#lop-tin").replaceChildren();
  veNutTrinhDien();
  veDieuKhien();
}
function donCanh() {
  $("#lop-vet").replaceChildren();
  $("#vet-dat").replaceChildren();
  noiThoai([]);
  for (const e of $$("#canh [data-nut]")) e.classList.remove("sang", "thay");
}
/* Trạng thái xe đã đổi hoặc câu hỏi đã đổi: kết quả cũ không còn đúng. */
function xoaKetQua() {
  lan++;
  dangChieu = false;
  $("#lop-tin").replaceChildren();
  kq = null;
  nhip = 0;
  donCanh();
  veDua([], true);
  $("#ket-luan").replaceChildren();
}

/* ---------- Vẽ lại theo trạng thái */
function veLai() {
  capNhatXe(tt.xe, chon.ma, chonXe);
  for (const n of tt.nut) phanTuNut(n.so).classList.toggle("nut-hoi", n.so === chon.hoi && chon.man !== 1);
  veGoiY();
  veTheXe();
  veDoiXe();
  veCauHoi();
  veCacCach();
  veHopNut();
}

/* Những dấu vết mà cách tìm đang xem dựa vào: biển chỉ đường, nhà của xe, khóa băm, cây thư mục. */
function veGoiY() {
  const x = xeTheoMa(chon.ma), cach = chon.man === 2 ? chon.cach : chon.man === 1 ? "tat" : null, dat = [], bien = [];
  if (x && (cach === "con_tro" || cach === "tat"))
    for (const n of tt.nut) {
      const toi = n.con_tro[x.ma];
      if (toi) bien.push(["bien" + n.so, { n: n.so, chu: `sang nút ${toi}`, phai: TRAM[toi].x > TRAM[n.so].x, lop: "bien-duong", ben: 1 }]);
    }
  if (x && (cach === "home" || cach === "tat")) bien.push(["nha" + x.nut_goc, { n: x.nut_goc, chu: `Nhà ${x.ma}`, lop: "bien-nha", ben: -1 }]);
  if (x && cach === "chord") {
    const giu = tt.nut.find((n) => x.ma in n.khoa);
    for (const n of tt.nut) dat.push(ve("path", { class: "phan-khoa" + (n === giu ? " giu" : ""), d: cung(n.truoc + 0.35, n.so - 0.35, 0.94) }));
    const p = diem(x.khoa, 0.94);
    dat.push(ve("g", { class: "moc-khoa", transform: `translate(${p.x} ${p.y})` }, ve("circle", { r: 9 }), ve("rect", { x: -38, y: -42, width: 76, height: 26, rx: 6 }), ve("text", { y: -23 }, `Khóa ${x.khoa}`)));
  }
  $("#mat-dat").replaceChildren(...dat);
  const con = new Map(bien);
  for (const e of $$("#vat .bien")) if (!con.has(e.dataset.k) || con.get(e.dataset.k).chu !== e.dataset.chu) e.remove();
  for (const [k, b] of bien) {
    if ($(`#vat .bien[data-k="${k}"]`)) continue;
    const t = TRAM[b.n], s = xaGan(t.y), rong = b.lop === "bien-nha" ? 92 : 104, y = t.y + 4;
    const e = ve("g", { class: `bien ${b.lop}`, "data-k": k, "data-chu": b.chu, "data-y": y, transform: `translate(${t.x + b.ben * 82 * s} ${y}) scale(${s})` });
    e.innerHTML = `<g class="moc"><path d="M-2.500 0v-48h5V0z" fill="#7a5340"/><path class="tam" d="${b.lop === "bien-nha" ? `M${-rong / 2}-60L0-78 ${rong / 2}-60v26h${-rong}z` : b.phai ? `M${-rong / 2}-62h${rong - 12}l12 13-12 13h${12 - rong}z` : `M${rong / 2}-62h${12 - rong}l-12 13 12 13h${rong - 12}z`}"/><text y="${b.lop === "bien-nha" ? -41 : -43}"></text></g>`;
    $("text", e).textContent = b.chu;
    $("#vat").append(e);
  }
  xepLop();
  const coMay = cach === "phan_cap" || chon.man === 3;
  $("#troi").classList.toggle("hien", coMay);
  for (const e of $$("#troi .may")) e.setAttribute("tabindex", coMay ? 0 : -1);
  for (const n of CAC_NUT) phanTuNut(n).classList.toggle("ngoai", cach === "multicast" && !chon.nhom.includes(n));
}

/* ---------- Màn 1: di chuyển */
function veTheXe() {
  const x = xeTheoMa(chon.ma);
  $("#the-xe").classList.toggle("trong", !x);
  if (!x) return;
  if ($("#xe-to").dataset.ma !== x.ma) {
    $("#xe-to").dataset.ma = x.ma;
    $("#xe-to").replaceChildren(hinhXe(x, 1.35));
    if (!itDong.matches) $("#xe-to").animate([{ transform: "translateX(-60px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: EM });
  }
  $("#ten-xe").textContent = x.ten;
  $("#dinh-danh").textContent = x.ma;
  latChu($("#dia-chi"), x.dia_chi);
  khop($("#chuyen"), tt.nut.map((n) => [n.so, n.so]), (so) => tao("button", { onclick: () => chuyenXe(so) }, `Nút ${so}`), (e, so) => {
    const day = so === x.nut;
    e.classList.toggle("day", day);
    e.setAttribute("aria-disabled", String(day));
    e.title = day ? "Xe đang ở đây" : `Cho ${x.ma} chạy tới nút ${so}`;
  });
  const ht = x.hanh_trinh;
  $("#hanh-trinh").textContent = ht.length > 1 ? `Đã đi qua nút ${(ht.length > 7 ? ["…", ...ht.slice(-6)] : ht).join(" → ")}` : `Đăng ký ở nút ${x.nut_goc}, chưa đi đâu.`;
}
function veDoiXe() {
  khop($("#doi-xe"), tt.xe.map((x) => [x.ma, x]), (x) => tao("div", { class: "dong-xe" },
    tao("button", { class: "chon-dong", onclick: () => chonXe(x.ma) }, hinhXe(x, 0.42), tao("span", {}, tao("b", {}, x.ten), tao("small", {}))),
    tao("button", { class: "nhe xoa", "aria-label": `Xóa ${x.ma}`, title: `Xóa ${x.ma}`, onclick: () => moXoa(x) }, bieuTuong("i-dong"))),
  (e, x) => {
    e.classList.toggle("chon", x.ma === chon.ma);
    $(".chon-dong", e).setAttribute("aria-pressed", String(x.ma === chon.ma));
    $("small", e).textContent = `${x.ma}, đang ở nút ${x.nut}`;
  });
}

async function chuyen(ma, nut) {
  const x = xeTheoMa(ma), tu = x.nut, cungNut = tt.xe.filter((q) => q.nut === tu);
  const tuCho = choDau(tu, Math.min(cungNut.indexOf(x), TOI_DA_DAU - 1), cungNut.length);
  xoaKetQua();
  chon.ma = ma;
  const d = await lenh("di_chuyen", { ma, nut });
  const benDen = tt.xe.filter((q) => q.nut === nut), xeNay = phanTuXe(ma);
  dangLai = true;
  document.body.classList.add("dang-lai");
  xeNay.classList.add("lai");
  ke(`${ma} rời nút ${tu} và để lại một biển chỉ đường sang nút ${nut}.`);
  capNhatXe(tt.xe, chon.ma, chonXe);
  veGoiY();
  veDoiXe();
  await laiXe(ma, tu, nut, tuCho, choDau(nut, Math.min(benDen.findIndex((q) => q.ma === ma), TOI_DA_DAU - 1), benDen.length));
  dangLai = false;
  document.body.classList.remove("dang-lai");
  xeNay.classList.remove("lai");
  veLai();
  // Xe tới nơi thì báo địa chỉ mới về nhà và về nút giữ khóa băm.
  const [nha] = d.cap_nhat.home, [giu] = d.cap_nhat.chord, noiBao = [...new Set([nha, giu])].filter((n) => n !== nut), l = lan;
  const bao = nha === giu ? (nha === nut ? "Nút này vừa là nhà vừa giữ khóa, nên xe không phải báo đi đâu." : `Xe báo địa chỉ mới về nút ${nha}, vừa là nhà vừa giữ khóa.`)
    : nha === nut ? `Nhà ở ngay đây, nên xe chỉ báo thêm cho nút ${giu} đang giữ khóa.`
    : giu === nut ? `Nút này đang giữ khóa, nên xe chỉ báo thêm về nhà ở nút ${nha}.`
    : `Xe báo địa chỉ mới về nhà ở nút ${nha} và nút ${giu} đang giữ khóa.`;
  ke(`${ma} vẫn là ${ma}, nhưng địa chỉ đổi thành ${d.dia_chi}. ${bao}`);
  noiThoai([[nut, `Chào ${ma}! Địa chỉ mới của bạn là ${d.dia_chi}`, "thay"]]);
  await Promise.all(noiBao.map((n) => guiTin({ tu: nut, den: n, mau: n === nha ? CACH.home.mau : CACH.chord.mau, lech: n === nha ? 0 : 40 }, () => l === lan)));
  if (l !== lan) return;
  noiThoai([[nut, `Chào ${ma}! Địa chỉ mới của bạn là ${d.dia_chi}`, "thay"], ...noiBao.map((n) => [n, n === nha ? `Nhà đã ghi địa chỉ mới của ${ma}` : `Đã ghi địa chỉ mới cho khóa ${xeTheoMa(ma).khoa}`])]);
}
const chuyenXe = baoLoi(async (so) => {
  const x = xeTheoMa(chon.ma);
  if (dangLai || !x || so === x.nut) return;
  dungMoiViec();
  if (chon.man !== 1) doiMan(1);
  await chuyen(x.ma, so);
});

function chonXe(ma) {
  if (dangLai || ma === chon.ma) return;
  dungMoiViec();
  chon.ma = ma;
  xoaKetQua();
  veLai();
  const x = xeTheoMa(ma);
  ke(`${x.ten}, định danh ${ma}, đang ở nút ${x.nut} với địa chỉ ${x.dia_chi}.`);
  chayLaiNeuDangXem();
}

/* ---------- Câu hỏi: nút nào đi tìm xe nào */
function veCauHoi() {
  for (const cum of $$(".chon-nut")) {
    const nhieu = cum.dataset.cho === "nhom";
    khop(cum, tt.nut.map((n) => [n.so, n.so]), (so) => tao("button", { onclick: () => (nhieu ? doiNhom(so) : doiNutHoi(so)) }, String(so)),
      (e, so) => e.setAttribute("aria-pressed", String(nhieu ? chon.nhom.includes(so) : chon.hoi === so)));
  }
  for (const o of $$(".chon-xe")) {
    o.replaceChildren(...tt.xe.map((x) => tao("option", { value: x.ma }, `${x.ma}, ${x.ten}`)));
    o.value = chon.ma;
  }
}
function doiNutHoi(so) {
  if (dangLai || so === chon.hoi) return;
  dungMoiViec();
  chon.hoi = so;
  xoaKetQua();
  veLai();
  chayLaiNeuDangXem();
}
function doiNhom(so) {
  if (dangLai) return;
  if (chon.nhom.length === 1 && chon.nhom[0] === so) return ke("Nhóm cần ít nhất một nút.", true);
  dungMoiViec();
  chon.nhom = CAC_NUT.filter((n) => (n === so) !== chon.nhom.includes(n));
  xoaKetQua();
  veLai();
  chayLaiNeuDangXem();
}
const chayLaiNeuDangXem = () => {
  if (chon.man === 2 && chon.cach) xemCach(chon.cach);
  else if (chon.man === 3) ke(LOI_MAN[3]);
};

/* Broadcast và Multicast gửi mọi câu hỏi cùng lúc nên chỉ tốn một nhịp. */
async function layKetQua() {
  if (!chon.ma) throw Error("Chưa có xe nào. Bấm Thêm xe ở màn Di chuyển xe.");
  if (kq) return;
  const l = lan, ds = await lenh("so_sanh", { ma: chon.ma, nut_hoi: chon.hoi, nhom: chon.nhom });
  if (l !== lan) return;
  kq = ds;
  for (const k of kq) {
    const cungLuc = k.cach === "broadcast" || k.cach === "multicast";
    k.buoc.forEach((b, i) => (b.nhip = !cungLuc ? i + 1 : b.loai === "hoi" ? 1 : 2));
    k.cuoi = k.buoc.at(-1)?.nhip ?? 0;
  }
}
const dangXem = () => kq?.find((k) => k.cach === chon.cach);
/* Số nút đã hỏi tính tới nhịp n, không kể nút hỏi và nút hỏi lại. */
const daHoi = (k, n) => new Set(k.buoc.filter((b) => b.loai === "hoi" && b.nhip <= n && b.den !== k.nut_hoi).map((b) => b.den)).size;

/* ---------- Lời của các nút, theo từng cách tìm */
function phanGiu(n) {
  const o = nutSo(n);
  return `${(o.truoc + 1) % 32} đến ${n}`;
}
function cauHoi(k) {
  const khoa = xeTheoMa(k.ma).khoa;
  return { broadcast: `Ai đang giữ ${k.ma}?`, multicast: `Nhóm mình ai giữ ${k.ma}?`, con_tro: k.nut_hoi === xeTheoMa(k.ma).nut_goc ? `${k.ma} để lại biển ở chỗ tôi, chỉ sang nút ${nutSo(k.nut_hoi).con_tro[k.ma]}` : `${k.ma} còn ở nút ${xeTheoMa(k.ma).nut_goc} không?`, home: `Nhà ơi, ${k.ma} đang ở đâu?`, chord: `Ai giữ khóa ${khoa} của ${k.ma}?`, phan_cap: `Vùng mình có ${k.ma} không?` }[k.cach];
}
/* Nút n nói gì khi nhận câu hỏi, và người thuyết minh giải thích thế nào. */
function traLoi(k, n) {
  const ma = k.ma, khoa = xeTheoMa(ma).khoa, coXe = typeof n === "number" && ma in nutSo(n).xe;
  if (k.cach === "home") return [`${ma} đang ở ${k.dia_chi}`, `Nút ${n} là nhà của ${ma}. Xe đi đâu cũng báo về đây, nên chỉ cần hỏi một nơi.`, true];
  if (k.cach === "chord")
    return ma in nutSo(n).khoa ? [`Khóa ${khoa} ở chỗ tôi. Xe đang ở ${k.dia_chi}`, `Nút ${n} giữ các khóa từ ${phanGiu(n)}, nên có địa chỉ của ${ma}.`, true]
      : [`Tôi chỉ giữ khóa ${phanGiu(n)}. Hỏi nút ${nutSo(n).sau} nhé`, `Khóa ${khoa} không thuộc phần của nút ${n}. Chuyển câu hỏi cho nút kế tiếp trên vòng, gọi là successor.`];
  if (n in tt.thu_muc) {
    const con = tt.thu_muc[n][ma];
    return con ? [`${ma} ở ${tenNut(con).replace("Nút", "nút").replace("Vùng", "vùng")}`, `${tenNut(n)} có bản ghi về ${ma}, chỉ xuống ${tenNut(con).replace("Nút", "nút").replace("Vùng", "vùng")}.`]
      : [`Vùng này không có ${ma}, để tôi hỏi cấp trên`, `${tenNut(n)} không có bản ghi về ${ma}, nên câu hỏi được chuyển lên cấp trên.`];
  }
  if (coXe) return [`${ma} đang ở đây!`, `Tới nút ${n} thì gặp ${ma}.`, true];
  if (k.cach === "con_tro") return [`Đi rồi! Theo biển sang nút ${nutSo(n).con_tro[ma]} nhé`, `${ma} từng ở nút ${n}, đã đi nhưng để lại con trỏ sang nút ${nutSo(n).con_tro[ma]}.`];
  return ["Không có ở đây"];
}
function loiKet(k) {
  if (!k.dia_chi) return `Không thấy ${k.ma}. Xe đang ở ngoài nhóm được hỏi, nên hỏi ${k.so_nut} nút vẫn không ra.`;
  if (!k.so_nut) return `Nút ${k.nut_hoi} tự biết câu trả lời: ${k.dia_chi}. Không phải hỏi nút nào.`;
  return `Tìm được rồi! ${k.ma} ở ${k.dia_chi}. ${CACH[k.cach].ten} phải hỏi ${k.so_nut} nút, tốn ${k.so_tin} tin.`;
}

/* ---------- Màn 2: xem từng bước */
function veCacCach() {
  khop($("#cac-cach"), Object.entries(CACH), (c) => {
    const cach = Object.keys(CACH).find((q) => CACH[q] === c);
    return tao("button", { class: "the-cach", style: `--mau:${c.mau}`, onclick: () => xemCach(cach) }, bieuTuong(c.hinh), tao("b", {}, c.ten), tao("small", {}, tt.cach_tim[cach]));
  }, (e) => e.setAttribute("aria-pressed", String(e.dataset.khoa === chon.cach)));
  const c = CACH[chon.cach];
  $("#giai-thich").classList.toggle("hien", !!c);
  if (!c) return;
  $("#giai-thich").style.setProperty("--mau", c.mau);
  $("#mo-ta").textContent = c.ta;
  $("#nhom").classList.toggle("hien", chon.cach === "multicast");
}
function veDieuKhien() {
  const k = dangXem(), nut = $('[data-lam="chay"]'), chu = dangChieu ? "Tạm dừng" : "Chạy";
  nut.title = chu;
  nut.setAttribute("aria-label", chu);
  $("use", nut).setAttribute("href", dangChieu ? "#i-ngung" : "#i-chay");
  $("#dieu-khien").classList.toggle("hien", chon.man === 2 && !!chon.cach);
  khop($("#cham"), Array.from({ length: k?.cuoi ?? 0 }, (_, i) => [i + 1, i + 1]), () => tao("i"), (e, i) => {
    e.className = i < nhip ? "qua" : i === nhip ? "dang" : "";
  });
}

/* Dựng đúng khung cảnh sau nhịp n, không cần chạy lại từ đầu. */
function datNhip(n) {
  const k = dangXem(), mau = CACH[k.cach].mau, qua = k.buoc.filter((b) => b.nhip <= n), nay = k.buoc.filter((b) => b.nhip === n), het = n >= k.cuoi;
  nhip = n;
  const docVong = (b) => k.cach === "chord" && b.loai === "hoi", vet = (ds) => ds.map((b) => vetTin({ ...b, mau: b.loai === "tra_loi" ? LUC : mau, docVong: docVong(b) }));
  $("#vet-dat").replaceChildren(...vet(qua.filter(docVong))); // vệt chạy trên mặt đất nằm dưới trạm và xe
  $("#lop-vet").replaceChildren(...vet(qua.filter((b) => !docVong(b))));
  const daTra = new Set(qua.filter((b) => b.loai === "tra_loi").map((b) => b.tu)), sang = new Set(qua.map((b) => b.den));
  for (const e of $$("#canh [data-nut]")) {
    const id = Number(e.dataset.nut) || e.dataset.nut;
    e.classList.toggle("sang", sang.has(id) || id === k.nut_hoi);
    e.classList.toggle("thay", daTra.has(id));
  }
  const thoai = n === 0 ? [[k.nut_hoi, k.cuoi ? cauHoi(k) : "Tôi biết sẵn rồi!", "hoi"]] : nay.map((b) => (b.loai === "tra_loi" ? [b.den, "Cảm ơn, đã có địa chỉ!", "thay"] : [b.den, traLoi(k, b.den)[0], traLoi(k, b.den)[2] ? "thay" : ""]));
  noiThoai(thoai);
  if (het) ke(loiKet(k));
  else if (n === 0) ke(`${CACH[k.cach].ten}, tên kỹ thuật là ${k.ten}. ${CACH[k.cach].ta}`);
  else ke(nay.length > 1 ? `Nút ${k.nut_hoi} hỏi nút ${danhSach(nay.map((b) => b.den))} cùng lúc. Nút nào cũng phải xem lại danh sách của mình.` : traLoi(k, nay[0].den)[1] ?? `Nút ${nay[0].den} trả lời.`);
  demSo($("#so-nut"), daHoi(k, n));
  demSo($("#so-tin"), qua.length);
  khop($("#buoc"), qua.map((b, i) => [`${k.cach}${i}`, b]), (b) => tao("li", { class: b.loai === "tra_loi" ? "tra" : null },
    tao("b", {}, `${tenNgan(b.tu)} → ${tenNgan(b.den)}`), tao("span", {}, b.loai === "tra_loi" ? `Gửi về địa chỉ ${k.dia_chi}` : traLoi(k, b.den)[0])));
  if (het && k.dia_chi) mungXe(k.ma);
  veDieuKhien();
}
function mungXe(ma) {
  const e = phanTuXe(ma);
  if (!e || itDong.matches) return;
  e.classList.remove("mung");
  void e.getBoundingClientRect();
  e.classList.add("mung");
}
/* Gửi các tin của nhịp kế tiếp rồi dựng cảnh sau nhịp đó. */
async function toiNhip(l) {
  const k = dangXem();
  await Promise.all(k.buoc.filter((b) => b.nhip === nhip + 1).map((b) => guiTin({ ...b, mau: b.loai === "tra_loi" ? LUC : CACH[k.cach].mau, docVong: k.cach === "chord" && b.loai === "hoi" }, () => l === lan)));
  if (l !== lan) return false;
  datNhip(nhip + 1);
  return true;
}
const kipDoc = () => cho(kep(500 + $("#loi-ke").lastElementChild.textContent.length * 17, 1100, 2700));

async function chieu(tuDau = true) {
  const l = ++lan;
  $("#lop-tin").replaceChildren();
  dangChieu = true;
  datNhip(tuDau ? 0 : nhip);
  const k = dangXem();
  while (nhip < k.cuoi) {
    await kipDoc();
    if (l !== lan || !(await toiNhip(l))) return false;
  }
  dangChieu = false;
  veDieuKhien();
  return true;
}
const xemCach = baoLoi(async (cach) => {
  if (dangLai) return;
  dungMoiViec();
  if (chon.man !== 2) doiMan(2);
  await batDauXem(cach);
});
async function batDauXem(cach) {
  chon.cach = cach;
  donCanh();
  $("#buoc").replaceChildren();
  veLai();
  const l = lan;
  await layKetQua();
  return l === lan && chieu();
}

/* ---------- Màn 3: sáu cách cùng chạy */
function veDua(ds, giu = false) {
  if (giu && !ds.length) return $("#duong-dua").replaceChildren();
  khop($("#duong-dua"), ds.map((d) => [d.k.cach, d]), ({ k }) => tao("button", { class: "lan", style: `--mau:${CACH[k.cach].mau}`, title: "Xem lại từng bước", onclick: () => xemCach(k.cach) },
    bieuTuong(CACH[k.cach].hinh), tao("span", { class: "ten" }, tao("b", {}, CACH[k.cach].ten), tao("small", {}, k.ten)), tao("span", { class: "so" }, "0"), tao("span", { class: "thanh" }), tao("em", {})),
  (e, { k, n, hang }) => {
    const ds = [...new Set(k.buoc.filter((b) => b.loai === "hoi" && b.nhip <= n && b.den !== k.nut_hoi).map((b) => b.den))], het = n >= k.cuoi;
    khop($(".thanh", e), ds.map((d) => [d, d]), (d) => tao("i", {}, tenNgan(d)));
    demSo($(".so", e), ds.length);
    e.classList.toggle("xong", het);
    e.classList.toggle("truot", het && !k.dia_chi);
    e.classList.toggle("nhat", hang === 1);
    $("em", e).textContent = !het ? "" : !k.dia_chi ? "Không thấy xe" : hang === 1 ? "Ít nhất" : "";
  });
}
async function dua() {
  const l = ++lan;
  donCanh();
  $("#duong-dua").replaceChildren();
  $("#ket-luan").replaceChildren();
  await layKetQua();
  if (l !== lan) return false;
  const cuoi = Math.max(...kq.map((k) => k.cuoi));
  veDua(kq.map((k) => ({ k, n: 0 })));
  phanTuNut(chon.hoi).classList.add("sang");
  noiThoai([[chon.hoi, `${chon.ma} đang ở đâu?`, "hoi"]]);
  ke(`Sáu cách cùng xuất phát từ nút ${chon.hoi}, mỗi cách một màu.`);
  await cho(1500);
  for (let n = 1; n <= cuoi && l === lan; n++) {
    await Promise.all(kq.flatMap((k, i) => k.buoc.filter((b) => b.nhip === n).map((b) => guiTin({ ...b, mau: CACH[k.cach].mau, docVong: k.cach === "chord" && b.loai === "hoi", lech: (i - 2.5) * 15 }, () => l === lan))));
    if (l !== lan) return false;
    noiThoai([]);
    for (const k of kq) for (const b of k.buoc) if (b.nhip === n) phanTuNut(b.den).classList.add("sang");
    veDua(kq.map((k) => ({ k, n })));
    const xong = kq.filter((k) => k.cuoi === n).map((k) => CACH[k.cach].ten);
    ke(xong.length ? `Bước ${n}: ${danhSach(xong)} đã xong.` : `Bước ${n}: các cách còn lại vẫn đang đi hỏi.`);
    await cho(1000);
  }
  if (l !== lan) return false;
  const diemSo = (k) => (k.dia_chi ? k.so_nut : 99), xep = [...kq].sort((a, b) => diemSo(a) - diemSo(b)), it = diemSo(xep[0]);
  veDua(xep.map((k) => ({ k, n: cuoi, hang: diemSo(k) === it ? 1 : 2 })));
  const tim = xep.filter((k) => k.dia_chi), nhieu = tim.at(-1).so_nut, ten = (n) => danhSach(tim.filter((k) => k.so_nut === n).map((k) => CACH[k.cach].ten));
  ke(it === nhieu ? `Lần này các cách tìm được xe đều hỏi ${it} nút.` : `${ten(it)} hỏi ít nhất, chỉ ${it} nút. ${ten(nhieu)} hỏi nhiều nhất, ${nhieu} nút.`);
  const buoc = xeTheoMa(chon.ma).hanh_trinh.length - 1;
  $("#ket-luan").replaceChildren(tao("p", {}, buoc ? `${chon.ma} đã chuyển nút ${buoc} lần. Xe càng sang nhiều nút mới, Lần theo dấu càng phải hỏi nhiều. Hỏi về nhà thì luôn chỉ hỏi một nơi.` : `${chon.ma} chưa đi đâu nên Lần theo dấu còn ngắn. Cho xe chạy vài nút rồi so sánh lại.`), tao("p", { class: "chu-phu" }, "Bấm vào một dòng để xem lại từng bước."));
  mungXe(chon.ma);
  phaoHoa();
  return true;
}
$("#n-dua").onclick = baoLoi(async () => {
  if (dangLai) return;
  dungMoiViec();
  await dua();
});

/* ---------- Trình diễn trọn bài */
function veNutTrinhDien() {
  const e = $("#trinh-dien");
  $("span", e).textContent = dangTrinhDien ? "Dừng" : "Trình diễn";
  $("use", e).setAttribute("href", dangTrinhDien ? "#i-ngung" : "#i-chay");
  document.body.classList.toggle("trinh-dien", dangTrinhDien);
}
$("#trinh-dien").onclick = baoLoi(async () => {
  if (dangTrinhDien) {
    dungMoiViec();
    return ke("Đã dừng trình diễn. Bạn có thể tự bấm tiếp từ đây.");
  }
  if (dangLai) return;
  if (!chon.ma) throw Error("Chưa có xe nào. Bấm Thêm xe trước.");
  dungMoiViec();
  dangTrinhDien = true;
  veNutTrinhDien();
  const con = () => dangTrinhDien;
  doiMan(1);
  const dau = CAC_NUT.indexOf(xeTheoMa(chon.ma).nut);
  for (let i = 1; i <= 3 && con(); i++) {
    await chuyen(chon.ma, CAC_NUT[(dau + i) % 4]);
    if (con()) await cho(1500);
  }
  if (con()) doiMan(2);
  for (const cach of Object.keys(CACH)) {
    if (!con() || !(await batDauXem(cach))) return;
    await cho(2300);
  }
  if (!con()) return;
  doiMan(3);
  if (await dua()) {
    dangTrinhDien = false;
    veNutTrinhDien();
  }
});

/* ---------- Bên trong một nút */
function moNut(n) {
  chon.mo = chon.mo === n ? null : n;
  veHopNut();
  if (chon.mo != null) $("#hop-nut button")?.focus({ preventScroll: true });
}
function veHopNut() {
  const hop = $("#hop-nut"), n = chon.mo;
  for (const e of $$("#canh [data-nut]")) e.classList.toggle("dang-mo", e.dataset.nut === String(n));
  hop.dataset.mo = n == null ? 0 : 1;
  hop.inert = n == null;
  if (n == null) return;
  const x = xeTheoMa(chon.ma);
  const muc = (tua, giai, bang, chu) => tao("div", { class: "muc" }, tao("h3", {}, tua), tao("p", {}, giai), tao("ul", {}, ...(Object.keys(bang).length ? Object.entries(bang).map(([ma, v]) => tao("li", { class: ma === chon.ma ? "chon" : null }, tao("b", {}, ma), tao("span", {}, chu(v, ma)))) : [tao("li", { class: "trong" }, "Chưa có")])));
  const than = typeof n !== "number" ? [muc("Bản ghi", "Mỗi bản ghi chỉ xuống nơi đang chứa xe.", tt.thu_muc[n], (v) => tenNut(v))] : [
    x && x.nut !== n ? tao("button", { class: "chinh", onclick: () => { moNut(n); chuyenXe(n); } }, `Cho ${x.ma} chạy tới đây`) : null,
    muc("Xe đang đậu", "Địa chỉ do nút này cấp.", nutSo(n).xe, (v) => v),
    muc("Biển chỉ đường", "Con trỏ chuyển tiếp mà xe để lại khi rời đi.", nutSo(n).con_tro, (v) => `sang nút ${v}`),
    muc("Xe có nhà ở đây", "Home: địa chỉ mới nhất mà xe báo về.", nutSo(n).home, (v) => v),
    muc("Khóa băm đang giữ", `Chord: nút này giữ khóa từ ${phanGiu(n)}.`, nutSo(n).khoa, (v, ma) => `khóa ${xeTheoMa(ma).khoa}, ${v}`)];
  hop.replaceChildren(tao("div", { class: "tua" }, tao("h2", {}, `Bên trong ${tenNut(n).replace("Nút", "nút").replace("Vùng", "vùng").replace("Gốc", "gốc")}`), tao("button", { class: "nhe", "aria-label": "Đóng", onclick: () => moNut(n) }, bieuTuong("i-dong"))), ...than.filter(Boolean));
  const o = phanTuNut(n).getBoundingClientRect(), k = $("#san-khau").getBoundingClientRect(), phai = o.left + o.width / 2 < k.left + k.width / 2;
  hop.style.left = phai ? `${Math.min(o.right - k.left + 10, k.width - 316)}px` : `${Math.max(o.left - k.left - 310, 8)}px`;
  hop.style.transformOrigin = `${phai ? "left" : "right"} ${kep(o.top + o.height / 2 - k.top - 12, 20, k.height - 40)}px`;
}
$("#canh").addEventListener("click", (e) => {
  const g = e.target.closest("[data-nut]");
  if (g) moNut(Number(g.dataset.nut) || g.dataset.nut);
  else if (chon.mo != null) moNut(chon.mo);
});
$("#canh").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const g = e.target.closest('[role="button"]');
  if (!g) return;
  e.preventDefault();
  g.dispatchEvent(new MouseEvent("click", { bubbles: true }));
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || chon.mo == null) return;
  const g = phanTuNut(chon.mo);
  moNut(chon.mo);
  g.focus({ preventScroll: true });
});

/* ---------- Nút bấm */
$("#cac-man").onclick = (e) => {
  const man = Number(e.target.closest("button")?.dataset.man);
  if (!man || man === chon.man || dangLai) return;
  dungMoiViec();
  doiMan(man);
  veLai();
  ke(LOI_MAN[man]);
  if (man === 2 && chon.cach) xemCach(chon.cach);
};
$("#dieu-khien").onclick = (e) => {
  const lam = e.target.closest("button")?.dataset.lam, k = dangXem();
  if (!lam || !k) return;
  const dangChay = dangChieu;
  dungMoiViec();
  if (lam === "dau") chieu();
  else if (lam === "chay") {
    if (!dangChay) chieu(nhip >= k.cuoi);
  } else if (lam === "toi") {
    if (nhip < k.cuoi) toiNhip(lan);
  } else datNhip(Math.max(0, nhip - 1));
};
$("#toc-do").onclick = (e) => {
  tocDo = { 1: 2, 2: 0.5, 0.5: 1 }[tocDo];
  e.currentTarget.textContent = `${String(tocDo).replace(".", ",")}×`;
  e.currentTarget.setAttribute("aria-label", `Tốc độ ${String(tocDo).replace(".", ",")} lần`);
};
for (const o of $$(".chon-xe")) o.onchange = () => {
  const ma = o.value;
  if (dangLai) return veCauHoi();
  chonXe(ma);
};
$("#dat-lai").onclick = baoLoi(async () => {
  if (dangLai) return;
  dungMoiViec();
  await lenh("dat_lai");
  Object.assign(chon, { ma: tt.xe[0].ma, hoi: 9, nhom: [17, 25], mo: null });
  xoaKetQua();
  if (chon.man !== 1) doiMan(1);
  veLai();
  ke("Năm xe mẫu đã về chỗ cũ.");
});

/* ---------- Hộp thoại */
for (const b of $$("[data-dong]")) b.onclick = () => b.closest("dialog").close();
$("#n-them").onclick = () => {
  if (dangLai) return;
  const luaChon = (ten, ds, macDinh) => ds.map(([gt, ...con]) => tao("label", {}, tao("input", { type: "radio", name: ten, value: gt, checked: gt === macDinh }), ...con));
  $("#chon-loai").replaceChildren(...luaChon("loai", Object.entries(tt.loai_xe).map(([loai, ten]) => [loai, hinhXe({ loai, ma: "XE01" }, 0.72), ten]), "con"));
  $("#chon-noi").replaceChildren(...luaChon("nut", CAC_NUT.map((n) => [n, String(n)]), 3));
  $("#hop-them form").reset();
  $("#hop-them").showModal();
};
$("#hop-them form").onsubmit = baoLoi(async (e) => {
  const f = new FormData(e.target);
  dungMoiViec();
  await lenh("them", { ten: f.get("ten"), loai: f.get("loai"), nut: Number(f.get("nut")) });
  const x = tt.xe.at(-1);
  chon.ma = x.ma;
  xoaKetQua();
  veLai();
  noiThoai([[x.nut, `Chào mừng ${x.ma}! Đây là nhà của bạn`, "thay"]]);
  ke(`${x.ten} được cấp định danh ${x.ma} và địa chỉ ${x.dia_chi}.`);
});
function moXoa(x) {
  if (dangLai) return;
  $("#tua-xoa").textContent = `Xóa ${x.ten} (${x.ma})?`;
  $("#hop-xoa form").onsubmit = baoLoi(async () => {
    dungMoiViec();
    await lenh("xoa", { ma: x.ma });
    xoaKetQua();
    veLai();
    ke(`Đã xóa ${x.ten} (${x.ma}).`);
  });
  $("#hop-xoa").showModal();
}

/* ---------- Mở trang */
dungNen();
dungVat();
new EventSource("/dang-mo"); // giữ kết nối để chương trình biết trang còn mở
fetch("/api/trang-thai").then((t) => t.json()).then((d) => {
  tt = d;
  chon.ma = tt.xe[0]?.ma ?? null;
  doiMan(1);
  veLai();
  ke("Bấm Trình diễn để xem trọn bài, hoặc chọn một xe rồi cho nó chạy.");
});
