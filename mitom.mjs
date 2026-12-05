/* =====================================================================
   "Mời Dương bát mì tôm" – ủng hộ tác giả bằng QR chuyển khoản (VietQR)
   Icon tự vẽ phong cách dễ thương, không dùng ảnh ngoài.
   ===================================================================== */
const BANK_FALLBACK = { id: "VCB", account: "9979992697", owner: "VU HOANG DUONG", name: "Vietcombank" };
const NOTE = "MI TOM PDFVN";

/* ---------- icon tự vẽ ---------- */
const face = (y = 47) => `<g><circle cx="25" cy="${y}" r="2.6" fill="#4a2e22"/><circle cx="39" cy="${y}" r="2.6" fill="#4a2e22"/><circle cx="26" cy="${y - 1}" r=".9" fill="#fff"/><circle cx="40" cy="${y - 1}" r=".9" fill="#fff"/>
<path d="M29 ${y + 3}q3 3 6 0" stroke="#4a2e22" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="19.5" cy="${y + 3.5}" rx="3.2" ry="2" fill="#ff9aa8" opacity=".75"/><ellipse cx="44.5" cy="${y + 3.5}" rx="3.2" ry="2" fill="#ff9aa8" opacity=".75"/></g>`;
const steam = `<g class="mtsteam" stroke="#c9b8a8" stroke-width="2" fill="none" stroke-linecap="round"><path d="M24 14q-3-4 0-8"/><path d="M32 13q-3-4 0-8"/><path d="M40 14q-3-4 0-8"/></g>`;
const bowl = (inner, tint = "#ffb347") => `<path d="M8 32h48a24 24 0 0 1-48 0z" fill="${tint}"/><path d="M8 32h48" stroke="#e0892b" stroke-width="2"/>
<path d="M14 38h36" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 3" opacity=".7"/>${face(46)}${inner}`;
const noodles = `<path d="M10 32Q32 10 54 32z" fill="#fbe2a0"/><g stroke="#f2c25a" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M16 30q4-5 8 0t8 0 8 0 8 0"/><path d="M20 24q4-4 8 0t8 0 8 0"/></g>`;
const chop = `<g stroke="#a0673d" stroke-width="2.6" stroke-linecap="round"><path d="M44 30L58 8"/><path d="M48 31L61 11"/></g>`;
const egg = `<ellipse cx="26" cy="22" rx="9" ry="6.5" fill="#fff" stroke="#f0e6da"/><circle cx="26" cy="22.5" r="4.2" fill="#ffb21e"/>`;
const sausage = `<circle cx="39" cy="22" r="4" fill="#ff7a7a" stroke="#e25555"/><circle cx="39" cy="22" r="1.6" fill="#ffb0b0"/><circle cx="16" cy="28" r="3.4" fill="#ff7a7a" stroke="#e25555"/>`;
const greens = `<path d="M31 17q2-6 7-5q-2 5-7 5z" fill="#5cc46b"/><path d="M45 27q4-5 7-2q-3 4-7 2z" fill="#5cc46b"/>`;
const svg = (body, label) => `<svg viewBox="0 0 64 64" width="56" height="56" role="img" aria-label="${label}">${body}</svg>`;
export const MT_ICONS = {
  tron: svg(steam + noodles + bowl(""), "Mì tôm trơn"),
  trung: svg(steam + noodles + egg + bowl(""), "Mì tôm trứng"),
  full: svg(steam + noodles + egg + sausage + greens + chop + bowl(""), "Mì tôm full topping"),
  lau: svg(`${steam}<path d="M4 31h4M56 31h4" stroke="#8a8f99" stroke-width="3" stroke-linecap="round"/>${noodles}${egg}${sausage}${greens}
    <path d="M8 30h48v6a24 22 0 0 1-48 0z" fill="#ff8f6b"/><path d="M8 30h48" stroke="#e2643f" stroke-width="2"/>${face(44)}
    <g stroke="#a0673d" stroke-width="2.2" stroke-linecap="round"><path d="M14 28L6 8"/><path d="M50 28L58 8"/><path d="M32 26V4"/></g>`, "Lẩu mì cả nhóm"),
  thung: svg(`<path d="M8 22l24-10 24 10v30l-24 9-24-9z" fill="#ffcf7a" stroke="#e0a43b" stroke-width="2"/><path d="M8 22l24 10 24-10M32 32v29" stroke="#e0a43b" stroke-width="2" fill="none"/>
    <rect x="13" y="34" width="14" height="10" rx="3" fill="#fff" transform="skewY(14) translate(0 -7)"/><text x="20" y="41" font-size="8" font-weight="700" fill="#e25555" text-anchor="middle" transform="skewY(14) translate(0 -7)">30</text>
    <g transform="translate(36 34) skewY(-22)"><circle cx="5" cy="5" r="1.7" fill="#4a2e22"/><circle cx="13" cy="5" r="1.7" fill="#4a2e22"/><path d="M7 9q2 2 4 0" stroke="#4a2e22" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>
    <path d="M26 6q6 2 0 6M38 6q-6 2 0 6" stroke="#ff8fa3" stroke-width="2.4" fill="none" stroke-linecap="round"/>`, "Thùng mì 30 gói"),
};
export const MT_ICON_SMALL = svg(steam + noodles + bowl(""), "Bát mì tôm").replace('width="56" height="56"', 'width="22" height="22"');

