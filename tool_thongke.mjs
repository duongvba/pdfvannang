/* =====================================================================
   Thống kê (chỉ quản trị): người dùng, doanh thu, công cụ dùng nhiều, khách tiềm năng.
   Dữ liệu lấy từ máy chủ bản quyền (action "stats"), máy chủ tự kiểm tra email quản trị.
   Bấm vào thẻ số liệu, cột biểu đồ, thanh công cụ, dòng khách → mở bảng chi tiết bên phải.
   ===================================================================== */
const KNAME = { hd: "Tách hóa đơn", xml: "Đọc hóa đơn XML", nhan: "Tách theo nhãn", trich: "Trích xuất ra Excel", dong: "Đóng dấu", tron: "Trộn thư", word: "PDF sang Word", excel: "PDF sang Excel", matkhau: "Mật khẩu PDF", nen: "Nén PDF", che: "Che thông tin", sosanh: "So sánh 2 bản", ghep: "Ghép trang", chup: "Chụp giấy tờ", tachtrang: "Tách trang", anh: "PDF sang ảnh", sua: "Sửa PDF", nennho: "Nén file nhỏ" };
const UNIT = { hd: "hóa đơn", xml: "hóa đơn", nhan: "file", trich: "file", dong: "file", tron: "file", word: "trang", excel: "trang", matkhau: "file", nen: "file lớn", che: "lần", sosanh: "lần", ghep: "lần", chup: "lần", tachtrang: "file", anh: "ảnh", sua: "file", nennho: "file" };
const HOT = 0.7;   // khách tiềm năng: đã dùng từ 70% lượt dùng thử của một công cụ
const DAY = 864e5;

const IC = {
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  plus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  crown: '<path d="m2 7 4.5 4L12 4l5.5 7L22 7l-2 12H4z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  fire: '<path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-4 1-6.5 1-8.5z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  dl: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16"/>',
};
const ico = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

