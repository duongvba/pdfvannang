/* =====================================================================
   XML sang PDF hàng loạt: hóa đơn điện tử, thông báo thuế (tiếp nhận / chấp nhận), tờ khai.
   Đặt tên file giống Tách hóa đơn: bấm chọn thông tin theo thứ tự, chọn dấu ngăn cách,
   tùy chỉnh định dạng; hoặc gõ mẫu tên tay.
   ===================================================================== */
import { parseInvoiceXml } from "./tool_xml.mjs";
import { invoiceHtml } from "./xml_view.mjs";
import { parseTaxXml, taxHtml, parseKy } from "./xml_tax.mjs";
import { htmlToPdf } from "./html2pdf.mjs";

const KIND = "xml";   // dùng chung lượt với Đọc hóa đơn XML
const LS_FMT = "tachpdf_xmlpdf_fmt2", LS_TAT = "tachpdf_xmlpdf_tat";
const OPTS = {
  hd: [["ngay", "Ngày lập"], ["so", "Số hóa đơn"], ["kyhieu", "Ký hiệu"], ["tenban", "Tên người bán"], ["mstban", "MST người bán"], ["tenmua", "Tên người mua"], ["mstmua", "MST người mua"]],
  tx: [["loai", "Loại (TBTN/TBCN/TK)"], ["tokhai", "Tờ khai (GTGT…)"], ["ky", "Kỳ tính thuế"], ["tentat", "Tên viết tắt"], ["ten", "Tên công ty"], ["mst", "Mã số thuế"], ["magd", "Mã giao dịch"], ["ngay", "Ngày"]],
};
const DEFG = { hd: { pick: ["ngay", "tenban", "so"], sep: "_", pre: "", suf: "", tpl: "" }, tx: { pick: ["loai", "tokhai", "ky", "tentat"], sep: "_", pre: "", suf: "", tpl: "" } };
const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
/* bỏ chữ chỉ loại hình công ty (so khớp không dấu, theo từ) */
const P_MILD = ["tong cong ty", "cong ty", "cty", "tnhh", "co phan", "cp", "mot thanh vien", "mtv", "chi nhanh", "doanh nghiep tu nhan", "dntn", "ho kinh doanh", "hkd"];
const P_ALL = P_MILD.concat(["thuong mai dich vu", "thuong mai", "tm", "dich vu", "dv", "tmdv", "san xuat", "sx", "xay dung", "xd", "dau tu", "ky thuat", "cong nghe", "xuat nhap khau", "xnk", "tap doan", "phat trien", "va", "&"]);
function stripWords(name, phrases) {
  const w = String(name || "").trim().split(/\s+/), f = w.map((x) => fold(x).replace(/[.,;]+$/, "")), ps = phrases.map((p) => p.split(" ")).sort((a, b) => b.length - a.length), out = [];
  for (let i = 0; i < w.length;) {
    const hit = ps.find((p) => p.every((t, j) => f[i + j] === t));
    if (hit) { i += hit.length; continue; }
    out.push(w[i]); i++;
  }
  return out.join(" ").replace(/^[\s,.-]+|[\s,.-]+$/g, "");
}
const noAcc = (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const CSS = `
.xp-cfg { display: grid; gap: 12px; }
.xp-tat { display: grid; grid-template-columns: minmax(0, auto) minmax(160px, 260px); gap: 6px 10px; align-items: center; font-size: 13px; }
.xp-g { border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; background: var(--paper); display: grid; gap: 8px; }
.xp-g > b { font-size: 13.5px; } .xp-g small { color: var(--muted); font-weight: 400; }
.xp-tpl { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.xp-tpl input[type=text] { flex: 1 1 280px; font: 14px ui-monospace, Menlo, Consolas, monospace; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--sheet); color: var(--ink); }
.xp-tpl select { padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--sheet); color: var(--ink); font: 13px var(--font-body); }
.xp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.xp-chips button { font: 12.5px var(--font-body); padding: 3px 9px; border-radius: 999px; border: 1px solid var(--line); background: var(--sheet); color: var(--ink); cursor: pointer; }
.xp-chips button:hover { border-color: var(--stamp); color: var(--stamp); }
.xp-ex { font: 13px ui-monospace, Menlo, Consolas, monospace; color: var(--ink); } .xp-ex span { color: var(--muted); font-family: var(--font-body); }
.xp-tat { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; align-items: center; font-size: 13px; }
.xp-tat input { padding: 5px 8px; border: 1px solid var(--line); border-radius: 7px; background: var(--sheet); color: var(--ink); font: 13px var(--font-body); max-width: 260px; }
#xpWrap { max-height: 60vh; overflow: auto; } #xpWrap thead th { position: sticky; top: 0; background: var(--sheet); z-index: 1; box-shadow: inset 0 -1px var(--line); }
#xpWrap td.fn { font: 12.5px ui-monospace, Menlo, Consolas, monospace; overflow-wrap: anywhere; min-width: 240px; }
.xp-tag { display: inline-block; font: 700 11px var(--font-body); padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
.xp-tag.hd { background: color-mix(in srgb, #2563eb 14%, transparent); color: #2563eb; }
.xp-tag.tb { background: color-mix(in srgb, #16a34a 14%, transparent); color: #16a34a; }
.xp-tag.tk { background: color-mix(in srgb, #b45309 14%, transparent); color: #b45309; }
.xp-view { font: 600 11.5px var(--font-body); padding: 2px 8px; border-radius: 6px; border: 1px solid color-mix(in srgb, var(--stamp) 45%, var(--line)); background: var(--sheet); color: var(--stamp); cursor: pointer; }
`;
const HTML = `
<section class="panel" aria-label="Chuyển XML sang PDF">
  <div class="drop" id="xpDrop" tabindex="0" role="button" aria-describedby="xpHint">
    <strong>Kéo thả file XML, file ZIP hoặc cả thư mục vào đây, hoặc bấm để chọn</strong>
    <small id="xpHint">Hóa đơn điện tử, thông báo tiếp nhận / chấp nhận hồ sơ thuế, tờ khai thuế. Mỗi file XML thành 1 file PDF, đặt tên theo ý bạn. Không cần iTaxViewer.</small>
    <span class="file" id="xpFileName"></span>
    <input type="file" id="xpInput" accept=".xml,.zip,text/xml,application/xml,application/zip" multiple hidden>
    <input type="file" id="xpDir" webkitdirectory directory multiple hidden>
  </div>
  <div class="actions" style="margin-top:0"><button class="btn sm" id="xpPickDir" type="button">📁 Chọn cả thư mục</button></div>
  <div class="xp-cfg" id="xpCfg" hidden></div>
  <div class="actions">
    <button class="btn primary" id="xpRun" type="button" disabled>Chuyển sang PDF</button>
    <button class="btn" id="xpSave" type="button" disabled>Tải kết quả</button>
  </div>
  <div class="progress" aria-hidden="true"><div id="xpBar"></div></div>
  <div class="status" id="xpStatus" role="status">Chưa chọn file.</div>
</section>
<section aria-label="Danh sách file" id="xpList" hidden>
  <div class="tablewrap" id="xpWrap"><table><thead><tr><th>#</th><th>Loại</th><th>Nội dung</th><th>Tên file PDF</th><th></th></tr></thead><tbody id="xpBody"></tbody></table></div>
</section>`;

const clean = (s) => String(s || "").replace(/[\\/:*?"<>|\r\n\t]+/g, "-").replace(/\s+/g, " ").replace(/^[\s.-]+|[\s.-]+$/g, "").trim();

export function initXmlPdf(D) {
  const { $, esc } = D;
  if (!document.getElementById("xpCss")) { const s = document.createElement("style"); s.id = "xpCss"; s.textContent = CSS; document.head.appendChild(s); }
  $("viewXmlPdf").innerHTML = HTML;
  const st = { files: [], items: [], bad: [], busy: false, out: null, outName: "" };
  const status = (t, err) => { $("xpStatus").textContent = t; $("xpStatus").className = "status" + (err ? " err" : ""); };
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const saved = lsGet(LS_FMT, {});
  const fmt = { date: "y.m.d", ky: "Q.y", short: false, noacc: false, ...saved, hd: { ...DEFG.hd, ...(saved.hd || {}) }, tx: { ...DEFG.tx, ...(saved.tx || {}) } };
  let tat = lsGet(LS_TAT, {});
  const saveFmt = () => lsSet(LS_FMT, fmt);

  /* ---------- tên file ---------- */
  const fdate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "") || /^(\d{2})\/(\d{2})\/(\d{4})/.exec(iso || ""); if (!m) return "";
    const [y, mo, d] = m[0].includes("/") ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
    return { "y.m.d": `${y}.${mo}.${d}`, "d-m-y": `${d}-${mo}-${y}`, "d.m.y": `${d}.${mo}.${y}`, ymd: `${y}${mo}${d}`, "y-m-d": `${y}-${mo}-${d}`, dmy: `${d}${mo}${y}` }[fmt.date];
  };
  const fky = (k) => {
    if (!k) return "";
    const sep = { "Q.y": ".", "Q_y": "_", "Q-y": "-", Qy: "" }[fmt.ky];
    if (k.q) return `Q${k.q}${sep}${k.y}`;
    if (k.m) return `${k.bare ? "" : "T"}${String(k.m).padStart(2, "0")}${sep}${k.y}`;
    return k.y;
  };
  const autoTat = (name) => stripWords(name, P_ALL) || String(name || "").trim();
  const tatOf = (mst, name) => (tat[mst] != null && tat[mst] !== "" ? tat[mst] : autoTat(name));
  const co = (name) => { let v = fmt.short ? stripWords(name, P_MILD) || name : name; if (fmt.noacc) v = noAcc(v); return v; };
  const tplOf = (g) => { const G = fmt[g]; return G.tpl || G.pick.map((k) => `{${k}}`).join(G.sep); };
  function fill(g, v) {
    const G = fmt[g];
    let t = tplOf(g).replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? String(v[k]) : ""));
    t = clean([G.pre, t, G.suf].filter((x) => x && x.trim()).join(G.sep));
    return t.replace(/([_\-. ])\1+/g, "$1").replace(/^[_\-. ]+|[_\-. ]+$/g, "");
  }
  const valsOf = (it) => {
    const r = it.r;
    return it.type === "hd" ? { ngay: fdate(r.ngay), so: r.so, kyhieu: (r.mau || "") + r.kh, tenban: co(r.banTen), mstban: r.banMst, tenmua: co(r.muaTen), mstmua: r.muaMst }
      : { loai: r.code, tokhai: r.form, ky: fky(it.ky), tentat: fmt.noacc ? noAcc(tatOf(r.mst, r.ten)) : tatOf(r.mst, r.ten), ten: co(r.ten), mst: r.mst, magd: r.maGD, ngay: fdate(r.kind === "tb" ? r.ngayTB : r.ngayKy || r.ngayLap) };
  };
  const nameOf = (it) => fill(it.type === "hd" ? "hd" : "tx", valsOf(it)) || it.base;
  /* kỳ của thông báo "3/2026" không rõ tháng hay quý: tra theo mã giao dịch / tờ khai cùng bộ */
  function resolveKy() {
    const byGD = new Map(), tks = [];
    for (const it of st.items) {
      if (it.type === "hd") continue;
      const k = parseKy(it.r.ky); it.ky = k;
      if (it.r.maGD && k && !k.bare) byGD.set(it.r.maGD, k);
      if (it.type === "tk" && k) tks.push(it);
    }
    for (const it of st.items) {
      if (!it.ky || !it.ky.bare) continue;
      const g = byGD.get(it.r.maGD);
      const same = (t) => t.r.mst === it.r.mst && t.r.form === it.r.form && t.ky.y === it.ky.y;
      const tk = tks.find((t) => same(t) && t.ky.m === it.ky.m) || tks.find((t) => same(t) && t.ky.q === it.ky.m);
      const ref = (g && g.y === it.ky.y ? g : null) || (tk ? tk.ky : null);
      if (ref) it.ky = ref.q ? { q: it.ky.m, y: it.ky.y } : { m: it.ky.m, y: it.ky.y };
    }
  }
  function names() {
    const seen = new Map();
    for (const it of st.items) {
      const n = nameOf(it) || "file", k = n.toLowerCase(), c = seen.get(k) || 0;
      seen.set(k, c + 1); it.out = (c ? `${n} (${c + 1})` : n) + ".pdf";
    }
  }

  /* ---------- khung đặt tên (giống Tách hóa đơn) ---------- */
  const ICON = '<span class="fi" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg></span>';
  const SEPS = [["_", "Gạch dưới ( _ )"], ["-", "Gạch ngang liền ( - )"], [" - ", "Gạch ngang có cách ( - )"], [" ", "Khoảng trắng"], [".", "Dấu chấm ( . )"]];
  function groupHtml(g) {
    const G = fmt[g], title = g === "hd" ? "Đặt tên file hóa đơn theo" : "Đặt tên file hồ sơ thuế theo";
    const opts = OPTS[g].map(([k, t]) => { const i = G.pick.indexOf(k); return `<button class="opt" type="button" data-g="${g}" data-k="${k}" aria-pressed="${i >= 0}"><span class="n">${i >= 0 ? i + 1 : ""}</span>${t}</button>`; }).join("");
    const usesTat = /\{tentat\}/.test(tplOf("tx"));
    const msts = g === "tx" ? [...new Map(st.items.filter((x) => x.type !== "hd").map((x) => [x.r.mst, x.r.ten])).entries()] : [];
    const rows = [
      `<div class="fmtrow"><label>Ngày</label><select data-f="date">${[["y.m.d", "2026.10.01"], ["d-m-y", "01-10-2026"], ["d.m.y", "01.10.2026"], ["ymd", "20261001"], ["y-m-d", "2026-10-01"], ["dmy", "01102026"]].map(([v, t]) => `<option value="${v}"${fmt.date === v ? " selected" : ""}>${t}</option>`).join("")}</select></div>`,
      g === "tx" ? `<div class="fmtrow"><label>Kỳ tính thuế</label><select data-f="ky">${[["Q.y", "Q3.2026"], ["Q_y", "Q3_2026"], ["Q-y", "Q3-2026"], ["Qy", "Q32026"]].map(([v, t]) => `<option value="${v}"${fmt.ky === v ? " selected" : ""}>${t}</option>`).join("")}</select></div>` : "",
      `<div class="fmtrow"><span class="fl">Tên công ty</span><span class="fchk"><label><input type="checkbox" data-f="short"${fmt.short ? " checked" : ""}> Bỏ loại hình công ty <small>(CÔNG TY TNHH, CỔ PHẦN, CHI NHÁNH…)</small></label><label><input type="checkbox" data-f="noacc"${fmt.noacc ? " checked" : ""}> Bỏ dấu tiếng Việt</label></span></div>`,
      g === "tx" && usesTat && msts.length ? `<div class="fmtrow"><span class="fl">Tên viết tắt</span><div class="xp-tat">${msts.map(([m, t]) => `<span>${esc(t)} <small class="note">${esc(m)}</small></span><input type="text" data-mst="${esc(m)}" value="${esc(tatOf(m, t))}" spellcheck="false" aria-label="Tên viết tắt của ${esc(t)}">`).join("")}</div></div>` : "",
      `<div class="fmtrow always"><span class="fl">Thêm chữ cố định</span><span class="fin2"><label>Phía trước <input type="text" data-gf="pre" data-g="${g}" value="${esc(G.pre)}" placeholder="VD: HD" spellcheck="false"></label><label>Phía sau <input type="text" data-gf="suf" data-g="${g}" value="${esc(G.suf)}" placeholder="VD: T10" spellcheck="false"></label></span></div>`,
    ].join("");
    const sum = [fmt.date !== "y.m.d" && "ngày " + fdate("2026-10-01"), g === "tx" && fmt.ky !== "Q.y" && "kỳ " + fky({ q: 3, y: "2026" }), fmt.short && "bỏ loại hình", fmt.noacc && "bỏ dấu", G.pre && "trước: " + G.pre, G.suf && "sau: " + G.suf].filter(Boolean);
    const codes = OPTS[g].map(([k]) => `{${k}}`).join(" ");
    return `<div class="namebox" data-box="${g}">
      <div class="namehead"><strong>${title}</strong><small>Bấm để chọn thông tin, bấm lần nữa để bỏ. Thứ tự là thứ tự bạn bấm.</small></div>
      <div class="opts" role="group">${opts}</div>
      <div class="seprow"><label>Ngăn cách bằng</label><select data-gf="sep" data-g="${g}">${SEPS.map(([v, t]) => `<option value="${v}"${G.sep === v ? " selected" : ""}>${t}</option>`).join("")}</select></div>
      <details class="fmtadv"${st.openAdv?.[g] ? " open" : ""} data-adv="${g}"><summary>${ICON}<span class="ft">Tùy chỉnh định dạng tên file</span><span class="fs${sum.length ? " on" : ""}">${sum.length ? "Đang dùng: " + esc(sum.join(", ")) : g === "tx" ? "Kiểu ngày, kiểu kỳ, tên viết tắt, thêm chữ cố định…" : "Kiểu ngày, bỏ loại hình công ty, bỏ dấu, thêm chữ cố định…"}</span><span class="fgo">Tùy chỉnh</span></summary>
        <div class="fmtbox">${rows}</div></details>
      <div class="preview"><span class="plabel">Tên file sẽ là</span><span class="pfile" data-pv="${g}"></span><span class="psrc real">✓ theo file đầu tiên của bạn</span></div>
      <details class="adv"${G.tpl ? " open" : ""}><summary>Gõ mẫu tên tay</summary>
        <div class="row"><label>Mẫu tên</label><input type="text" data-tpl="${g}" value="${esc(tplOf(g))}" spellcheck="false"></div>
        <p class="note">Gõ thêm chữ cố định tùy ý, ví dụ <code>${g === "hd" ? "HD_{ngay}_{tenban}" : "{loai}_{tokhai}_{ky}_CongTyA"}</code>. Các mã: ${codes}.${G.tpl ? ` <button class="btn sm" type="button" data-reset="${g}">Dùng lại kiểu bấm chọn</button>` : ""}</p></details>
    </div>`;
  }
  function renderCfg() {
    const gs = ["hd", "tx"].filter((g) => st.items.some((x) => (g === "hd") === (x.type === "hd")));
    st.openAdv = st.openAdv || {};
    $("xpCfg").querySelectorAll("details.fmtadv").forEach((d) => (st.openAdv[d.dataset.adv] = d.open));
    $("xpCfg").innerHTML = gs.map(groupHtml).join("");
    $("xpCfg").hidden = !gs.length;
    refresh();
  }
  /* cập nhật tên mà không vẽ lại khung (giữ con trỏ khi đang gõ) */
  function refresh() {
    names();
    for (const g of ["hd", "tx"]) {
      const it = st.items.find((x) => (g === "hd") === (x.type === "hd")), el = $("xpCfg").querySelector(`[data-pv="${g}"]`);
      if (el && it) el.textContent = it.out;
      const t = $("xpCfg").querySelector(`[data-tpl="${g}"]`); if (t && document.activeElement !== t) t.value = tplOf(g);
    }
    st.items.forEach((it, i) => { const td = $("xpBody").rows[i]?.cells[3]; if (td) td.textContent = it.out; });
  }
  function renderList() {
    names();
    const desc = (it) => it.type === "hd" ? `${esc(it.r.banTen)} → ${esc(it.r.muaTen)}<br><small class="note">Số ${esc(it.r.so)} · ${esc(fdate(it.r.ngay))} · ${Math.round(it.r.tong || 0).toLocaleString("vi-VN")}đ</small>`
      : it.type === "tb" ? `${esc(it.r.tenTB)}<br><small class="note">${esc(it.r.ten)} · ${esc(it.r.tokhai)} · kỳ ${esc(it.r.ky)}</small>`
      : `${esc(it.r.tenTK)}<br><small class="note">${esc(it.r.ten)} · kỳ ${esc(it.r.ky)}</small>`;
    const lab = { hd: "Hóa đơn", tb: "Thông báo", tk: "Tờ khai" };
    $("xpBody").innerHTML = st.items.map((it, i) => `<tr><td class="num">${i + 1}</td><td><span class="xp-tag ${it.type}">${lab[it.type]}</span></td><td>${desc(it)}</td><td class="fn">${esc(it.out)}</td><td><button class="xp-view" type="button" data-i="${i}">Xem</button></td></tr>`).join("")
      + st.bad.map((b) => `<tr class="bad"><td></td><td colspan="3">${esc(b.name)}</td><td><span class="tag bad">${esc(b.msg)}</span></td></tr>`).join("");
    renderCfg();
  }
  $("xpCfg").addEventListener("click", (e) => {
    const o = e.target.closest(".opt");
    if (o) {
      const G = fmt[o.dataset.g], k = o.dataset.k, i = G.pick.indexOf(k);
      if (i >= 0) G.pick.splice(i, 1); else G.pick.push(k);
      G.tpl = ""; saveFmt(); renderCfg(); return;
    }
    const rs = e.target.closest("[data-reset]"); if (rs) { fmt[rs.dataset.reset].tpl = ""; saveFmt(); renderCfg(); }
  });
  $("xpCfg").addEventListener("change", (e) => {
    const t = e.target, f = t.dataset.f, gf = t.dataset.gf;
    if (f) { fmt[f] = t.type === "checkbox" ? t.checked : t.value; saveFmt(); renderCfg(); }
    else if (gf === "sep") { fmt[t.dataset.g].sep = t.value; saveFmt(); renderCfg(); }
  });
  $("xpCfg").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.gf === "pre" || t.dataset.gf === "suf") { fmt[t.dataset.g][t.dataset.gf] = t.value; saveFmt(); refresh(); }
    else if (t.dataset.tpl) { fmt[t.dataset.tpl].tpl = t.value.trim() === fmt[t.dataset.tpl].pick.map((k) => `{${k}}`).join(fmt[t.dataset.tpl].sep) ? "" : t.value; saveFmt(); refresh(); }
    else if (t.dataset.mst !== undefined) { tat[t.dataset.mst] = t.value.trim(); lsSet(LS_TAT, tat); refresh(); }
  });

  /* ---------- đọc file ---------- */
  async function walk(entry, out) {
    if (entry.isFile) { out.push(await new Promise((res, rej) => entry.file(res, rej))); return; }
    if (entry.isDirectory) { const rd = entry.createReader(); for (;;) { const b = await new Promise((res, rej) => rd.readEntries(res, rej)); if (!b.length) break; for (const e of b) await walk(e, out); } }
  }
  async function pick(list) {
    const fs = [...(list || [])].filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (!fs.length) { status("Hãy chọn file .xml hoặc .zip.", true); return; }
    st.files = fs; st.out = null; $("xpSave").disabled = true;
    $("xpFileName").textContent = fs.length === 1 ? fs[0].name : `${fs.length} file`;
    status("Đang đọc…");
    const raw = []; st.items = []; st.bad = [];
    for (const f of fs) {
      if (/\.zip$/i.test(f.name)) {
        try {
          const z = await JSZip.loadAsync(await f.arrayBuffer());
          for (const n of Object.keys(z.files).filter((n) => /\.xml$/i.test(n) && !z.files[n].dir).sort((a, b) => a.localeCompare(b, "vi", { numeric: true })))
            raw.push({ name: n.split("/").pop(), text: await z.files[n].async("string") });
        } catch { st.bad.push({ name: f.name, msg: "File ZIP hỏng" }); }
      } else raw.push({ name: f.name, text: await f.text() });
    }
    for (const x of raw) {
      const base = x.name.replace(/\.xml$/i, "");
      if (x.text.length < 300 && /^bplist/.test(x.text)) { st.bad.push({ name: x.name, msg: "File liên kết rỗng (gửi từ iPhone), không có nội dung XML" }); continue; }
      const tx = parseTaxXml(x.text, x.name);
      if (tx) { st.items.push({ type: tx.kind, r: tx, raw: x.text, base }); continue; }
      const hd = parseInvoiceXml(x.text, x.name);
      if (hd.ok) { st.items.push({ type: "hd", r: hd, raw: x.text, base }); continue; }
      st.bad.push({ name: x.name, msg: "Chưa hỗ trợ loại XML này" });
    }
    resolveKy();
    $("xpList").hidden = false; renderList();
    $("xpRun").disabled = !st.items.length;
    const c = (t) => st.items.filter((x) => x.type === t).length;
    status(st.items.length ? `Đọc được ${[c("hd") && c("hd") + " hóa đơn", c("tb") && c("tb") + " thông báo", c("tk") && c("tk") + " tờ khai"].filter(Boolean).join(", ")}${st.bad.length ? `, ${st.bad.length} file không dùng được` : ""}. Chỉnh mẫu tên rồi bấm "Chuyển sang PDF".` : "Không có file XML nào dùng được.", !st.items.length);
  }
  const drop = $("xpDrop");
  drop.addEventListener("click", () => !st.busy && $("xpInput").click());
  drop.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !st.busy) { e.preventDefault(); $("xpInput").click(); } });
  $("xpInput").addEventListener("change", (e) => { pick(e.target.files); e.target.value = ""; });
  $("xpPickDir").addEventListener("click", () => $("xpDir").click());
  $("xpDir").addEventListener("change", (e) => { pick(e.target.files); e.target.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", async (e) => {
    if (st.busy) return;
    const ents = [...(e.dataTransfer.items || [])].map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (ents.some((x) => x.isDirectory)) { const out = []; try { for (const en of ents) await walk(en, out); } catch {} pick(out); } else pick(e.dataTransfer.files);
  });

  /* ---------- xem từng file ---------- */
  const htmlOf = (it, raster) => (it.type === "hd" ? invoiceHtml(it.r, raster) : taxHtml(it.r, raster));
  $("xpBody").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]"); if (!b) return;
    let i = +b.dataset.i;
    document.getElementById("xvBox")?.remove();
    const box = document.createElement("div"); box.id = "xvBox"; box.setAttribute("role", "dialog");
    box.innerHTML = `<div class="bar"><b id="xvT"></b><button type="button" id="xvP">‹ Trước</button><span id="xvN"></span><button type="button" id="xvX">Sau ›</button><button type="button" class="pri" id="xvPrint">🖨 In / Lưu PDF</button><button type="button" id="xvC">✕ Đóng</button></div><iframe id="xvF" title="Xem trước"></iframe>`;
    document.body.appendChild(box);
    if (!document.getElementById("xvCss")) {
      const s = document.createElement("style"); s.id = "xvCss";
      s.textContent = `#xvBox{position:fixed;inset:0;z-index:950;background:rgba(15,23,42,.55);display:grid;grid-template-rows:auto 1fr}#xvBox .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:var(--sheet);border-bottom:1px solid var(--line)}#xvBox .bar b{font:600 14px var(--font-body);margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50vw}#xvBox .bar button{font:600 13px var(--font-body);padding:7px 12px;border-radius:8px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer}#xvBox .bar button.pri{background:var(--stamp);border-color:var(--stamp);color:#fff}#xvBox .bar button:disabled{opacity:.45}#xvBox .bar span{font-size:13px;color:var(--muted)}#xvBox iframe{border:0;width:100%;height:100%;background:#e5e7eb}`;
      document.head.appendChild(s);
    }
    const q = (k) => box.querySelector("#" + k);
    const show = () => { const it = st.items[i]; q("xvF").srcdoc = htmlOf(it, false); q("xvT").textContent = it.out; q("xvN").textContent = `${i + 1}/${st.items.length}`; q("xvP").disabled = !i; q("xvX").disabled = i === st.items.length - 1; };
    const close = () => { box.remove(); document.removeEventListener("keydown", key); };
    const key = (ev) => { if (ev.key === "Escape") close(); else if (ev.key === "ArrowLeft" && i > 0) { i--; show(); } else if (ev.key === "ArrowRight" && i < st.items.length - 1) { i++; show(); } };
    document.addEventListener("keydown", key);
    q("xvP").onclick = () => { if (i > 0) { i--; show(); } }; q("xvX").onclick = () => { if (i < st.items.length - 1) { i++; show(); } };
    q("xvC").onclick = close; q("xvPrint").onclick = () => { const w = q("xvF").contentWindow; w.focus(); w.print(); };
    show();
  });

  /* ---------- chuyển hàng loạt ---------- */
  $("xpRun").addEventListener("click", async () => {
    if (st.busy || !st.items.length) return;
    if (!(await D.trialAllow(KIND, status))) return;
    st.busy = true; $("xpRun").disabled = true; $("xpSave").disabled = true; $("xpBar").style.width = "0%";
    try { await window.ensurePdfLib?.(); } catch {}
    const left = D.trialLeft(KIND), n = Math.min(st.items.length, left), zip = new JSZip(), t0 = Date.now(), fails = [];
    let one = null;
    try {
      for (let i = 0; i < n; i++) {
        const it = st.items[i];
        status(`Đang tạo PDF ${i + 1}/${n}: ${it.out}`);
        try {
          const bytes = await htmlToPdf(htmlOf(it, true), it.out.replace(/\.pdf$/, ""));
          zip.file(it.out, bytes); one = { name: it.out, bytes };
        } catch (e) { if (/Safari|trình duyệt này/i.test(e.message)) throw e; fails.push(`${it.out}: ${e.message}`); }
        $("xpBar").style.width = Math.round(((i + 1) / n) * 100) + "%";
        await new Promise((r) => setTimeout(r));
      }
      const ok = n - fails.length;
      if (ok === 1 && n === 1) { st.out = new Blob([one.bytes], { type: "application/pdf" }); st.outName = one.name; }
      else { st.out = await zip.generateAsync({ type: "blob" }); const d = new Date(); st.outName = `XML_sang_PDF_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.zip`; }
      D.trialUse(KIND, ok);
      $("xpSave").disabled = !ok;
      status(`Xong ${ok} file PDF trong ${Math.max(1, Math.round((Date.now() - t0) / 1000))} giây.${fails.length ? ` ${fails.length} file lỗi.` : ""}${n < st.items.length ? ` Bản dùng thử chỉ còn đủ lượt cho ${n} file, kích hoạt bản quyền để chuyển hết.` : ""} Bấm "Tải kết quả".`, !!fails.length || n < st.items.length);
    } catch (e) { console.error(e); status(e.message || String(e), true); }
    st.busy = false; $("xpRun").disabled = false;
  });
  $("xpSave").addEventListener("click", () => { if (st.out) D.offerSave(st.outName, st.out); });
}