const TIERS = [
  { k: "tron", v: 10000, name: "Mì tôm trơn", sub: "Cứu đói 1 đêm sửa lỗi", react: "Húp xì xụp!" },
  { k: "trung", v: 20000, name: "Mì tôm trứng", sub: "Có sức làm thêm tính năng", react: "Có trứng là có tất cả!" },
  { k: "full", v: 50000, name: "Mì tôm full topping", sub: "Trứng, xúc xích, rau, đủ cả", react: "Sang chảnh quá ạ 🥹" },
  { k: "lau", v: 100000, name: "Lẩu mì cả nhóm", sub: "Dương mời cả team cùng code", react: "Đại gia đây rồi 😭" },
  { k: "thung", v: 0, name: "Thùng mì 30 gói", sub: "Tùy tâm – đủ ăn cả tháng, đội ơn 🙇", react: "Ân nhân của mì tôm!" },
];
const HELLO = [
  "Đằng sau mỗi tính năng là một gói mì tôm 🍜",
  "Bạn tiết kiệm 2 tiếng làm tay, Dương chỉ xin 3 phút úp mì 😄",
  "Code chạy bằng logic, Dương chạy bằng mì tôm ⚡",
  "Mì chín sau 3 phút, bug sửa sau 1 bát 🐛🔨",
];