const CSS = `
#viewThongKe{--c1:#2563eb;--c2:#16a34a;--c3:#7c3aed;--c4:#d97706;--c5:#dc2626;--c6:#0891b2}
.tkhero{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 18px;border-radius:14px;border:1px solid var(--line);
  background:linear-gradient(120deg,color-mix(in srgb,var(--stamp) 9%,var(--sheet)),var(--sheet) 55%,color-mix(in srgb,#2563eb 7%,var(--sheet)))}
.tkhero .t{display:grid;gap:2px;margin-right:auto}.tkhero .t b{font:700 16px var(--font-display)}.tkhero .t span{font-size:13px;color:var(--muted)}
.tkhero .live{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted)}
.tkhero .live i{width:8px;height:8px;border-radius:50%;background:#16a34a;box-shadow:0 0 0 3px color-mix(in srgb,#16a34a 25%,transparent)}
.tkibtn{display:inline-flex;align-items:center;gap:6px;font:600 13.5px var(--font-body);padding:8px 14px;border-radius:9px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer}
.tkibtn:hover{border-color:color-mix(in srgb,var(--stamp) 45%,var(--line))}.tkibtn.pri{background:var(--stamp);border-color:var(--stamp);color:#fff}
.tkibtn:disabled{opacity:.6;cursor:wait}.tkibtn.spin svg{animation:tkspin 1s linear infinite}@keyframes tkspin{to{transform:rotate(360deg)}}
.tkkpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
@media (max-width:900px){.tkkpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
.tkk{position:relative;text-align:left;font:inherit;color:inherit;background:var(--sheet);border:1px solid var(--line);border-radius:14px;padding:14px 16px 12px;cursor:pointer;
  display:grid;grid-template-columns:1fr auto;gap:2px 10px;transition:transform .15s,box-shadow .15s,border-color .15s;overflow:hidden}
.tkk::before{content:"";position:absolute;inset:0 auto 0 0;width:4px;background:var(--c)}
.tkk:hover{transform:translateY(-2px);box-shadow:0 8px 22px -12px rgba(16,24,40,.35);border-color:color-mix(in srgb,var(--c) 45%,var(--line))}
.tkk:focus-visible{outline:2px solid var(--c);outline-offset:2px}
.tkk .ic{grid-row:1/3;grid-column:2;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent)}
.tkk small{color:var(--muted);font-size:12.5px;font-weight:600}
.tkk b{font:700 26px/1.15 var(--font-display);font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.tkk i{grid-column:1/3;font-style:normal;font-size:12px;color:var(--muted);display:flex;justify-content:space-between;gap:6px;margin-top:4px}
.tkk i em{font-style:normal;color:var(--c);font-weight:600;opacity:0;transition:opacity .15s;white-space:nowrap}.tkk:hover i em{opacity:1}
.tkgrid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px}
.tkgrid3{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:16px}
@media (max-width:1000px){.tkgrid,.tkgrid3{grid-template-columns:1fr}}
.tkcard{background:var(--sheet);border:1px solid var(--line);border-radius:14px;padding:16px 18px;display:grid;gap:10px;align-content:start;min-width:0}
.tkh{display:flex;align-items:baseline;gap:8px;margin:0;font:700 15px var(--font-display)}.tkh span{font:400 12.5px var(--font-body);color:var(--muted)}.tkh .r{margin-left:auto}
.tkchart{width:100%;height:auto;display:block;overflow:visible}
.tkchart text{font:11px var(--font-body);fill:var(--muted)}
.tkchart .grid{stroke:var(--line);stroke-dasharray:3 4}
.tkchart .col{cursor:pointer}.tkchart .col rect.hit{fill:transparent}
.tkchart .col rect.b{fill:url(#tkGrad);transition:opacity .15s}.tkchart .col:hover rect.hit{fill:color-mix(in srgb,var(--stamp) 7%,transparent)}
.tkchart .col:hover rect.b{opacity:.8}
.tkchart .cum{fill:none;stroke:#2563eb;stroke-width:2}.tkchart .cumdot{fill:#2563eb}
.tklegend{display:flex;gap:14px;font-size:12px;color:var(--muted)}.tklegend span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:var(--c)}
.tktool{display:grid;gap:4px}
.tktool button{all:unset;cursor:pointer;display:grid;grid-template-columns:minmax(90px,130px) 1fr 70px;gap:10px;align-items:center;font-size:13px;padding:5px 8px;border-radius:8px}
.tktool button:hover{background:color-mix(in srgb,var(--stamp) 7%,transparent)}
.tktool .track{height:10px;border-radius:6px;background:color-mix(in srgb,var(--muted) 14%,transparent);overflow:hidden}
.tktool .track span{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#f97316,var(--stamp))}
.tktool .n{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.tkdonut{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.tkdonut svg{width:180px;height:180px;flex:none}.tkdonut path{cursor:pointer;transition:opacity .15s}.tkdonut path:hover{opacity:.75}
.tkdonut .lg{display:grid;gap:6px;flex:1;min-width:140px}
.tkdonut .lg button{all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;font-size:13px;padding:4px 6px;border-radius:7px}
.tkdonut .lg button:hover{background:color-mix(in srgb,var(--muted) 12%,transparent)}
.tkdonut .lg i{width:10px;height:10px;border-radius:3px;background:var(--c)}.tkdonut .lg b{margin-left:auto;font-variant-numeric:tabular-nums}
.tktbl{width:100%;border-collapse:collapse;font-size:13px}
.tktbl th,.tktbl td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}
.tktbl th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap;position:sticky;top:0;background:var(--sheet);z-index:1}
.tktbl th[data-k]{cursor:pointer;user-select:none}.tktbl th[data-k]:hover{color:var(--ink)}
.tktbl tbody tr[data-u],.tktbl tbody tr[data-o]{cursor:pointer}
.tktbl tbody tr:hover td{background:color-mix(in srgb,var(--stamp) 5%,transparent)}
.tktbl td.num{text-align:right;font-variant-numeric:tabular-nums}
.tkwrap{max-height:520px;overflow:auto;border:1px solid var(--line);border-radius:10px}
.tkwho{display:flex;align-items:center;gap:9px;min-width:0}.tkwho>div{min-width:0}.tkwho b{display:block;font-weight:600}.tkwho small{color:var(--muted);display:block;overflow:hidden;text-overflow:ellipsis}
.tkav{width:30px;height:30px;flex:none;border-radius:50%;display:grid;place-items:center;font:700 12px var(--font-display);color:#fff}
.tkplan{display:inline-block;font:700 11px var(--font-body);padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--muted) 15%,transparent);color:var(--muted)}
.tkplan.pro{background:color-mix(in srgb,#16a34a 16%,transparent);color:#16a34a}
.tkplan.exp{background:color-mix(in srgb,#dc2626 13%,transparent);color:#dc2626}
.tkplan.wait{background:color-mix(in srgb,#d97706 16%,transparent);color:#b45309}
.tkmeter{display:inline-block;width:80px;height:7px;border-radius:4px;background:var(--line);vertical-align:middle;margin-right:8px;overflow:hidden}
.tkmeter span{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#dc2626)}
.tkbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tkin{padding:8px 11px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:inherit;font-size:13.5px}
.tkempty{padding:22px;text-align:center;color:var(--muted);font-size:13px}
.tkfoot{font-size:12px;color:var(--muted);margin:0}
/* bảng chi tiết trượt từ phải */
.tkdim{position:fixed;inset:0;background:rgba(15,23,42,.35);z-index:900;opacity:0;transition:opacity .2s}
.tkdim.on{opacity:1}
.tkdrawer{position:fixed;top:0;right:0;bottom:0;width:min(880px,100vw);background:var(--sheet);z-index:901;box-shadow:-20px 0 40px -20px rgba(0,0,0,.35);
  display:grid;grid-template-rows:auto auto 1fr;transform:translateX(100%);transition:transform .22s ease}
.tkdrawer.on{transform:none}
.tkdh{display:flex;align-items:flex-start;gap:12px;padding:18px 20px 12px;border-bottom:1px solid var(--line)}
.tkdh .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);flex:none}
.tkdh h3{margin:0;font:700 18px var(--font-display)}.tkdh p{margin:2px 0 0;color:var(--muted);font-size:13px}
.tkdh .x{margin-left:auto;all:unset;cursor:pointer;width:34px;height:34px;display:grid;place-items:center;border-radius:9px;color:var(--muted);margin-left:auto}
.tkdh .x:hover{background:color-mix(in srgb,var(--muted) 15%,transparent);color:var(--ink)}
.tkdt{display:flex;gap:8px;flex-wrap:wrap;padding:10px 20px;border-bottom:1px solid var(--line);align-items:center}
.tkdt .sum{margin-right:auto;font-size:13px;color:var(--muted)}.tkdt .sum b{color:var(--ink)}
.tkdb{overflow:auto;padding:12px 20px 24px}
.tkdb .tkwrap{max-height:none;border:0}
.tkstats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}
.tkstats div{border:1px solid var(--line);border-radius:10px;padding:10px 12px}.tkstats small{display:block;color:var(--muted);font-size:12px}.tkstats b{font:700 18px var(--font-display)}
.tkusage{display:grid;grid-template-columns:130px 1fr 110px;gap:8px 12px;align-items:center;font-size:13px}
.tkusage .track{height:8px;border-radius:5px;background:color-mix(in srgb,var(--muted) 14%,transparent);overflow:hidden}
.tkusage .track span{display:block;height:100%;background:#2563eb}.tkusage .track span.hi{background:linear-gradient(90deg,#f59e0b,#dc2626)}
.tkusage .n{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.tkact{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.tkab{font:600 12.5px var(--font-body);padding:5px 10px;border-radius:8px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer;white-space:nowrap}
.tkab:hover{border-color:currentColor}.tkab.ok{background:#16a34a;border-color:#16a34a;color:#fff}.tkab.ok:hover{background:#15803d}
.tkab.pro{color:#16a34a;border-color:color-mix(in srgb,#16a34a 40%,var(--line))}.tkab.warn{color:#b45309}.tkab.no{color:#dc2626}
.tkab:disabled{opacity:.55;cursor:wait}
.tktoast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:950;background:#111827;color:#fff;padding:10px 16px;border-radius:10px;font-size:13.5px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);max-width:92vw}
.tktoast.err{background:#b91c1c}
.tkform{display:grid;gap:12px;max-width:520px}.tkform label{display:grid;gap:4px;font-size:13px;color:var(--muted)}
.tkform input,.tkform select{padding:9px 11px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:14px var(--font-body)}
.tkform .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tksec{font:700 13px var(--font-display);margin:18px 0 8px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
`;
const fmtN = (n) => Math.round(n || 0).toLocaleString("vi-VN");
const fmtM = (n) => fmtN(n) + "đ";
const fmtD = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("vi-VN"); };
const fmtDT = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }); };
const ago = (iso, now) => {
  if (!iso) return "—"; const t = new Date(iso); if (isNaN(t)) return "—";
  const m = (now - t) / 6e4; if (m < 60) return Math.max(1, Math.round(m)) + " phút trước"; if (m < 1440) return Math.round(m / 60) + " giờ trước";
  const d = Math.round(m / 1440); return d === 1 ? "hôm qua" : d < 60 ? d + " ngày trước" : fmtD(iso);
};
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const AVC = ["#e0574a", "#2563eb", "#7c3aed", "#0891b2", "#16a34a", "#d97706", "#db2777", "#4f46e5"];
const avColor = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AVC[h % AVC.length]; };

