"use strict";
/* Cảnh vẽ: hồ ở giữa, đường vành đai quanh hồ cũng là vòng băm Chord, bốn nút là bốn trạm bên đường.
   Tọa độ tính trong khung 1200 x 640 của SVG. Tệp này chỉ vẽ, không biết gì về thuật toán. */
const $ = (s, goc = document) => goc.querySelector(s);
const $$ = (s, goc = document) => [...goc.querySelectorAll(s)];
const itDong = matchMedia("(prefers-reduced-motion: reduce)");
const EM = "cubic-bezier(0.23, 1, 0.32, 1)";
const NAY = "cubic-bezier(0.34, 1.56, 0.64, 1)";
let tocDo = 1;
const cho = (ms) => new Promise((xong) => setTimeout(xong, ms / tocDo));

function gan(e, thuocTinh, con) {
  for (const [k, v] of Object.entries(thuocTinh))
    if (k.startsWith("on")) e[k] = v;
    else if (v != null && v !== false) e.setAttribute(k, v === true ? "" : v);
  e.append(...con.filter((c) => c != null));
  return e;
}
const tao = (ten, thuocTinh = {}, ...con) => gan(document.createElement(ten), thuocTinh, con);
const ve = (ten, thuocTinh = {}, ...con) => gan(document.createElementNS("http://www.w3.org/2000/svg", ten), thuocTinh, con);
const bieuTuong = (ten) => ve("svg", { "aria-hidden": "true" }, ve("use", { href: "#" + ten }));

/* Chạy một hàm theo từng khung hình. moi(t) nhận tiến độ 0 đến 1, trả false để dừng sớm. */
function khungHinh(ms, moi) {
  return new Promise((xong) => {
    let truoc, t = 0;
    const buoc = (luc) => {
      t = Math.min(t + ((luc - (truoc ?? luc)) * tocDo) / ms, 1); // cộng dồn để đổi tốc độ giữa chừng không bị nhảy
      truoc = luc;
      if (moi(t) === false || t === 1) xong();
      else requestAnimationFrame(buoc);
    };
    requestAnimationFrame(buoc);
  });
}
const emHaiDau = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const kep = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- Hình học */
const CAC_NUT = [3, 9, 17, 25];
/* Điểm ở vị trí băm v (0 đến 32) quanh hồ: 0 ở xa nhất, tăng theo chiều kim đồng hồ. k là tỉ lệ bán kính. */
function diem(v, k = 1) {
  const g = (v / 16) * Math.PI;
  return { x: 600 + 400 * k * Math.sin(g), y: 400 - 150 * k * Math.cos(g) };
}
const TI_LE_XE = 0.82;
const xaGan = (y) => 0.72 + ((y - 250) / 300) * 0.4; // càng gần phía trước càng to
const TRAM = Object.fromEntries(CAC_NUT.map((n) => [n, { ...diem(n, 0.76), cao: { 3: 74, 9: 116, 17: 52, 25: 88 }[n] }]));
const MAY = { "Thư mục gốc": { x: 610, y: 60 }, "Thư mục vùng A": { x: 850, y: 140 }, "Thư mục vùng B": { x: 400, y: 140 } };
const NHANH = [["Thư mục gốc", "Thư mục vùng A"], ["Thư mục gốc", "Thư mục vùng B"], ["Thư mục vùng A", 3], ["Thư mục vùng A", 9], ["Thư mục vùng B", 17], ["Thư mục vùng B", 25]];
/* Chỗ tin nhắn bay ra, bay vào: đỉnh ăng-ten của trạm hoặc giữa đám mây. */
function dauTin(n) {
  if (n in MAY) return MAY[n];
  const t = TRAM[n];
  return { x: t.x, y: t.y - (t.cao + 26) * xaGan(t.y) };
}
const TOI_DA_DAU = 5;
/* Chỗ đậu thứ i trong số tong xe ở nút n. */
function choDau(n, i, tong) {
  const p = diem(n, 1.27), le = i - (Math.min(tong, TOI_DA_DAU) - 1) / 2;
  if (n === 3) return { x: 880 + i * 72, y: p.y }; // xếp dần sang phải để nhà ở nút 3 không che xe
  return Math.abs(p.x - 600) > 400 ? { x: p.x - le * 8, y: p.y + le * 68 } : { x: p.x + le * 104, y: p.y };
}
const noiDiem = (ds) => "M" + ds.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
function cung(tu, den, k) {
  const quang = (den - tu + 32) % 32, ds = [];
  for (let i = 0; i <= 40; i++) ds.push(diem(tu + (quang * i) / 40, k));
  return noiDiem(ds);
}
/* Đường tin bay: Chord chạy dọc vòng trên mặt đất, cách khác bay vòng cung qua trời. */
function duongTin(tu, den, docVong, lech = 0) {
  if (docVong) return cung(tu, den, 0.86);
  const a = dauTin(tu), b = dauTin(den), dai = Math.hypot(b.x - a.x, b.y - a.y);
  return `M${a.x} ${a.y}Q${(a.x + b.x) / 2 + lech} ${Math.min(a.y, b.y) - 24 - dai * 0.2 - Math.abs(lech)} ${b.x} ${b.y}`;
}