const CSS = `
.mtmodal{position:fixed;inset:0;z-index:80;background:rgba(20,16,12,.45);display:flex;align-items:center;justify-content:center;padding:14px}
.mtbox{background:var(--sheet,#fff);color:var(--ink,#1d1d1f);border-radius:18px;max-width:440px;width:100%;max-height:94vh;overflow:auto;padding:18px 18px 16px;position:relative;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.mthead{display:flex;gap:12px;align-items:center;padding-right:28px}
.mthead h3{margin:0;font-size:19px}.mthead p{margin:2px 0 0;color:var(--muted,#6b6b6b);font-size:13.5px}
.mtx{position:absolute;top:10px;right:12px;border:none;background:none;font-size:24px;line-height:1;cursor:pointer;color:var(--muted,#888)}
.mttiers{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 10px}
.mttier{display:flex;gap:8px;align-items:center;text-align:left;border:1.5px solid var(--line,#e6e1da);background:var(--paper,#fffdf9);border-radius:12px;padding:6px 8px;cursor:pointer;color:inherit;font:inherit}
.mttier:hover{border-color:#ffb347}.mttier.on{border-color:#e0892b;background:#fff4e2;box-shadow:0 0 0 2px #ffd9a3 inset}
[data-theme="dark"] .mttier.on{background:#3a2a17}
.mttier svg{flex:none;width:44px;height:44px}.mttier b{display:block;font-size:13.5px}.mttier small{display:block;color:var(--muted,#777);font-size:11.5px;line-height:1.3}
.mttier .pr{color:#d2691e;font-weight:700;font-size:13px}
.mttier.wide{grid-column:1/-1}
.mtreact{min-height:26px;text-align:center;font-weight:700;color:#d2691e;font-size:15px}
.mtreact.pop{animation:mtpop .45s ease}
@keyframes mtpop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}
.mtpay{display:flex;gap:14px;align-items:center;border-top:1px dashed var(--line,#e6e1da);padding-top:12px}
.mtqr{width:150px;height:150px;flex:none;border-radius:10px;background:#fff;border:1px solid var(--line,#e6e1da);object-fit:contain}
.mtinfo{font-size:13.5px;line-height:1.55}.mtinfo .amt{font-size:20px;font-weight:800}
.mtinfo input{width:120px;padding:5px 8px;border:1px solid var(--line,#ccc);border-radius:8px;font:inherit;background:var(--paper,#fff);color:inherit}
.mtlink{background:none;border:none;color:#1e63d6;padding:0;cursor:pointer;font:inherit;text-decoration:underline}
.mtthanks{margin:12px 0 0;text-align:center;font-size:13px;color:var(--muted,#6b6b6b)}
.mtsteam path{animation:mtst 2.4s ease-in-out infinite}.mtsteam path:nth-child(2){animation-delay:.4s}.mtsteam path:nth-child(3){animation-delay:.8s}
@keyframes mtst{0%,100%{opacity:.2;transform:translateY(2px)}50%{opacity:1;transform:translateY(-1px)}}
.mtfoot{display:flex;justify-content:center;padding:26px 12px 34px}
.mtfootbtn{display:inline-flex;gap:8px;align-items:center;border:1.5px dashed #f0b36a;background:transparent;color:inherit;border-radius:999px;padding:7px 16px;cursor:pointer;font:600 14px var(--font-body,inherit)}
.mtfootbtn:hover{background:#fff4e2}[data-theme="dark"] .mtfootbtn:hover{background:#3a2a17}
.mttoast{position:fixed;right:16px;bottom:16px;z-index:70;max-width:340px;background:var(--sheet,#fff);border:1px solid var(--line,#e6e1da);border-radius:14px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.18);display:flex;gap:10px;align-items:flex-start;animation:mtpop .4s ease}
.mttoast p{margin:0 0 8px;font-size:13.5px}.mttoast .row{display:flex;gap:8px;flex-wrap:wrap}
.mttoast button{border-radius:8px;padding:5px 10px;font:600 13px inherit;cursor:pointer;border:1px solid var(--line,#ddd);background:var(--paper,#fff);color:inherit}
.mttoast button.go{background:#e0892b;border-color:#e0892b;color:#fff}
@media (max-width:420px){.mtpay{flex-direction:column}.mtqr{width:190px;height:190px}.mtinfo{text-align:center}}
`;
let cssDone = false;
const css = () => { if (cssDone) return; cssDone = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); };
const vnd = (v) => v.toLocaleString("vi-VN") + " đ";