export function initThongKe(D, cloud) {
  const { $, esc } = D;
  if (!document.getElementById("tkCss")) { const s = document.createElement("style"); s.id = "tkCss"; s.textContent = CSS; document.head.appendChild(s); }
  const root = $("viewThongKe");
  root.innerHTML = `
<div class="tkhero">
  <div class="t"><b>Bảng điều khiển</b><span id="tkWhen">Số liệu lấy từ trang tính BanQuyen_PDF</span></div>
  <span class="live" id="tkLive" hidden><i></i>Đã đồng bộ</span>
  <button class="tkibtn" type="button" id="tkManual" hidden title="Khách chuyển khoản qua Zalo/QR mà không tạo đơn trong app">${ico("money", 16)}<span>Ghi nhận thanh toán</span></button>
  <button class="tkibtn pri" type="button" id="tkLoad">${ico("refresh", 16)}<span>Tải số liệu</span></button>
</div>
<div class="status" id="tkStatus" role="status">Bấm "Tải số liệu" để xem thống kê.</div>
<div id="tkBody" hidden style="display:grid;gap:16px"></div>`;
  let data = null, A = null, sortK = "last", sortDir = -1, q = "", fPlan = "", page = 0;
  const status = (t, err) => { const el = $("tkStatus"); el.hidden = !t; el.textContent = t; el.className = "status" + (err ? " err" : ""); };

  async function load() {
    if (!cloud.CLOUD) { status("App chưa kết nối máy chủ bản quyền.", true); return; }
    if (!cloud.loggedIn()) { status("Hãy đăng nhập bằng tài khoản quản trị trước.", true); return; }
    const b = $("tkLoad"); b.disabled = true; b.classList.add("spin"); if (!data) status("Đang tải số liệu…");
    try { data = await cloud.stats(); A = analyse(); render(); status(""); $("tkManual").hidden = false; }
    catch (e) { status(e.message || String(e), true); }
    b.disabled = false; b.classList.remove("spin"); b.querySelector("span").textContent = "Làm mới";
  }
  $("tkLoad").addEventListener("click", load);

  function analyse() {
    const now = new Date(data.now), N = +now, users = data.users, free = data.free || {};
    const paidPlan = (u) => u.plan === "PRO" || u.plan === "PLUS";
    const isPro = (u) => paidPlan(u) && (!u.expires || new Date(u.expires) >= now);
    const expired = (u) => paidPlan(u) && u.expires && new Date(u.expires) < now;
    const since = (iso, days) => !!iso && N - new Date(iso) <= days * DAY;
    const tot = (u) => Object.values(u.use || {}).reduce((a, b) => a + (+b || 0), 0);
    const today = dayKey(now);
    const done = data.orders.filter((o) => /^Đã kích hoạt/.test(o.status));
    const ym = now.getFullYear() * 12 + now.getMonth();
    const inMonth = (o) => { const d = new Date(o.confirmed || o.time); return d.getFullYear() * 12 + d.getMonth() === ym; };
    const L = {
      all: users,
      newToday: users.filter((u) => u.created && dayKey(new Date(u.created)) === today),
      new7: users.filter((u) => since(u.created, 7)),
      new30: users.filter((u) => since(u.created, 30)),
      act1: users.filter((u) => since(u.last, 1)),
      act7: users.filter((u) => since(u.last, 7)),
      pro: users.filter(isPro),
      soon: users.filter((u) => isPro(u) && u.expires && new Date(u.expires) - now <= 30 * DAY),
      exp: users.filter(expired),
      trial: users.filter((u) => !paidPlan(u)),
      done, doneMonth: done.filter(inMonth),
      pending: data.orders.filter((o) => /^Khách báo/.test(o.status)),
      waiting: data.orders.filter((o) => /^Chờ/.test(o.status)),
    };
    const k = {
      revMonth: L.doneMonth.reduce((a, o) => a + o.amount, 0), revAll: done.reduce((a, o) => a + o.amount, 0),
      conv: users.length ? (users.filter(paidPlan).length / users.length) * 100 : 0,
    };
    const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(N - i * DAY); days.push({ key: dayKey(d), label: `${d.getDate()}/${d.getMonth() + 1}`, n: 0, users: [] }); }
    const di = Object.fromEntries(days.map((d, i) => [d.key, i]));
    users.forEach((u) => { if (u.created) { const i = di[dayKey(new Date(u.created))]; if (i !== undefined) { days[i].n++; days[i].users.push(u); } } });
    const before = users.filter((u) => u.created && new Date(u.created) < new Date(N - 29 * DAY).setHours(0, 0, 0, 0)).length;
    let acc = before; days.forEach((d) => { acc += d.n; d.cum = acc; });
    const kinds = Object.keys(data.kinds || KNAME).map((kd) => ({ k: kd, total: users.reduce((a, u) => a + (+u.use[kd] || 0), 0), users: users.filter((u) => (+u.use[kd] || 0) > 0).length }))
      .filter((x) => x.users > 0).sort((a, b) => b.users - a.users || b.total - a.total);
    const hot = users.filter((u) => !isPro(u)).map((u) => {
      let best = null;
      for (const kd of Object.keys(u.use || {})) { const f = free[kd]; if (!(f > 0)) continue; const r = (+u.use[kd] || 0) / f; if (r >= HOT && (!best || r > best.r)) best = { k: kd, r, used: u.use[kd], free: f }; }
      return best ? { u, ...best } : null;
    }).filter(Boolean).sort((a, b) => b.r - a.r || new Date(b.u.last) - new Date(a.u.last));
    return { now, N, L, k, days, kinds, hot, isPro, expired, paidPlan, tot, free };
  }

  /* ---------- các mẩu HTML dùng chung ---------- */
  const who = (u) => `<div class="tkwho"><span class="tkav" style="background:${avColor(u.email)}">${esc((u.name || u.email).trim()[0] || "?")}</span><div><b>${esc(u.name || "(chưa có tên)")}</b><small>${esc(u.email)}</small></div></div>`;
  const planTag = (u) => A.isPro(u) ? `<span class="tkplan pro">${esc(u.plan)}</span>` : A.expired(u) ? `<span class="tkplan exp">Hết hạn</span>` : `<span class="tkplan">Dùng thử</span>`;
  const stTag = (s) => `<span class="tkplan ${/^Đã kích hoạt/.test(s) ? "pro" : /^Đã hủy/.test(s) ? "" : /^Khách báo/.test(s) ? "exp" : "wait"}">${esc(s)}</span>`;
  const userRows = (list, cols) => list.length ? `<div class="tkwrap"><table class="tktbl"><thead><tr><th>Khách</th>${cols.map((c) => `<th${c.num ? ' style="text-align:right"' : ""}>${c.h}</th>`).join("")}</tr></thead><tbody>
    ${list.map((u) => `<tr data-u="${esc(u.email)}"><td>${who(u)}</td>${cols.map((c) => `<td${c.num ? ' class="num"' : ""}>${c.f(u)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="tkempty">Không có ai.</div>`;
  const pendingOrder = (o) => /^(Chờ|Khách báo)/.test(o.status);
  const orderRows = (list) => list.length ? `<div class="tkwrap"><table class="tktbl"><thead><tr><th>Mã đơn</th><th>Thời gian</th><th>Khách</th><th>Gói</th><th style="text-align:right">Số tiền</th><th>Trạng thái</th>${list.some(pendingOrder) ? "<th>Xử lý</th>" : ""}</tr></thead><tbody>
    ${list.map((o) => `<tr data-u="${esc(o.email)}"><td><b>${esc(o.code)}</b></td><td>${fmtDT(o.time)}</td><td>${who(o)}</td><td>${esc(o.plan)}</td><td class="num">${fmtM(o.amount)}</td><td>${stTag(o.status)}</td>${list.some(pendingOrder) ? `<td>${pendingOrder(o) ? `<div class="tkact"><button class="tkab ok" type="button" data-act="confirm" data-code="${esc(o.code)}" title="Đã thấy tiền về tài khoản: kích hoạt gói cho khách và tính vào doanh thu">✓ Đã nhận tiền</button><button class="tkab no" type="button" data-act="cancel" data-code="${esc(o.code)}">Hủy</button></div>` : ""}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : `<div class="tkempty">Không có đơn nào.</div>`;
  const C = { plan: { h: "Gói", f: planTag }, created: { h: "Đăng ký", f: (u) => fmtD(u.created) }, last: { h: "Lần cuối", f: (u) => ago(u.last, A.N) },
    total: { h: "Tổng lượt", num: true, f: (u) => fmtN(A.tot(u)) }, exp: { h: "Hết hạn", f: (u) => u.expires ? fmtD(u.expires) : "Vĩnh viễn" },
    left: { h: "Còn lại", f: (u) => { const d = Math.ceil((new Date(u.expires) - A.now) / DAY); return `<b style="color:${d <= 7 ? "#dc2626" : "#b45309"}">${d} ngày</b>`; } } };
  const sortBy = (list, f, dir = -1) => [...list].sort((a, b) => { const x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });

  /* ---------- bảng chi tiết ---------- */
  let drawerEmails = [], drawerCsv = null;
  let reopen = null;   // mở lại đúng bảng chi tiết sau khi làm mới số liệu
  function openDrawer({ icon, color, title, sub, sum, body, emails = [], csv = null }) {
    closeDrawer(true);
    drawerEmails = emails; drawerCsv = csv;
    const dim = document.createElement("div"); dim.className = "tkdim"; dim.id = "tkDim";
    const dr = document.createElement("aside"); dr.className = "tkdrawer"; dr.id = "tkDrawer"; dr.setAttribute("role", "dialog"); dr.setAttribute("aria-label", title);
    dr.style.setProperty("--c", color);
    dr.innerHTML = `<div class="tkdh"><span class="ic">${ico(icon, 20)}</span><div><h3>${esc(title)}</h3>${sub ? `<p>${sub}</p>` : ""}</div><button class="x" type="button" id="tkX" aria-label="Đóng">${ico("close", 20)}</button></div>
      <div class="tkdt"><span class="sum">${sum || ""}</span>${emails.length ? `<button class="tkibtn" type="button" id="tkCopyAll">${ico("copy", 15)}Chép ${emails.length} email</button>` : ""}${csv ? `<button class="tkibtn" type="button" id="tkCsv">${ico("dl", 15)}Tải CSV</button>` : ""}</div>
      <div class="tkdb">${body}</div>`;
    document.body.append(dim, dr);
    requestAnimationFrame(() => { dim.classList.add("on"); dr.classList.add("on"); });
    dim.addEventListener("click", () => closeDrawer());
    dr.querySelector("#tkX").addEventListener("click", () => closeDrawer());
    dr.querySelector("#tkCopyAll")?.addEventListener("click", (e) => copy(drawerEmails.join(", "), e.currentTarget));
    dr.querySelector("#tkCsv")?.addEventListener("click", () => downloadCsv(drawerCsv));
    dr.addEventListener("click", (e) => {
      const ab = e.target.closest("[data-act]"); if (ab) return act(ab);
      const mb = e.target.closest("[data-manual]"); if (mb) return showManual(mb.dataset.manual);
      const tr = e.target.closest("tr[data-u]"); if (tr && !e.target.closest("button")) showUser(tr.dataset.u);
    });
    dr.querySelector("#tkX").focus();
  }
  function closeDrawer(instant) {
    const dim = document.getElementById("tkDim"), dr = document.getElementById("tkDrawer"); if (!dr) return;
    if (instant) { dim?.remove(); dr.remove(); return; }
    dim.classList.remove("on"); dr.classList.remove("on"); setTimeout(() => { dim.remove(); dr.remove(); }, 220);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("tkDrawer")) closeDrawer(); });
  function copy(text, btn) {
    navigator.clipboard?.writeText(text).then(() => { const t = btn.innerHTML; btn.textContent = "✓ Đã chép"; setTimeout(() => (btn.innerHTML = t), 1500); });
  }
  function downloadCsv({ name, head, rows }) {
    const cell = (v) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })); a.download = name + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const userCsv = (name, list) => ({ name, head: ["Email", "Tên", "Gói", "Hết hạn", "Đăng ký", "Lần cuối", "Tổng lượt"], rows: list.map((u) => [u.email, u.name, A.isPro(u) ? u.plan : A.expired(u) ? "Hết hạn" : "Dùng thử", fmtD(u.expires), fmtD(u.created), fmtDT(u.last), A.tot(u)]) });
  const orderCsv = (name, list) => ({ name, head: ["Mã đơn", "Thời gian", "Email", "Tên", "Gói", "Số tiền", "Trạng thái"], rows: list.map((o) => [o.code, fmtDT(o.time), o.email, o.name, o.plan, o.amount, o.status]) });

  function showUsers(cfg, list, cols) {
    openDrawer({ ...cfg, sum: `<b>${list.length}</b> người`, body: userRows(list, cols), emails: list.map((u) => u.email), csv: userCsv(cfg.file || "nguoi_dung", list) });
  }
  function showOrders(cfg, list) {
    const sum = list.reduce((a, o) => a + o.amount, 0);
    openDrawer({ ...cfg, sum: `<b>${list.length}</b> đơn · <b>${fmtM(sum)}</b>`, body: orderRows(sortBy(list, (o) => o.time)), emails: [...new Set(list.map((o) => o.email))], csv: orderCsv(cfg.file || "don_hang", list) });
  }
  function showTool(kd) {
    const f = A.free[kd], list = sortBy(data.users.filter((u) => (+u.use[kd] || 0) > 0), (u) => +u.use[kd] || 0);
    const meter = (u) => { const n = +u.use[kd] || 0; return f > 0 && !A.isPro(u) ? `<span class="tkmeter"><span style="width:${Math.min(100, (n / f) * 100)}%"></span></span>${fmtN(n)}/${fmtN(f)}` : fmtN(n); };
    showUsers({ icon: "pulse", color: "#f97316", title: KNAME[kd] || kd, sub: `Người đã dùng công cụ này, nhiều nhất trước${f > 0 ? ` · dùng thử ${fmtN(f)} ${UNIT[kd] || ""}` : ""}`, file: "cong_cu_" + kd }, list,
      [{ h: `Đã dùng (${UNIT[kd] || "lượt"})`, f: meter }, C.plan, C.last]);
  }
  function showDay(i) {
    const d = A.days[i];
    showUsers({ icon: "plus", color: "#2563eb", title: `Đăng ký ngày ${d.label}`, sub: `Tổng người dùng tính đến hết ngày: ${fmtN(d.cum)}`, file: "dang_ky_" + d.key }, sortBy(d.users, (u) => u.created), [C.plan, C.last, C.total]);
  }
  function showUser(email) {
    const u = data.users.find((x) => x.email === email); if (!u) return;
    reopen = () => showUser(email);
    const ords = sortBy(data.orders.filter((o) => o.email === email), (o) => o.time);
    const paid = ords.filter((o) => /^Đã kích hoạt/.test(o.status)).reduce((a, o) => a + o.amount, 0);
    const kinds = Object.keys(data.kinds || KNAME).map((kd) => ({ kd, n: +u.use[kd] || 0, f: A.free[kd] })).filter((x) => x.n > 0 || x.f > 0).sort((a, b) => b.n - a.n);
    const pro = A.isPro(u);
    const usage = kinds.map(({ kd, n, f }) => { const r = f > 0 ? n / f : 0; return `<span>${esc(KNAME[kd] || kd)}</span><span class="track"><span class="${!pro && r >= HOT ? "hi" : ""}" style="width:${f > 0 ? Math.min(100, r * 100) : n ? 100 : 0}%"></span></span><span class="n">${fmtN(n)}${f > 0 && !pro ? " / " + fmtN(f) : ""} ${UNIT[kd] || ""}</span>`; }).join("");
    openDrawer({ icon: "users", color: avColor(u.email), title: u.name || u.email, sub: `${esc(u.email)} · ${planTag(u)}`, sum: `Đăng ký ${fmtD(u.created)} · dùng lần cuối ${ago(u.last, A.N)}`, emails: [u.email],
      body: `<div class="tkstats"><div><small>Gói</small><b>${pro ? esc(u.plan) : A.expired(u) ? "Hết hạn" : "Dùng thử"}</b>${u.expires ? `<small>${pro ? "đến" : "từ"} ${fmtD(u.expires)}</small>` : pro ? "<small>vĩnh viễn</small>" : ""}</div>
        <div><small>Tổng lượt dùng</small><b>${fmtN(A.tot(u))}</b><small>${u.devices} máy · mở app ${fmtN(u.opens || 0)} lần</small></div><div><small>Đã thanh toán</small><b>${fmtM(paid)}</b><small>${ords.length} đơn</small></div></div>
        <div class="tksec">Đổi gói cho khách</div>
        <div class="tkact">
          <button class="tkab pro" type="button" data-act="plan" data-email="${esc(u.email)}" data-months="6">PRO 6 tháng</button>
          <button class="tkab pro" type="button" data-act="plan" data-email="${esc(u.email)}" data-months="12">PRO 1 năm</button>
          <button class="tkab pro" type="button" data-act="plan" data-email="${esc(u.email)}" data-months="0">PRO vĩnh viễn</button>
          ${pro && u.expires ? `<button class="tkab" type="button" data-act="plan" data-email="${esc(u.email)}" data-months="6" data-extend="1">Gia hạn +6 tháng</button><button class="tkab" type="button" data-act="plan" data-email="${esc(u.email)}" data-months="12" data-extend="1">Gia hạn +1 năm</button>` : ""}
          ${A.paidPlan(u) ? `<button class="tkab warn" type="button" data-act="trial" data-email="${esc(u.email)}">Về dùng thử</button>` : ""}
          <button class="tkab ok" type="button" data-manual="${esc(u.email)}" title="Khách chuyển khoản qua Zalo/QR, không tạo đơn trong app">💵 Ghi nhận thanh toán ngoài</button>
          ${u.devices ? `<button class="tkab" type="button" data-act="devices" data-email="${esc(u.email)}" title="Cho khách đổi sang máy khác">Xóa ${u.devices} máy đã đăng nhập</button>` : ""}
        </div>
        <p class="tkfoot" style="margin-top:6px">Khách mua qua đơn chuyển khoản thì nên bấm "✓ Đã nhận tiền" ở đơn hàng bên dưới để tiền được tính vào doanh thu. Khách chuyển khoản ngoài (Zalo, QR…) thì bấm "💵 Ghi nhận thanh toán ngoài" để vừa kích hoạt vừa tính doanh thu. Các nút đổi gói còn lại không tính tiền (dùng khi tặng, đền bù…).</p>
        <div class="tksec">Mức dùng từng công cụ${pro ? "" : " (so với lượt dùng thử)"}</div>${usage ? `<div class="tkusage">${usage}</div>` : `<div class="tkempty">Chưa dùng công cụ tính lượt nào.</div>`}
        <div class="tksec">Đơn hàng</div>${orderRows(ords)}` });
  }

  /* ---------- thao tác quản trị ---------- */
  function toast(msg, err) {
    document.querySelectorAll(".tktoast").forEach((x) => x.remove());
    const t = document.createElement("div"); t.className = "tktoast" + (err ? " err" : ""); t.textContent = msg; t.setAttribute("role", "status");
    document.body.appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3500);
  }
  async function act(btn) {
    const d = btn.dataset, op = d.act;
    const o = d.code ? data.orders.find((x) => x.code === d.code) : null, u = d.email ? data.users.find((x) => x.email === d.email) : null;
    const plan = (m) => (+m === 0 ? "PRO vĩnh viễn" : `PRO ${+m === 6 ? "6 tháng" : "1 năm"}`);
    const q = op === "confirm" ? `Xác nhận ĐÃ NHẬN ${fmtM(o.amount)} của ${o.name || o.email} (đơn ${o.code}, nội dung CK "PDFVN ${o.code}")?\n\nKhách sẽ được kích hoạt ${o.plan} và số tiền được tính vào doanh thu.`
      : op === "cancel" ? `Hủy đơn ${o.code} của ${o.name || o.email}?`
      : op === "plan" ? (d.extend ? `Gia hạn thêm ${+d.months === 6 ? "6 tháng" : "1 năm"} cho ${u.email}?` : `Kích hoạt ${plan(d.months)} cho ${u.email}?${+d.months ? " Hạn tính từ hôm nay." : ""}`)
      : op === "trial" ? `Chuyển ${u.email} về bản dùng thử?` : `Xóa danh sách máy của ${u.email}? Khách sẽ đăng nhập lại trên máy mới.`;
    if (!confirm(q)) return;
    const all = [...document.querySelectorAll("[data-act]")]; all.forEach((b) => (b.disabled = true));
    try {
      const r = await cloud.admin(op, op === "confirm" || op === "cancel" ? { code: d.code } : { email: d.email, months: +d.months || 0, extend: !!d.extend });
      toast(r.msg || "Đã cập nhật.");
      const again = reopen;
      data = await cloud.stats(); A = analyse(); render();
      if (document.getElementById("tkDrawer") && again) again();
    } catch (e) { toast(e.message || String(e), true); all.forEach((b) => (b.disabled = false)); }
  }

  /* khách trả tiền ngoài app: tạo đơn đã kích hoạt để vào doanh thu */
  function showManual(email = "") {
    const plans = data.plans || [{ key: "6t", name: "PRO 6 tháng", price: 59000 }, { key: "1n", name: "PRO 1 năm", price: 99000 }, { key: "vv", name: "PRO vĩnh viễn", price: 399000 }];
    const u = email ? data.users.find((x) => x.email === email) : null;
    // khách đã có đơn chờ thì nên xác nhận đơn đó, tránh ghi trùng doanh thu
    const pend = (m) => data.orders.filter((o) => o.email.toLowerCase() === m && pendingOrder(o));
    const pendNote = (m) => { const ps = pend(m); return ps.length ? `<br><b style="color:#b45309">⚠ Khách đang có đơn chờ ${ps.map((o) => `${esc(o.code)} (${esc(o.plan)}, ${fmtM(o.amount)})`).join(", ")}: nếu đây là tiền của đơn đó thì bấm "✓ Đã nhận tiền" ở đơn thay vì ghi nhận mới.</b>` : ""; };
    reopen = null;
    openDrawer({ icon: "money", color: "#16a34a", title: "Ghi nhận thanh toán ngoài", sub: "Khách chuyển khoản qua Zalo, QR… mà không bấm Nâng cấp trong app",
      body: `<form class="tkform" id="tkMf" autocomplete="off">
        <label>Email Google của khách (email khách dùng để đăng nhập app)<input type="email" id="tkMe" required value="${esc(email)}" placeholder="vd: khach@gmail.com" list="tkMl"></label>
        <datalist id="tkMl">${data.users.slice(0, 500).map((x) => `<option value="${esc(x.email)}">${esc(x.name || "")}</option>`).join("")}</datalist>
        <p class="tkfoot" id="tkMwho">${u ? `Khách: <b>${esc(u.name || u.email)}</b> · đang ${A.isPro(u) ? "dùng " + esc(u.plan) + (u.expires ? " đến " + fmtD(u.expires) + " (sẽ được cộng dồn)" : " vĩnh viễn") : "dùng thử"}${pendNote(u.email)}` : "Khách chưa đăng nhập lần nào cũng được: khi khách đăng nhập bằng đúng email này sẽ có gói ngay."}</p>
        <div class="row2"><label>Gói<select id="tkMp">${plans.map((p) => `<option value="${p.key}" data-price="${p.price}">${esc(p.name)} · ${fmtM(p.price)}</option>`).join("")}</select></label>
          <label>Số tiền đã nhận (đ)<input type="text" inputmode="numeric" id="tkMa" value="${plans[0].price.toLocaleString("vi-VN")}"></label></div>
        <label>Ghi chú (không bắt buộc)<input type="text" id="tkMn" maxlength="80" placeholder="vd: CK Zalo 20/12, giảm giá 10%"></label>
        <div class="tkact"><button class="tkab ok" type="submit" style="padding:9px 16px;font-size:14px">✓ Ghi nhận và kích hoạt</button><span class="tkfoot">Số tiền được tính vào doanh thu tháng này.</span></div>
      </form>` });
    const f = document.getElementById("tkMf"), sel = document.getElementById("tkMp"), amt = document.getElementById("tkMa"), em = document.getElementById("tkMe");
    sel.addEventListener("change", () => { amt.value = (+sel.selectedOptions[0].dataset.price).toLocaleString("vi-VN"); });
    em.addEventListener("change", () => {
      const x = data.users.find((y) => y.email === em.value.trim().toLowerCase());
      document.getElementById("tkMwho").innerHTML = x ? `Khách: <b>${esc(x.name || x.email)}</b> · đang ${A.isPro(x) ? "dùng " + esc(x.plan) : "dùng thử"}${pendNote(x.email)}` : "Chưa có trong danh sách: khách đăng nhập lần đầu bằng email này sẽ có gói ngay.";
    });
    if (!email) em.focus();
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const mail = em.value.trim().toLowerCase(), money = +amt.value.replace(/\D/g, ""), pl = sel.selectedOptions[0].textContent.split(" · ")[0];
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { toast("Email chưa đúng.", true); return; }
      if (!confirm(`Ghi nhận ${fmtM(money)} của ${mail} và kích hoạt ${pl}?`)) return;
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        const r = await cloud.admin("manual", { email: mail, plan: sel.value, amount: money, note: document.getElementById("tkMn").value.trim() });
        toast(r.msg || "Đã ghi nhận."); data = await cloud.stats(); A = analyse(); render();
        if (data.users.find((x) => x.email === mail)) showUser(mail); else closeDrawer();
      } catch (err) { toast(err.message || String(err), true); btn.disabled = false; }
    });
  }
  $("tkManual").addEventListener("click", () => data && showManual());

  /* ---------- trang chính ---------- */
  function render() {
    const { L, k, now } = A, body = $("tkBody");
    $("tkWhen").textContent = `Cập nhật lúc ${now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}, ${now.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" })}`;
    $("tkLive").hidden = false;
    const card = (id, icon, c, lbl, v, sub) => `<button class="tkk" type="button" data-kpi="${id}" style="--c:${c}"><small>${lbl}</small><b>${v}</b><span class="ic">${ico(icon, 20)}</span><i><span>${sub}</span><em>Chi tiết ›</em></i></button>`;
    body.innerHTML = `
<div class="tkkpi">
  ${card("all", "users", "var(--c1)", "Tổng người dùng", fmtN(data.users.length), `${k.conv.toFixed(1)}% đã mua gói`)}
  ${card("new", "plus", "var(--c6)", "Mới hôm nay", fmtN(L.newToday.length), `7 ngày: ${L.new7.length} · 30 ngày: ${L.new30.length}`)}
  ${card("act", "pulse", "var(--c3)", "Hoạt động 24 giờ", fmtN(L.act1.length), `7 ngày qua: ${L.act7.length} người`)}
  ${card("pro", "crown", "var(--c2)", "PRO đang hiệu lực", fmtN(L.pro.length), L.exp.length ? `${L.exp.length} gói đã hết hạn` : "Chưa có gói hết hạn")}
  ${card("soon", "clock", "var(--c4)", "Sắp hết hạn", fmtN(L.soon.length), "PRO hết hạn trong 30 ngày")}
  ${card("rev", "money", "var(--c2)", "Doanh thu tháng " + (now.getMonth() + 1), fmtM(k.revMonth), `Tổng: ${fmtM(k.revAll)}`)}
  ${card("pend", "inbox", "var(--c5)", "Đơn chờ xác nhận", fmtN(L.pending.length), L.waiting.length ? `${L.waiting.length} đơn chưa chuyển khoản` : "khách báo đã chuyển khoản")}
  ${card("hot", "fire", "#ea580c", "Khách tiềm năng", fmtN(A.hot.length), `dùng ≥ ${HOT * 100}% lượt thử`)}
</div>
<div class="tkgrid">
  <section class="tkcard"><h3 class="tkh">Người dùng mới <span>30 ngày qua · bấm cột để xem ai đăng ký</span>
    <span class="tklegend r"><span style="--c:var(--stamp)">Mỗi ngày</span><span style="--c:#2563eb">Tổng cộng dồn</span></span></h3>${signupChart()}</section>
  <section class="tkcard"><h3 class="tkh">Công cụ được dùng <span>số người đã dùng</span></h3>
    ${A.kinds.length ? `<div class="tktool">${A.kinds.map((x) => `<button type="button" data-tktool="${x.k}" title="${x.users} người · tổng ${fmtN(x.total)} lượt"><span>${esc(KNAME[x.k] || x.k)}</span><span class="track"><span style="width:${Math.max(3, (x.users / A.kinds[0].users) * 100)}%"></span></span><span class="n">${x.users} người</span></button>`).join("")}</div>` : `<div class="tkempty">Chưa có lượt dùng nào.</div>`}</section>
</div>
<div class="tkgrid3">
  <section class="tkcard"><h3 class="tkh">Cơ cấu gói <span>bấm để xem danh sách</span></h3>${donut()}</section>
  <section class="tkcard"><h3 class="tkh">Khách tiềm năng <span>đang dùng thử, sắp hết lượt, nên mời nâng cấp</span>${A.hot.length > 6 ? `<button class="tkibtn r" type="button" data-kpi="hot">Xem cả ${A.hot.length}</button>` : ""}</h3>
    ${A.hot.length ? `<div class="tkwrap" style="max-height:330px"><table class="tktbl"><thead><tr><th>Khách</th><th>Công cụ</th><th>Đã dùng</th><th>Lần cuối</th></tr></thead><tbody>
    ${A.hot.slice(0, 6).map((h) => `<tr data-u="${esc(h.u.email)}"><td>${who(h.u)}</td><td>${esc(KNAME[h.k] || h.k)}</td><td><span class="tkmeter"><span style="width:${Math.min(100, h.r * 100)}%"></span></span>${fmtN(h.used)}/${fmtN(h.free)}</td><td>${ago(h.u.last, A.N)}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="tkempty">Chưa có khách nào dùng gần hết lượt thử.</div>`}</section>
</div>
<section class="tkcard"><h3 class="tkh">Đơn hàng gần đây <span>bấm dòng để xem khách</span>${data.orders.length > 8 ? `<button class="tkibtn r" type="button" data-kpi="orders">Xem tất cả ${data.orders.length}</button>` : ""}</h3>
  ${orderRows(sortBy(data.orders, (o) => o.time).slice(0, 8))}
  <p class="tkfoot">Doanh thu chỉ tính đơn "Đã kích hoạt" trong trang tính DonHang; khách kích hoạt tay không qua đơn sẽ không được cộng.</p></section>
<section class="tkcard"><h3 class="tkh">Tất cả người dùng</h3>
  <div class="tkbar"><input class="tkin" type="search" id="tkQ" placeholder="Tìm email hoặc tên…" style="flex:1 1 240px">
  <select class="tkin" id="tkPlan"><option value="">Tất cả gói</option><option value="trial">Dùng thử</option><option value="pro">PRO đang hiệu lực</option><option value="exp">Đã hết hạn</option><option value="hot">Khách tiềm năng</option></select>
  <span class="note" id="tkCount"></span><button class="tkibtn" type="button" id="tkCsvAll">${ico("dl", 15)}Tải CSV</button></div>
  <div class="tkwrap" id="tkUsers"></div>
  <div class="tkbar" id="tkPager"></div>
</section>`;
    $("tkQ").value = q; $("tkPlan").value = fPlan;
    $("tkQ").addEventListener("input", () => { q = $("tkQ").value.trim().toLowerCase(); page = 0; renderUsers(); });
    $("tkPlan").addEventListener("change", () => { fPlan = $("tkPlan").value; page = 0; renderUsers(); });
    $("tkCsvAll").addEventListener("click", () => downloadCsv(userCsv("nguoi_dung", filtered())));
    body.hidden = false; renderUsers();
  }

  function signupChart() {
    const W = 640, H = 260, P = { l: 30, r: 34, t: 16, b: 26 }, iw = W - P.l - P.r, ih = H - P.t - P.b, n = A.days.length, bw = iw / n;
    const maxD = Math.max(3, ...A.days.map((d) => d.n)), step = Math.max(1, Math.ceil(maxD / 4)), top = step * Math.ceil(maxD / step);
    const minC = A.days[0].cum - A.days[0].n, maxC = Math.max(minC + 1, A.days[n - 1].cum);
    const y = (v) => P.t + ih - (v / top) * ih, yc = (v) => P.t + ih - ((v - minC) / (maxC - minC)) * ih;
    let g = "";
    for (let v = 0; v <= top; v += step) g += `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    g += `<text x="${W - P.r + 6}" y="${P.t + 4}" fill="#2563eb" style="fill:#2563eb">${fmtN(maxC)}</text>`;
    const cols = A.days.map((d, i) => { const x = P.l + i * bw, h = (d.n / top) * ih;
      return `<g class="col" data-day="${i}"><title>${d.label}: ${d.n} người mới · tổng ${fmtN(d.cum)}</title><rect class="hit" x="${x}" y="${P.t}" width="${bw}" height="${ih}" rx="4"/>${d.n ? `<rect class="b" x="${x + bw * 0.18}" y="${y(d.n)}" width="${bw * 0.64}" height="${h}" rx="3"/><text x="${x + bw / 2}" y="${y(d.n) - 5}" text-anchor="middle" style="fill:var(--ink);font-weight:600">${d.n}</text>` : ""}${i % 5 === 4 || i === 0 ? `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${d.label}</text>` : ""}</g>`; }).join("");
    const pts = A.days.map((d, i) => `${(P.l + i * bw + bw / 2).toFixed(1)},${yc(d.cum).toFixed(1)}`);
    const last = pts[n - 1].split(",");
    return `<svg class="tkchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ người dùng mới mỗi ngày trong 30 ngày">
      <defs><linearGradient id="tkGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#b91c1c"/></linearGradient></defs>
      ${g}${cols}<polyline class="cum" points="${pts.join(" ")}" pointer-events="none"/><circle class="cumdot" cx="${last[0]}" cy="${last[1]}" r="3.5"/></svg>`;
  }
  function donut() {
    const segs = [
      { id: "trialOnly", lbl: "Dùng thử", n: A.L.trial.length - A.hot.filter((h) => !A.paidPlan(h.u)).length, c: "#94a3b8" },
      { id: "hot", lbl: "Tiềm năng (dùng thử)", n: A.hot.filter((h) => !A.paidPlan(h.u)).length, c: "#f97316" },
      { id: "pro", lbl: "PRO đang hiệu lực", n: A.L.pro.length, c: "#16a34a" },
      { id: "exp", lbl: "PRO đã hết hạn", n: A.L.exp.length, c: "#dc2626" },
    ];
    const total = segs.reduce((a, s) => a + s.n, 0) || 1, R = 60, r = 38, cx = 75, cy = 75;
    let a0 = -Math.PI / 2, paths = "";
    const pt = (a, rad) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
    for (const s of segs) {
      if (!s.n) continue;
      const a1 = a0 + (s.n / total) * Math.PI * 2 - (s.n === total ? 1e-4 : 0), big = a1 - a0 > Math.PI ? 1 : 0;
      paths += `<path data-kpi="${s.id}" fill="${s.c}" d="M${pt(a0, R)} A${R},${R} 0 ${big} 1 ${pt(a1, R)} L${pt(a1, r)} A${r},${r} 0 ${big} 0 ${pt(a0, r)}Z"><title>${s.lbl}: ${s.n}</title></path>`;
      a0 = a1;
    }
    return `<div class="tkdonut"><svg viewBox="0 0 150 150" role="img" aria-label="Cơ cấu gói">${paths}<text x="75" y="73" text-anchor="middle" style="font:700 22px var(--font-display);fill:var(--ink)">${fmtN(data.users.length)}</text><text x="75" y="91" text-anchor="middle" style="font:11px var(--font-body);fill:var(--muted)">người dùng</text></svg>
      <div class="lg">${segs.map((s) => `<button type="button" data-kpi="${s.id}" style="--c:${s.c}"><i></i>${s.lbl}<b>${s.n}</b><span class="note" style="min-width:40px;text-align:right">${((s.n / total) * 100).toFixed(0)}%</span></button>`).join("")}</div></div>`;
  }

  function filtered() {
    const hotSet = new Set(A.hot.map((h) => h.u.email));
    return data.users.filter((u) => (!q || u.email.toLowerCase().includes(q) || (u.name || "").toLowerCase().includes(q)) &&
      (!fPlan || (fPlan === "pro" ? A.isPro(u) : fPlan === "exp" ? A.expired(u) : fPlan === "hot" ? hotSet.has(u.email) : !A.paidPlan(u))));
  }
  function renderUsers() {
    const hotSet = new Set(A.hot.map((h) => h.u.email));
    const val = { email: (u) => u.email, plan: (u) => (A.isPro(u) ? 2 : A.expired(u) ? 1 : 0), created: (u) => u.created || "", last: (u) => u.last || "", total: A.tot, devices: (u) => u.devices };
    const list = sortBy(filtered(), val[sortK], sortDir);
    const PER = 50, pages = Math.max(1, Math.ceil(list.length / PER)); page = Math.min(page, pages - 1);
    const th = (k, t, num) => `<th data-k="${k}"${num ? ' style="text-align:right"' : ""}>${t}${sortK === k ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`;
    $("tkCount").textContent = `${list.length} người`;
    $("tkUsers").innerHTML = list.length ? `<table class="tktbl"><thead><tr>${th("email", "Khách")}${th("plan", "Gói")}${th("created", "Đăng ký")}${th("last", "Lần cuối")}${th("total", "Tổng lượt", 1)}${th("devices", "Máy", 1)}<th>Dùng nhiều nhất</th></tr></thead><tbody>
      ${list.slice(page * PER, page * PER + PER).map((u) => {
        const top = Object.entries(u.use || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([kd, n]) => `${KNAME[kd] || kd} ${fmtN(n)}`).join(", ");
        return `<tr data-u="${esc(u.email)}"><td>${who(u)}</td><td>${planTag(u)}${hotSet.has(u.email) ? ' <span title="Khách tiềm năng">🔥</span>' : ""}${u.expires && A.paidPlan(u) ? `<br><small class="note">${A.isPro(u) ? "đến" : "từ"} ${fmtD(u.expires)}</small>` : ""}</td><td>${fmtD(u.created)}</td><td>${ago(u.last, A.N)}</td><td class="num">${fmtN(A.tot(u))}</td><td class="num">${u.devices}</td><td class="note">${esc(top || "—")}</td></tr>`;
      }).join("")}</tbody></table>` : `<div class="tkempty">Không tìm thấy ai.</div>`;
    $("tkPager").innerHTML = pages > 1 ? `<button class="tkibtn" type="button" data-p="-1"${page ? "" : " disabled"}>‹ Trước</button><span class="note">Trang ${page + 1}/${pages}</span><button class="tkibtn" type="button" data-p="1"${page < pages - 1 ? "" : " disabled"}>Sau ›</button>` : "";
    $("tkUsers").querySelectorAll("th[data-k]").forEach((h) => h.addEventListener("click", () => { const kk = h.dataset.k; if (sortK === kk) sortDir = -sortDir; else { sortK = kk; sortDir = kk === "email" ? 1 : -1; } renderUsers(); }));
    $("tkPager").querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { page += +b.dataset.p; renderUsers(); }));
  }

  /* ---------- bấm vào đâu mở chi tiết đó ---------- */
  function showKpi(id) {
    reopen = () => showKpi(id);
    const L = A.L;
    switch (id) {
      case "all": return showUsers({ icon: "users", color: "#2563eb", title: "Tất cả người dùng", sub: "Sắp theo lần dùng gần nhất", file: "tat_ca" }, sortBy(L.all, (u) => u.last || ""), [C.plan, C.created, C.last, C.total]);
      case "new": return showUsers({ icon: "plus", color: "#0891b2", title: "Người dùng mới", sub: `30 ngày qua · hôm nay ${L.newToday.length} · 7 ngày ${L.new7.length}`, file: "moi_30_ngay" }, sortBy(L.new30, (u) => u.created), [C.created, C.plan, C.total]);
      case "act": return showUsers({ icon: "pulse", color: "#7c3aed", title: "Đang hoạt động", sub: `Có dùng app trong 7 ngày qua · 24 giờ: ${L.act1.length}`, file: "hoat_dong_7_ngay" }, sortBy(L.act7, (u) => u.last), [C.last, C.plan, C.total]);
      case "pro": return showUsers({ icon: "crown", color: "#16a34a", title: "PRO đang hiệu lực", sub: "Sắp theo ngày hết hạn gần nhất", file: "pro" }, sortBy(L.pro, (u) => u.expires || "9999", 1), [C.exp, C.created, C.total]);
      case "soon": return showUsers({ icon: "clock", color: "#d97706", title: "PRO sắp hết hạn", sub: "Trong 30 ngày tới · nên nhắc gia hạn", file: "sap_het_han" }, sortBy(L.soon, (u) => u.expires, 1), [C.exp, C.left, C.last]);
      case "exp": return showUsers({ icon: "clock", color: "#dc2626", title: "PRO đã hết hạn", sub: "Khách cũ có thể mời gia hạn", file: "het_han" }, sortBy(L.exp, (u) => u.expires), [C.exp, C.last, C.total]);
      case "trialOnly": { const hs = new Set(A.hot.map((h) => h.u.email)); return showUsers({ icon: "users", color: "#64748b", title: "Đang dùng thử", sub: "Chưa mua gói, chưa gần hết lượt", file: "dung_thu" }, sortBy(L.trial.filter((u) => !hs.has(u.email)), (u) => u.last || ""), [C.last, C.created, C.total]); }
      case "rev": { const byPlan = {}; L.done.forEach((o) => { (byPlan[o.plan] ||= { n: 0, m: 0 }); byPlan[o.plan].n++; byPlan[o.plan].m += o.amount; });
        const top = `<div class="tkstats"><div><small>Tháng này</small><b>${fmtM(A.k.revMonth)}</b><small>${L.doneMonth.length} đơn</small></div><div><small>Tổng cộng</small><b>${fmtM(A.k.revAll)}</b><small>${L.done.length} đơn</small></div><div><small>Trung bình / đơn</small><b>${fmtM(L.done.length ? A.k.revAll / L.done.length : 0)}</b></div></div>
          ${Object.keys(byPlan).length ? `<div class="tksec">Theo gói</div><div class="tkusage">${Object.entries(byPlan).sort((a, b) => b[1].m - a[1].m).map(([p, v]) => `<span>${esc(p)}</span><span class="track"><span style="width:${(v.m / A.k.revAll) * 100}%;background:#16a34a"></span></span><span class="n">${v.n} đơn · ${fmtM(v.m)}</span>`).join("")}</div>` : ""}<div class="tksec">Đơn đã kích hoạt</div>`;
        return openDrawer({ icon: "money", color: "#16a34a", title: "Doanh thu", sub: "Từ các đơn đã kích hoạt", sum: `<b>${L.done.length}</b> đơn`, body: top + orderRows(sortBy(L.done, (o) => o.confirmed || o.time)), emails: [...new Set(L.done.map((o) => o.email))], csv: orderCsv("doanh_thu", L.done) }); }
      case "pend": return showOrders({ icon: "inbox", color: "#dc2626", title: "Đơn chờ xác nhận", sub: "Mở app ngân hàng, thấy tiền về đúng số tiền và nội dung \"PDFVN mã đơn\" thì bấm ✓ Đã nhận tiền", file: "don_cho" }, [...L.pending, ...L.waiting]);
      case "orders": return showOrders({ icon: "inbox", color: "#2563eb", title: "Tất cả đơn hàng", file: "don_hang" }, data.orders);
      case "hot": {
        const list = A.hot; return openDrawer({ icon: "fire", color: "#ea580c", title: "Khách tiềm năng", sub: `Đang dùng thử và đã dùng ≥ ${HOT * 100}% lượt thử của một công cụ`, sum: `<b>${list.length}</b> người`, emails: list.map((h) => h.u.email), csv: userCsv("khach_tiem_nang", list.map((h) => h.u)),
          body: list.length ? `<div class="tkwrap"><table class="tktbl"><thead><tr><th>Khách</th><th>Công cụ</th><th>Đã dùng</th><th>Lần cuối</th></tr></thead><tbody>${list.map((h) => `<tr data-u="${esc(h.u.email)}"><td>${who(h.u)}</td><td>${esc(KNAME[h.k] || h.k)}</td><td><span class="tkmeter"><span style="width:${Math.min(100, h.r * 100)}%"></span></span>${fmtN(h.used)}/${fmtN(h.free)}</td><td>${ago(h.u.last, A.N)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="tkempty">Chưa có ai.</div>` });
      }
    }
  }
  root.addEventListener("click", (e) => {
    if (!A) return;
    const t = e.target;
    const kp = t.closest("[data-kpi]"); if (kp) return showKpi(kp.dataset.kpi);
    const tool = t.closest("[data-tktool]"); if (tool) return showTool(tool.dataset.tktool);
    const day = t.closest("[data-day]"); if (day) return showDay(+day.dataset.day);
    const ab = t.closest("[data-act]"); if (ab) return act(ab);
    const tr = t.closest("tr[data-u]"); if (tr) return showUser(tr.dataset.u);
  });
  return { load, shown() { if (!data && cloud.loggedIn()) load(); } };
}