/* ---------- Nền tĩnh */
function dungNen() {
  let hat = 7;
  const ngau = () => ((hat = (hat * 16807) % 2147483647) / 2147483647);
  const pho = (mau, cao, rong, lap) => {
    let s = "";
    for (let x = -420; x < 1620; ) {
      const w = rong * (0.6 + ngau()), h = cao * (0.45 + ngau() * 0.75);
      s += `<rect x="${x.toFixed()}" y="${(202 - h).toFixed()}" width="${(w + 1).toFixed()}" height="${h.toFixed()}" fill="${mau}"/>`;
      if (lap) for (let y = 212 - h; y < 192; y += 10) for (let u = x + 5; u < x + w - 6; u += 9) if (ngau() < 0.3) s += `<rect class="${ngau() < 0.12 ? "nhap" : ""}" x="${u.toFixed()}" y="${y.toFixed()}" width="4" height="5" fill="#ffd27a" opacity=".85" style="animation-delay:-${(ngau() * 9).toFixed(1)}s"/>`;
      x += w;
    }
    return s;
  };
  let sao = "";
  for (let i = 0; i < 46; i++) sao += `<circle class="sao" cx="${(ngau() * 1900 - 350).toFixed()}" cy="${(ngau() * 210 - 110).toFixed()}" r="${(0.8 + ngau() * 1.2).toFixed(1)}" style="animation-delay:-${(ngau() * 5).toFixed(1)}s"/>`;
  $("#nen").innerHTML = `
    <defs>
      <linearGradient id="n-troi" x2="0" y2="1"><stop offset="0" stop-color="#1a2550"/><stop offset=".5" stop-color="#4b4a86"/><stop offset=".78" stop-color="#c8707a"/><stop offset="1" stop-color="#ffb978"/></linearGradient>
      <linearGradient id="n-dat" x2="0" y2="1"><stop offset="0" stop-color="#5a8a5e"/><stop offset="1" stop-color="#2c6150"/></linearGradient>
      <linearGradient id="n-ho" x2="0" y2="1"><stop offset="0" stop-color="#f0a27c"/><stop offset=".35" stop-color="#6f8fb8"/><stop offset="1" stop-color="#2f6f98"/></linearGradient>
      <radialGradient id="n-trang"><stop offset=".3" stop-color="#fff6dc"/><stop offset=".34" stop-color="#fff6dc" stop-opacity=".35"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="-420" y="-320" width="2040" height="524" fill="url(#n-troi)"/>${sao}
    <circle cx="1010" cy="52" r="74" fill="url(#n-trang)"/>
    ${pho("#7c5f86", 74, 46)}${pho("#4a4672", 58, 38, true)}
    <rect x="-420" y="200" width="2040" height="800" fill="url(#n-dat)"/>
    <path d="M-420 200h2040v10q-500 14-1000 4t-1040 8z" fill="#77a266" opacity=".6"/>
    <path fill="#474f5e" fill-rule="evenodd" d="M160 402a440 176 0 1 0 880 0a440 176 0 1 0-880 0zM240 398a360 126 0 1 0 720 0a360 126 0 1 0-720 0z"/>
    <ellipse cx="600" cy="402" rx="440" ry="176" fill="none" stroke="#cfd6cf" stroke-width="3" opacity=".7"/>
    <ellipse cx="600" cy="398" rx="360" ry="126" fill="none" stroke="#cfd6cf" stroke-width="3" opacity=".7"/>
    <ellipse class="vach-duong" cx="600" cy="400" rx="400" ry="150" fill="none" stroke="#f7e3a0" stroke-width="3" stroke-dasharray="20 16"/>
    <ellipse cx="600" cy="392" rx="192" ry="62" fill="#d9c79a"/><ellipse cx="600" cy="390" rx="184" ry="56" fill="url(#n-ho)"/>
    <g fill="none" stroke="#fff" opacity=".5"><ellipse class="gon" cx="520" cy="404" rx="34" ry="7"/><ellipse class="gon" cx="690" cy="378" rx="28" ry="6" style="animation-delay:-2s"/><ellipse class="gon" cx="610" cy="424" rx="30" ry="6" style="animation-delay:-4s"/></g>
    <g transform="translate(622 392)"><ellipse cy="2" rx="32" ry="8" fill="#5d8a58"/><path d="M-17 0v-16h34V0zM-13-16v-13h26v13zM-8-29v-9H8v9z" fill="#d8c8a4"/><path d="M-20-16h40l-4-4h-32zM-15-29h30l-3-4h-24zM-11-38h22L0-47z" fill="#8a5a48"/><path d="M-11 0v-9h5v9zM-2.500 0v-9h5v9zM6 0v-9h5v9zM-8-18v-6h4v6zM-2-18v-6h4v6zM4-18v-6h4v6z" fill="#5a3f3c"/></g>`;
}