export function openMiTom(bankIn) {
  css();
  const B = { ...BANK_FALLBACK, ...(bankIn || {}) };
  if (bankIn && bankIn.id && !bankIn.name) B.name = bankIn.id === "VCB" ? "Vietcombank" : bankIn.id;
  document.querySelector(".mtmodal")?.remove();
  const m = document.createElement("div");
  m.className = "mtmodal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Mời Dương bát mì tôm");
  m.innerHTML = `<div class="mtbox">
    <button class="mtx" type="button" aria-label="Đóng">×</button>
    <div class="mthead">${MT_ICONS.full}<div><h3>Mời Dương bát mì tôm</h3><p>${HELLO[Math.floor(Math.random() * HELLO.length)]}</p></div></div>
    <div class="mttiers">${TIERS.map((t, i) => `<button type="button" class="mttier${i === 4 ? " wide" : ""}${i === 1 ? " on" : ""}" data-i="${i}">${MT_ICONS[t.k]}<span><b>${t.name}</b><small>${t.sub}</small><span class="pr">${t.v ? vnd(t.v).replace(" đ", "đ").replace(".000đ", "K") : "Tùy tâm"}</span></span></button>`).join("")}</div>
    <div class="mtreact" aria-live="polite"></div>
    <div class="mtpay">
      <img class="mtqr" alt="Mã QR chuyển khoản">
      <div class="mtinfo">
        <div class="amt"></div>
        <div class="custom" hidden>Số tiền: <input type="number" min="1000" step="1000" inputmode="numeric" placeholder="vd 200000"></div>
        <div>Mở app ngân hàng, quét mã là xong</div>
        <div>${B.name} · ${B.owner}</div>
        <div class="acc"><button class="mtlink" type="button">Hiện số tài khoản</button></div>
      </div>
    </div>
    <p class="mtthanks">Cảm ơn bạn! Bát mì này sẽ biến thành tính năng mới 🍜✨<br>Các công cụ miễn phí vẫn dùng như cũ, ủng hộ hay không là hoàn toàn tùy bạn.</p>
  </div>`;
  document.body.appendChild(m);
  const $q = (s) => m.querySelector(s);
  const qrOf = (amount) => `https://img.vietqr.io/image/${encodeURIComponent(B.id)}-${encodeURIComponent(B.account)}-compact2.png?${amount ? `amount=${amount}&` : ""}addInfo=${encodeURIComponent(NOTE)}&accountName=${encodeURIComponent(B.owner)}`;
  let cur = 1;
  const show = (i, pop) => {
    cur = i; const t = TIERS[i];
    m.querySelectorAll(".mttier").forEach((b) => b.classList.toggle("on", +b.dataset.i === i));
    const custom = !t.v; $q(".custom").hidden = !custom;
    const v = custom ? Math.round(+$q(".custom input").value || 0) : t.v;
    $q(".amt").textContent = v ? vnd(v) : "Bạn tự nhập số tiền";
    $q(".mtqr").src = qrOf(v >= 1000 ? v : 0);
    if (pop) { const r = $q(".mtreact"); r.classList.remove("pop"); void r.offsetWidth; r.textContent = t.react; r.classList.add("pop"); }
  };
  m.querySelectorAll(".mttier").forEach((b) => b.addEventListener("click", () => show(+b.dataset.i, true)));
  let tmr; $q(".custom input").addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(() => show(cur, false), 500); });
  $q(".acc").addEventListener("click", (e) => {
    if (!e.target.closest("button")) return;
    $q(".acc").innerHTML = `Số TK: <b>${B.account}</b> <button class="mtlink" type="button">Sao chép</button>`;
    $q(".acc button").addEventListener("click", (ev) => { ev.stopPropagation(); navigator.clipboard?.writeText(B.account).then(() => { ev.target.textContent = "Đã chép ✓"; }); });
  }, { once: true });
  const close = () => { m.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc);
  $q(".mtx").addEventListener("click", close);
  m.addEventListener("click", (e) => { if (e.target === m) close(); });
  show(1, false);
}

/* nút ở chân trang */
export function mountFooter(after, getBank) {
  css();
  const f = document.createElement("div"); f.className = "mtfoot";
  f.innerHTML = `<button class="mtfootbtn" type="button">${MT_ICON_SMALL}<span>Mời Dương bát mì tôm</span></button>`;
  f.querySelector("button").addEventListener("click", () => openMiTom(getBank()));
  after.insertAdjacentElement("afterend", f);
}

/* lời nhắc nhẹ sau khi tải file xong: tối đa 1 lần/ngày, chỉ khi chưa có PRO */
const LS = "tachpdf_mitom_nudge";
export function nudge(getBank) {
  try {
    const today = new Date().toISOString().slice(0, 10), st = JSON.parse(localStorage.getItem(LS) || "{}");
    if (st.day === today || (st.off && Date.now() < st.off)) return;
    localStorage.setItem(LS, JSON.stringify({ ...st, day: today }));
  } catch { return; }
  css();
  document.querySelector(".mttoast")?.remove();
  const t = document.createElement("div"); t.className = "mttoast"; t.setAttribute("role", "status");
  t.innerHTML = `${MT_ICON_SMALL.replace('width="22" height="22"', 'width="40" height="40"')}<div><p>Xong trong nháy mắt, nhanh hơn úp mì 🍜<br>Mời Dương một bát không?</p><div class="row"><button class="go" type="button">Mời một bát</button><button class="later" type="button">Để lần sau 😅</button></div></div>`;
  document.body.appendChild(t);
  const bye = () => t.remove();
  t.querySelector(".go").addEventListener("click", () => { bye(); openMiTom(getBank()); });
  t.querySelector(".later").addEventListener("click", () => { bye(); try { const st = JSON.parse(localStorage.getItem(LS) || "{}"); localStorage.setItem(LS, JSON.stringify({ ...st, off: Date.now() + 3 * 864e5 })); } catch {} });
  setTimeout(bye, 15000);
}
