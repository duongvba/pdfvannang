/* =====================================================================
   Thống kê (chỉ quản trị): người dùng, doanh thu, công cụ dùng nhiều, khách tiềm năng.
   Dữ liệu lấy từ máy chủ bản quyền (action "stats"), máy chủ tự kiểm tra email quản trị.
   ===================================================================== */
const KNAME = { hd: "Tách hóa đơn", xml: "Đọc XML", nhan: "Tách theo nhãn", dong: "Đóng dấu", tron: "Trộn thư", word: "PDF sang Word", excel: "PDF sang Excel", matkhau: "Mật khẩu", nen: "Nén", che: "Che thông tin", sosanh: "So sánh", ghep: "Ghép trang", chup: "Chụp giấy tờ", tachtrang: "Tách trang", anh: "PDF sang ảnh" };
const UNIT = { hd: "hóa đơn", xml: "hóa đơn", nhan: "file", dong: "file", tron: "file", word: "trang", excel: "trang", matkhau: "file", nen: "file lớn", che: "lần", sosanh: "lần" };
const HOT = 0.7;   // khách tiềm năng: đã dùng từ 70% lượt dùng thử của một công cụ
const DAY = 864e5;

const CSS = `
.tkbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tkkpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
@media (max-width:700px){.tkkpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
.tkk{background:var(--sheet);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.tkk small{display:block;color:var(--muted);font-size:12.5px}
.tkk b{display:block;font-size:24px;margin-top:2px;font-variant-numeric:tabular-nums}
.tkk i{font-style:normal;font-size:12px;color:var(--muted)}
.tkk.ok b{color:var(--ok)}.tkk.warn b{color:#d97706}.tkk.red b{color:var(--stamp)}
.tkgrid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px}
@media (max-width:900px){.tkgrid{grid-template-columns:1fr}}
.tkh{margin:0 0 10px;font-size:16px}
.tkchart{width:100%;height:190px;display:block}
.tkchart text{font:11px var(--font-body);fill:var(--muted)}
.tkhb{display:grid;grid-template-columns:120px 1fr 64px;gap:6px 10px;align-items:center;font-size:13px}
.tkhb .bar{height:12px;border-radius:6px;background:var(--stamp);opacity:.85}
.tkhb .n{text-align:right;font-variant-numeric:tabular-nums;color:var(--muted)}
.tktbl{width:100%;border-collapse:collapse;font-size:13px}
.tktbl th,.tktbl td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.tktbl th{color:var(--muted);font-weight:600;cursor:pointer;user-select:none;white-space:nowrap;position:sticky;top:0;background:var(--sheet)}
.tktbl td.num{text-align:right;font-variant-numeric:tabular-nums}
.tkwrap{max-height:520px;overflow:auto;border:1px solid var(--line);border-radius:10px}
.tkplan{font:700 11px var(--font-body);padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--muted) 15%,transparent)}
.tkplan.pro{background:color-mix(in srgb,var(--ok) 18%,transparent);color:var(--ok)}
.tkplan.exp{background:color-mix(in srgb,var(--stamp) 15%,transparent);color:var(--stamp)}
.tkmeter{display:inline-block;width:70px;height:7px;border-radius:4px;background:var(--line);vertical-align:middle;margin-right:6px;overflow:hidden}
.tkmeter span{display:block;height:100%;background:#d97706}
.tkcopy{border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:6px;font-size:11.5px;padding:1px 6px;cursor:pointer}
`;
const fmtN = (n) => Math.round(n).toLocaleString("vi-VN");
const fmtD = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("vi-VN"); };
const ago = (iso, now) => {
  if (!iso) return "—"; const t = new Date(iso); if (isNaN(t)) return "—";
  const m = (now - t) / 6e4; if (m < 60) return Math.max(1, Math.round(m)) + " phút trước"; if (m < 1440) return Math.round(m / 60) + " giờ trước";
  const d = Math.round(m / 1440); return d === 1 ? "hôm qua" : d + " ngày trước";
};
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function initThongKe(D, cloud) {
  const { $, esc } = D;
  if (!document.getElementById("tkCss")) { const s = document.createElement("style"); s.id = "tkCss"; s.textContent = CSS; document.head.appendChild(s); }
  const root = $("viewThongKe");
  root.innerHTML = `
<section class="panel">
  <div class="tkbar"><button class="btn primary" type="button" id="tkLoad">Tải số liệu</button><span class="note" id="tkWhen"></span></div>
  <div class="status" id="tkStatus" role="status">Bấm "Tải số liệu" để xem thống kê từ trang tính bản quyền.</div>
</section>
<div id="tkBody" hidden style="display:grid;gap:16px"></div>`;
  let data = null, sortK = "last", sortDir = -1, q = "", fPlan = "", page = 0;
  const status = (t, err) => { $("tkStatus").textContent = t; $("tkStatus").className = "status" + (err ? " err" : ""); };

  async function load() {
    if (!cloud.CLOUD) { status("App chưa kết nối máy chủ bản quyền.", true); return; }
    if (!cloud.loggedIn()) { status("Hãy đăng nhập bằng tài khoản quản trị trước.", true); return; }
    $("tkLoad").disabled = true; status("Đang tải số liệu…");
    try { data = await cloud.stats(); render(); status(""); $("tkStatus").hidden = true; }
    catch (e) { status(e.message || String(e), true); }
    $("tkLoad").disabled = false;
  }
  $("tkLoad").addEventListener("click", load);

  function analyse() {
    const now = new Date(data.now), N = +now, users = data.users, free = data.free || {};
    const isPro = (u) => (u.plan === "PRO" || u.plan === "PLUS") && (!u.expires || new Date(u.expires) >= now);
    const expired = (u) => (u.plan === "PRO" || u.plan === "PLUS") && u.expires && new Date(u.expires) < now;
    const since = (iso, days) => iso && N - new Date(iso) <= days * DAY;
    const today = dayKey(now);
    const k = {
      total: users.length,
      newToday: users.filter((u) => u.created && dayKey(new Date(u.created)) === today).length,
      new7: users.filter((u) => since(u.created, 7)).length,
      new30: users.filter((u) => since(u.created, 30)).length,
      act1: users.filter((u) => since(u.last, 1)).length,
      act7: users.filter((u) => since(u.last, 7)).length,
      pro: users.filter(isPro).length,
      soon: users.filter((u) => isPro(u) && u.expires && new Date(u.expires) - now <= 30 * DAY).length,
      exp: users.filter(expired).length,
    };
    const done = data.orders.filter((o) => /^Đã kích hoạt/.test(o.status));
    const ym = now.getFullYear() * 12 + now.getMonth();
    k.revMonth = done.filter((o) => { const d = new Date(o.confirmed || o.time); return d.getFullYear() * 12 + d.getMonth() === ym; }).reduce((a, o) => a + o.amount, 0);
    k.revAll = done.reduce((a, o) => a + o.amount, 0);
    k.pending = data.orders.filter((o) => /^Khách báo/.test(o.status)).length;
    k.conv = k.total ? (users.filter((u) => u.plan === "PRO" || u.plan === "PLUS").length / k.total) * 100 : 0;
    // đăng ký mới & hoạt động theo ngày (30 ngày)
    const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(N - i * DAY); days.push({ key: dayKey(d), label: `${d.getDate()}/${d.getMonth() + 1}`, n: 0 }); }
    const di = Object.fromEntries(days.map((d, i) => [d.key, i]));
    users.forEach((u) => { if (u.created) { const i = di[dayKey(new Date(u.created))]; if (i !== undefined) days[i].n++; } });
    // công cụ
    const kinds = Object.keys(data.kinds || KNAME).map((kd) => ({ k: kd, total: users.reduce((a, u) => a + (u.use[kd] || 0), 0), users: users.filter((u) => (u.use[kd] || 0) > 0).length })).filter((x) => x.users > 0).sort((a, b) => b.users - a.users || b.total - a.total);
    // khách tiềm năng
    const hot = users.filter((u) => !isPro(u)).map((u) => {
      let best = null;
      for (const kd of Object.keys(u.use)) { const f = free[kd]; if (!(f > 0)) continue; const r = (u.use[kd] || 0) / f; if (r >= HOT && (!best || r > best.r)) best = { k: kd, r, used: u.use[kd], free: f }; }
      return best ? { u, ...best } : null;
    }).filter(Boolean).sort((a, b) => b.r - a.r || new Date(b.u.last) - new Date(a.u.last));
    return { now, N, k, days, kinds, hot, isPro, expired };
  }

  function render() {
    const A = analyse(), k = A.k, body = $("tkBody");
    $("tkWhen").textContent = `Cập nhật lúc ${A.now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} ${A.now.toLocaleDateString("vi-VN")}`;
    const card = (lbl, v, sub, cls = "") => `<div class="tkk ${cls}"><small>${lbl}</small><b>${v}</b>${sub ? `<i>${sub}</i>` : ""}</div>`;
    const maxD = Math.max(1, ...A.days.map((d) => d.n)), W = 600, H = 170, bw = W / A.days.length;
    const bars = A.days.map((d, i) => { const h = (d.n / maxD) * (H - 30); return `<rect x="${i * bw + 2}" y="${H - 18 - h}" width="${bw - 4}" height="${Math.max(h, d.n ? 2 : 0)}" rx="2" fill="var(--stamp)"><title>${d.label}: ${d.n} người</title></rect>${d.n ? `<text x="${i * bw + bw / 2}" y="${H - 22 - h}" text-anchor="middle">${d.n}</text>` : ""}${i % 5 === 4 || i === 0 ? `<text x="${i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${d.label}</text>` : ""}`; }).join("");
    const maxU = Math.max(1, ...A.kinds.map((x) => x.users));
    body.innerHTML = `
<section class="panel"><div class="tkkpi">
  ${card("Tổng người dùng", fmtN(k.total), `${k.conv.toFixed(1)}% đã mua gói`)}
  ${card("Mới hôm nay", fmtN(k.newToday), `7 ngày: ${k.new7} · 30 ngày: ${k.new30}`, "ok")}
  ${card("Hoạt động", fmtN(k.act1), `24 giờ qua · 7 ngày: ${k.act7}`)}
  ${card("PRO đang hiệu lực", fmtN(k.pro), k.exp ? `${k.exp} gói đã hết hạn` : "", "ok")}
  ${card("Sắp hết hạn", fmtN(k.soon), "PRO hết hạn trong 30 ngày", k.soon ? "warn" : "")}
  ${card("Doanh thu tháng này", fmtN(k.revMonth) + "đ", `Tổng: ${fmtN(k.revAll)}đ`, "ok")}
  ${card("Đơn chờ xác nhận", fmtN(k.pending), "khách báo đã chuyển khoản", k.pending ? "red" : "")}
  ${card("Khách tiềm năng", fmtN(A.hot.length), `đã dùng ≥ ${HOT * 100}% lượt thử`, A.hot.length ? "warn" : "")}
</div>
<p class="note" style="margin:8px 0 0">Doanh thu tính từ các đơn "Đã kích hoạt" trong trang tính DonHang (khách kích hoạt tay không qua đơn sẽ không được tính).</p></section>
<div class="tkgrid">
  <section class="panel"><h3 class="tkh">Đăng ký mới 30 ngày qua</h3><svg class="tkchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Biểu đồ số người đăng ký mới mỗi ngày">${bars}</svg></section>
  <section class="panel"><h3 class="tkh">Công cụ được dùng</h3>${A.kinds.length ? "" : '<p class="note">Chưa có lượt dùng nào.</p>'}<div class="tkhb">${A.kinds.map((x) => `<span>${esc(KNAME[x.k] || x.k)}</span><span class="bar" style="width:${Math.max(2, (x.users / maxU) * 100)}%" title="${x.users} người dùng · tổng ${fmtN(x.total)} lượt"></span><span class="n">${x.users} người</span>`).join("")}</div>
  <p class="note" style="margin:8px 0 0">Số người đã dùng ít nhất 1 lần. Rê chuột lên thanh để xem tổng lượt.</p></section>
</div>
<section class="panel"><h3 class="tkh">Khách tiềm năng (${A.hot.length}) – nên chủ động mời nâng cấp</h3>
  ${A.hot.length ? `<div class="tkwrap" style="max-height:320px"><table class="tktbl"><thead><tr><th>Khách</th><th>Công cụ</th><th>Đã dùng</th><th>Lần cuối</th></tr></thead><tbody>
  ${A.hot.slice(0, 100).map((h) => `<tr><td><b>${esc(h.u.name || "")}</b><br><span class="note">${esc(h.u.email)}</span> <button class="tkcopy" type="button" data-copy="${esc(h.u.email)}">Chép</button></td><td>${esc(KNAME[h.k] || h.k)}</td><td><span class="tkmeter"><span style="width:${Math.min(100, h.r * 100)}%"></span></span>${fmtN(h.used)}/${fmtN(h.free)} ${UNIT[h.k] || ""}</td><td>${ago(h.u.last, A.N)}</td></tr>`).join("")}
  </tbody></table></div>` : `<p class="note">Chưa có khách nào dùng gần hết lượt thử.</p>`}
</section>
<section class="panel"><h3 class="tkh">Đơn hàng gần đây</h3>
  ${data.orders.length ? `<div class="tkwrap" style="max-height:300px"><table class="tktbl"><thead><tr><th>Mã đơn</th><th>Thời gian</th><th>Khách</th><th>Gói</th><th>Số tiền</th><th>Trạng thái</th></tr></thead><tbody>
  ${[...data.orders].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 30).map((o) => `<tr><td>${esc(o.code)}</td><td>${fmtD(o.time)}</td><td>${esc(o.name || "")}<br><span class="note">${esc(o.email)}</span></td><td>${esc(o.plan)}</td><td class="num">${fmtN(o.amount)}đ</td><td>${/^Khách báo/.test(o.status) ? `<b style="color:var(--stamp)">${esc(o.status)}</b>` : esc(o.status)}</td></tr>`).join("")}
  </tbody></table></div>` : `<p class="note">Chưa có đơn hàng.</p>`}
</section>
<section class="panel"><h3 class="tkh">Người dùng</h3>
  <div class="tkbar" style="margin-bottom:8px"><input type="search" id="tkQ" placeholder="Tìm email hoặc tên" style="flex:1 1 220px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)">
  <select id="tkPlan" style="padding:7px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)"><option value="">Tất cả gói</option><option value="trial">Dùng thử</option><option value="pro">PRO đang hiệu lực</option><option value="exp">Đã hết hạn</option><option value="hot">Khách tiềm năng</option></select>
  <span class="note" id="tkCount"></span></div>
  <div class="tkwrap" id="tkUsers"></div>
  <div class="tkbar" style="margin-top:8px" id="tkPager"></div>
</section>`;
    $("tkQ").value = q; $("tkPlan").value = fPlan;
    $("tkQ").addEventListener("input", () => { q = $("tkQ").value.trim().toLowerCase(); page = 0; renderUsers(A); });
    $("tkPlan").addEventListener("change", () => { fPlan = $("tkPlan").value; page = 0; renderUsers(A); });
    body.hidden = false; renderUsers(A);
  }
  function renderUsers(A) {
    const hotSet = new Set(A.hot.map((h) => h.u.email));
    const tot = (u) => Object.values(u.use).reduce((a, b) => a + b, 0);
    let list = data.users.filter((u) => (!q || u.email.toLowerCase().includes(q) || (u.name || "").toLowerCase().includes(q)) &&
      (!fPlan || (fPlan === "pro" ? A.isPro(u) : fPlan === "exp" ? A.expired(u) : fPlan === "hot" ? hotSet.has(u.email) : !A.isPro(u) && !A.expired(u))));
    const val = { email: (u) => u.email, name: (u) => u.name, plan: (u) => u.plan, created: (u) => u.created || "", last: (u) => u.last || "", total: tot, devices: (u) => u.devices };
    list.sort((a, b) => { const x = val[sortK](a), y = val[sortK](b); return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
    const PER = 50, pages = Math.max(1, Math.ceil(list.length / PER)); page = Math.min(page, pages - 1);
    const th = (k, t) => `<th data-k="${k}">${t}${sortK === k ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`;
    $("tkCount").textContent = `${list.length} người`;
    $("tkUsers").innerHTML = `<table class="tktbl"><thead><tr>${th("email", "Email")}${th("name", "Tên")}${th("plan", "Gói")}${th("created", "Đăng ký")}${th("last", "Lần cuối")}${th("total", "Tổng lượt")}${th("devices", "Máy")}<th>Dùng nhiều nhất</th></tr></thead><tbody>
      ${list.slice(page * PER, page * PER + PER).map((u) => {
        const top = Object.entries(u.use).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([kd, n]) => `${KNAME[kd] || kd} ${fmtN(n)}`).join(", ");
        const plan = A.isPro(u) ? `<span class="tkplan pro">${esc(u.plan)}</span>${u.expires ? `<br><span class="note">đến ${fmtD(u.expires)}</span>` : '<br><span class="note">vĩnh viễn</span>'}` : A.expired(u) ? `<span class="tkplan exp">Hết hạn</span><br><span class="note">${fmtD(u.expires)}</span>` : `<span class="tkplan">Dùng thử</span>${hotSet.has(u.email) ? ' <span title="Khách tiềm năng">🔥</span>' : ""}`;
        return `<tr><td>${esc(u.email)}</td><td>${esc(u.name || "")}</td><td>${plan}</td><td>${fmtD(u.created)}</td><td>${ago(u.last, A.N)}</td><td class="num">${fmtN(tot(u))}</td><td class="num">${u.devices}</td><td class="note">${esc(top || "—")}</td></tr>`;
      }).join("")}</tbody></table>`;
    $("tkPager").innerHTML = pages > 1 ? `<button class="btn sm" type="button" data-p="-1"${page ? "" : " disabled"}>‹ Trước</button><span class="note">Trang ${page + 1}/${pages}</span><button class="btn sm" type="button" data-p="1"${page < pages - 1 ? "" : " disabled"}>Sau ›</button>` : "";
    $("tkUsers").querySelectorAll("th[data-k]").forEach((h) => h.addEventListener("click", () => { const kk = h.dataset.k; if (sortK === kk) sortDir = -sortDir; else { sortK = kk; sortDir = kk === "email" || kk === "name" ? 1 : -1; } renderUsers(A); }));
    $("tkPager").querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { page += +b.dataset.p; renderUsers(A); }));
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy]"); if (!b) return;
    navigator.clipboard?.writeText(b.dataset.copy).then(() => { b.textContent = "Đã chép"; setTimeout(() => (b.textContent = "Chép"), 1500); });
  });
  return { load, shown() { if (!data && cloud.loggedIn()) load(); } };
}