/* ---------- Trạm, cây, đèn */
const cs = (x, y, w = 11, h = 11) => `<rect class="cua-so" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.500"/>`;
const HINH_TRAM = {
  3: `<path d="M-38-42h76V0h-76z" fill="#d9785c"/><path d="M-38-42h76v7h-76z" fill="#000" opacity=".15"/><path d="M-47-39L0-74 47-39z" fill="#8c3f42"/><circle class="cua-so" cy="-52" r="6"/><path d="M-9 0v-20a9 9 0 0 1 18 0V0z" fill="#5a2c30"/>${cs(-31, -28, 14, 14)}${cs(17, -28, 14, 14)}`,
  9: `<path d="M-21 0l4-86h34l4 86z" fill="#e9e4dc"/><path d="M-19.500-32h39l.900 18h-40.800zM-17.600-68h35.200l.800 16h-36.800z" fill="#d9584a"/><path d="M-32-84h64l-7-25h-50z" fill="#3b6b8c"/>${cs(-23, -103, 12, 13)}${cs(-6, -103, 12, 13)}${cs(11, -103, 12, 13)}<path d="M-28-108h56l-10-8h-36z" fill="#b8443a"/><path d="M-7 0v-15H7V0z" fill="#5a4a4a"/>`,
  17: `<path d="M-52-44H52V0H-52z" fill="#f0b04c"/><path d="M-57-52H57v10H-57z" fill="#a8622f"/><path d="M-23-31h46V0h-46z" fill="#6c7886"/><path d="M-23-23h46M-23-15h46M-23-7h46" stroke="#525c69" stroke-width="2"/>${cs(-46, -34, 16, 13)}${cs(30, -34, 16, 13)}`,
  25: `<path d="M-38-88H5V0h-43z" fill="#6d93cf"/><path d="M5-62h34V0H5z" fill="#4c6fa8"/>${[-80, -64, -48, -32].map((y) => cs(-32, y) + cs(-17, y)).join("")}${[-54, -38].map((y) => cs(11, y) + cs(25, y, 9)).join("")}<path d="M-24 0v-14h14V0zM14 0v-14h14V0z" fill="#2c4468"/>`,
};
function dungVat() {
  const cayDat = [[-60, 300, 1], [40, 262, 0.8], [180, 236, 0.75], [330, 226, 0.7], [470, 222, 0.7], [640, 220, 0.68], [1262, 262, 0.8], [1190, 330, 1], [1270, 420, 1.1], [-40, 470, 1.15], [60, 560, 1.25], [230, 612, 1.3], [760, 626, 1.3], [930, 600, 1.25], [1120, 566, 1.2], [420, 330, 0.8], [700, 318, 0.78], [760, 452, 1], [390, 470, 1]];
  const vat = cayDat.map(([x, y, s], i) => [y, `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="17" ry="4" fill="#000" opacity=".18"/><g class="cay" style="animation-delay:-${(i * 1.3) % 5}s"><path d="M-3 0h6v-20h-6z" fill="#7a5340"/>${i % 3 ? `<circle cy="-34" r="18" fill="${i % 2 ? "#3f8f62" : "#57a565"}"/><circle cx="-6" cy="-39" r="8" fill="#fff" opacity=".12"/>` : `<path d="M0-66L15-34H7l12 20h-38l12-20h-8z" fill="#2f7d63"/>`}</g></g>`]);
  for (const v of [1, 6, 12.5, 14.5, 20, 22.5, 28, 30.5]) {
    const p = diem(v, 1.16), s = xaGan(p.y);
    vat.push([p.y, `<g transform="translate(${p.x.toFixed()} ${p.y.toFixed()}) scale(${s.toFixed(2)})"><ellipse class="quang" cx="0" cy="-2" rx="46" ry="18" fill="url(#g-den)"/><path d="M0 0v-52q0-6 8-6h6" fill="none" stroke="#39424f" stroke-width="3"/><path d="M9-60h12v5H9z" fill="#ffe7ab"/></g>`]);
  }
  for (const [y, chu] of vat) {
    const g = ve("g", { "data-y": y, "aria-hidden": "true" });
    g.innerHTML = chu;
    $("#vat").append(g);
  }
  for (const n of CAC_NUT) {
    const t = TRAM[n], s = xaGan(t.y);
    const g = ve("g", { class: "tram", "data-nut": n, "data-y": t.y, role: "button", tabindex: 0, "aria-label": `Nút ${n}, xem bên trong`, transform: `translate(${t.x} ${t.y}) scale(${s})` });
    g.innerHTML = `<ellipse class="hao" rx="72" ry="21"/><ellipse rx="56" ry="11" fill="#000" opacity=".2"/><g class="nha">${HINH_TRAM[n]}<path d="M0-${t.cao}v-22" stroke="#e8edf2" stroke-width="2.500"/><circle class="den-hieu" cy="-${t.cao + 24}" r="4"/></g><g class="bien-ten" transform="scale(${1 / s})"><rect x="-32" y="5" width="64" height="25" rx="6"/><text y="23">Nút ${n}</text></g>`;
    $("#vat").append(g);
  }
  $("#vat").append(...$$("#vat > g").sort((a, b) => a.dataset.y - b.dataset.y));
  const troi = $("#troi");
  for (const [cha, con] of NHANH) {
    const a = MAY[cha], b = dauTin(con);
    troi.append(ve("path", { class: "nhanh", d: `M${a.x} ${a.y + 14}L${b.x} ${b.y}` }));
  }
  for (const [ten, p] of Object.entries(MAY)) {
    const g = ve("g", { class: "may", "data-nut": ten, role: "button", tabindex: -1, "aria-label": `${ten}, xem bên trong`, transform: `translate(${p.x} ${p.y})` });
    g.innerHTML = `<g class="nha"><path d="M-50 20a18 18 0 0 1-2-36a27 27 0 0 1 48-12a22 22 0 0 1 42 6a19 19 0 0 1 12 42z"/><text y="8">${ten.replace("Thư mục ", "").replace(/^./, (c) => c.toUpperCase())}</text></g>`;
    troi.append(g);
  }
}
/* Vật ở gần (y lớn) vẽ sau để che vật ở xa. Chỉ dời phần tử sai chỗ, vì dời trong DOM làm hiệu ứng CSS chạy lại từ đầu. */
function xepLop(...ds) {
  const vat = $("#vat"), y = (o) => Number(o.dataset.y);
  for (const e of ds.length ? ds : $$("#vat > :is(.xe, .bien)")) {
    const truoc = e.previousElementSibling, sau = e.nextElementSibling;
    if ((!truoc || y(truoc) <= y(e)) && (!sau || y(sau) >= y(e))) continue;
    vat.insertBefore(e, [...vat.children].find((o) => o !== e && y(o) > y(e)) ?? null);
  }
}
const phanTuNut = (n) => $(`#canh [data-nut="${n}"]`);

/* ---------- Xe */
const HINH_XE = {
  con: { w: 92, h: 33, d: 15, banh: [22, 70] }, suv: { w: 98, h: 41, d: 17, banh: [22.5, 75.5] }, ban_tai: { w: 108, h: 40, d: 17, banh: [23, 85] },
  tai: { w: 126, h: 53, d: 17, banh: [16, 35, 105.5] }, khach: { w: 140, h: 49, d: 17, banh: [27.5, 118.5] }, sieu: { w: 106, h: 28, d: 16, banh: [23, 85] },
};
const MAU_XE = ["#43d3bd", "#f2c14e", "#86bff2", "#f29bb2", "#b9d96a", "#ff9f76", "#8fd8e8", "#d9c79c", "#c3cbea"];
const mauXe = (ma) => MAU_XE[(Number(ma.slice(2)) - 1) % MAU_XE.length];
/* Thân xe và bánh là phần tử riêng để bánh quay được. */
function thanXe(x) {
  const h = HINH_XE[x.loai];
  return [ve("use", { href: "#v-" + x.loai, width: h.w, height: h.h }), ...h.banh.map((b) =>
    ve("g", { transform: `translate(${b} ${h.h - h.d / 2})` }, ve("use", { class: "banh", href: "#v-banh", x: -h.d / 2, y: -h.d / 2, width: h.d, height: h.d })))];
}
function hinhXe(x, tiLe) {
  const h = HINH_XE[x.loai];
  return ve("svg", { class: "hinh-xe", viewBox: `0 0 ${h.w} ${h.h}`, width: h.w * tiLe, height: h.h * tiLe, style: `color:${mauXe(x.ma)}`, "aria-hidden": "true" }, ...thanXe(x));
}
const datXe = (e, p) => {
  e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${(xaGan(p.y) * TI_LE_XE).toFixed(3)})`;
  e.dataset.y = p.y;
};
const phanTuXe = (ma) => $(`#vat .xe[data-ma="${ma}"]`);

/* Khớp xe trong cảnh với danh sách từ máy chủ. Xe đang lái thì để yên. */
function capNhatXe(dsXe, maChon, khiBam) {
  for (const e of $$("#vat .xe")) if (!dsXe.some((x) => x.ma === e.dataset.ma)) e.remove();
  const tai = {};
  for (const x of dsXe) (tai[x.nut] ??= []).push(x);
  for (const [n, ds] of Object.entries(tai)) {
    // Bãi chỉ đủ chỗ cho vài xe. Xe đang chọn luôn có một chỗ, xe thừa thì ẩn và đếm trên biển tên nút.
    const vi = ds.findIndex((x) => x.ma === maChon);
    if (vi >= TOI_DA_DAU) ds.splice(TOI_DA_DAU - 1, 0, ...ds.splice(vi, 1));
    ds.forEach((x, i) => {
      let e = phanTuXe(x.ma);
      const h = HINH_XE[x.loai], p = choDau(Number(n), Math.min(i, TOI_DA_DAU - 1), ds.length);
      if (!e) {
        e = ve("g", { class: "xe", "data-ma": x.ma, role: "button", tabindex: 0, style: `color:${mauXe(x.ma)}` },
          ve("ellipse", { rx: h.w / 2, ry: 6, fill: "#000", opacity: 0.25 }),
          ve("g", { class: "chieu" }, ve("path", { class: "pha", d: `M${h.w / 2 - 4}-16l88-16v36l-88-10z`, fill: "url(#g-pha)" }), ve("g", { class: "than", transform: `translate(${-h.w / 2} ${-h.h})` }, ...thanXe(x))),
          ve("g", { class: "bien-so" }, ve("rect", { x: -29, y: 8, width: 58, height: 25, rx: 5 }), ve("text", { y: 27 }, x.ma)),
          ve("path", { class: "chi", d: "M-12-22L0-6 12-22z", transform: `translate(0 ${-h.h - 6})` }));
        e.onclick = () => khiBam(x.ma);
        datXe(e, p);
        $("#vat").append(e);
        if (!itDong.matches) $(".chieu", e).animate([{ transform: "translateX(90px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 700, easing: EM });
      }
      e.setAttribute("aria-label", `${x.ma}, ${x.ten}, đang ở nút ${n}`);
      e.classList.toggle("chon", x.ma === maChon);
      e.style.visibility = i < TOI_DA_DAU ? "" : "hidden";
      if (e.classList.contains("lai")) return;
      const cu = e.style.transform;
      datXe(e, p);
      xepLop(e);
      if (cu !== e.style.transform && !itDong.matches) e.animate([{ transform: cu }, { transform: e.style.transform }], { duration: 550, easing: EM });
    });
  }
  for (const n of CAC_NUT) {
    const du = (tai[n]?.length ?? 0) - TOI_DA_DAU, bien = $(".bien-ten", phanTuNut(n)), rong = du > 0 ? 134 : 64;
    $("text", bien).textContent = du > 0 ? `Nút ${n}, còn ${du} xe` : `Nút ${n}`;
    gan($("rect", bien), { x: -rong / 2, width: rong }, []);
  }
}

/* Xe chạy quanh hồ theo chiều ngắn hơn, máy quay bám theo. */
async function laiXe(ma, tu, den, tuCho, denCho) {
  const e = phanTuXe(ma);
  if (!e || itDong.matches) return;
  const xuoi = (den - tu + 32) % 32, quang = xuoi <= 16 ? xuoi : xuoi - 32, chieu = $(".chieu", e), banh = $$(".banh", e);
  e.classList.add("lai");
  let truoc = tuCho, lan = 0, khoi = 0, huong = 1;
  await khungHinh(1300 + Math.abs(quang) * 130, (t) => {
    if (!e.isConnected) return false;
    const u = emHaiDau(t), ra = kep(u / 0.12, 0, 1), vao = kep((1 - u) / 0.12, 0, 1), tren = diem(tu + quang * u);
    const p = ra < 1 ? tron(tuCho, tren, ra) : vao < 1 ? tron(denCho, tren, vao) : tren;
    const dx = p.x - truoc.x, dy = p.y - truoc.y, di = Math.hypot(dx, dy);
    datXe(e, p);
    xepLop(e);
    if (Math.abs(dx) > 0.4 && Math.sign(dx) !== huong) {
      huong = Math.sign(dx);
      chieu.style.transform = `scaleX(${huong})`;
    }
    lan += (di / (xaGan(p.y) * TI_LE_XE) / 8) * 57.3;
    for (const b of banh) b.style.transform = `rotate(${lan}deg)`;
    if ((khoi += di) > 46 && t < 0.85) {
      khoi = 0;
      phunKhoi({ x: p.x - huong * 30, y: p.y - 6 });
    }
    mayQuay(p, 1 + 0.24 * emHaiDau(kep(Math.min(t * 3.5, (1 - t) * 3.5), 0, 1)));
    truoc = p;
  });
  e.classList.remove("lai");
  mayQuay(truoc, 1);
}
const tron = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function phunKhoi(p) {
  const c = ve("circle", { r: 5, fill: "#fff" });
  $("#lop-tin").append(c);
  c.animate([{ transform: `translate(${p.x}px,${p.y}px) scale(.5)`, opacity: 0.45 }, { transform: `translate(${p.x}px,${p.y - 16}px) scale(2)`, opacity: 0 }], { duration: 700, easing: "ease-out" }).finished.then(() => c.remove());
}
function mayQuay(p, z) {
  const khung = $("#khung-canh"), { clientWidth: w, clientHeight: h } = khung, s = Math.min(w / 1200, h / 640);
  const x = (w - 1200 * s) / 2 + p.x * s, y = (h - 640 * s) / 2 + p.y * s;
  khung.style.transform = z <= 1.001 ? "" : `translate(${kep(w / 2 - x * z, w - w * z, 0).toFixed(1)}px,${kep(h / 2 - y * z, h - h * z, 0).toFixed(1)}px) scale(${z.toFixed(4)})`;
}

/* ---------- Tin nhắn */
function vetTin({ tu, den, mau, docVong, lech }) {
  return ve("path", { class: "vet", d: duongTin(tu, den, docVong, lech), stroke: mau, "marker-end": "url(#mui)" });
}
/* Một đốm sáng bay từ nút này sang nút kia, kéo theo vệt. con() trả false thì dừng. */
async function guiTin(tin, con = () => true) {
  const duong = vetTin(tin), dai = duong.getTotalLength(), dom = ve("g", {}, ...[[20, 0.3], [12, 0.75]].map(([r, mo]) => ve("circle", { r, fill: tin.mau, opacity: mo })), ve("circle", { r: 5, fill: "#fff" }));
  duong.removeAttribute("marker-end");
  duong.style.strokeDasharray = `${dai} ${dai}`;
  toaSong(tin.tu, tin.mau);
  $("#lop-tin").append(duong, dom);
  if (!itDong.matches)
    await khungHinh(560 + dai * 0.75, (t) => {
      if (!con()) return false;
      const u = emHaiDau(t), p = duong.getPointAtLength(dai * u);
      dom.setAttribute("transform", `translate(${p.x} ${p.y})`);
      duong.style.strokeDashoffset = dai * (1 - u);
    });
  duong.remove();
  dom.remove();
  if (con()) toaSong(tin.den, tin.mau);
}
function toaSong(n, mau) {
  if (itDong.matches) return;
  const p = dauTin(n);
  for (const tre of [0, 140]) {
    const c = ve("circle", { r: 30, fill: "none", stroke: mau, "stroke-width": 3 });
    $("#lop-tin").append(c);
    c.animate([{ transform: `translate(${p.x}px,${p.y}px) scale(.2)`, opacity: 0.9 }, { transform: `translate(${p.x}px,${p.y}px) scale(1.300)`, opacity: 0 }], { duration: 650 / tocDo, delay: tre / tocDo, easing: EM, fill: "backwards" }).finished.then(() => c.remove());
  }
}
/* Bong bóng thoại. ds là [nút, chữ, kiểu]; bong bóng còn dùng thì giữ nguyên. */
function noiThoai(ds) {
  const lop = $("#lop-loi"), giu = new Set(ds.map(([n, chu]) => n + chu));
  for (const e of [...lop.children]) if (!giu.has(e.dataset.k)) {
    e.dataset.k = "";
    e.firstChild.classList.add("di");
    setTimeout(() => e.remove(), 200);
  }
  ds.forEach(([n, chu, kieu = ""], i) => {
    if ($$("[data-k]", lop).some((e) => e.dataset.k === n + chu)) return;
    const p = dauTin(n), duoi = n in MAY, lech = n === 9, x = lech ? p.x - 44 : kep(p.x - 125, 6, 944); // nút 9 nói lệch sang phải để không che nút 3
    lop.append(ve("foreignObject", { "data-k": n + chu, x, y: duoi ? p.y + 26 : p.y - 122, width: 250, height: 118 },
      tao("div", { class: `thoai ${kieu}${duoi ? " duoi" : ""}${lech ? " lech" : ""}`, style: `--tre:${i * 60}ms` }, tao("p", {}, chu))));
  });
}
/* Pháo hoa khi cuộc so sánh kết thúc. */
function phaoHoa() {
  if (itDong.matches) return;
  [[330, 60, "#ffd27a"], [620, 20, "#7fe3ff"], [820, 74, "#ff9fc0"], [480, 96, "#b9f27c"]].forEach(([x, y, mau], i) => {
    for (let k = 0; k < 16; k++) {
      const c = ve("circle", { r: 3.2, fill: mau }), g = (k / 16) * 2 * Math.PI, xa = 46 + (k % 2) * 24;
      $("#lop-tin").append(c);
      c.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + xa * Math.cos(g)}px,${y + xa * Math.sin(g)}px)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x + xa * 1.1 * Math.cos(g)}px,${y + xa * 1.1 * Math.sin(g) + 22}px)`, opacity: 0 }],
        { duration: 1300, delay: i * 260, easing: EM, fill: "both" }).finished.then(() => c.remove());
    }
  });
}
