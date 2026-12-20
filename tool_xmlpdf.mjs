/* =====================================================================
   XML sang PDF hàng loạt: hóa đơn điện tử, thông báo thuế (tiếp nhận / chấp nhận), tờ khai.
   Đặt tên file theo mẫu tùy chọn ({ngay}_{tenban}_{so}, {loai}_{tokhai}_{ky}_{tentat}…).
   ===================================================================== */
import { parseInvoiceXml } from "./tool_xml.mjs";
import { invoiceHtml } from "./xml_view.mjs";
import { parseTaxXml, taxHtml, parseKy } from "./xml_tax.mjs";
import { htmlToPdf } from "./html2pdf.mjs";

const KIND = "xml";   // dùng chung lượt với Đọc hóa đơn XML
const LS_FMT = "tachpdf_xmlpdf_fmt", LS_TAT = "tachpdf_xmlpdf_tat";
const TOK_HD = [["ngay", "Ngày lập"], ["so", "Số HĐ"], ["kyhieu", "Ký hiệu"], ["tenban", "Tên người bán"], ["mstban", "MST người bán"], ["tenmua", "Tên người mua"], ["mstmua", "MST người mua"]];
const TOK_TX = [["loai", "Loại (TBTN/TBCN/TK)"], ["tokhai", "Tờ khai (GTGT…)"], ["ky", "Kỳ"], ["tentat", "Tên viết tắt"], ["ten", "Tên công ty"], ["mst", "MST"], ["magd", "Mã giao dịch"], ["ngay", "Ngày"]];
const DEF = { hd: "{ngay}_{tenban}_{so}", tx: "{loai}_{tokhai}_{ky}_{tentat}", date: "y.m.d", ky: "Q.y" };
const STRIP = /\b(c[oô]ng ty|cty|tnhh|c[oổ] ph[aầ]n|cp|m[oộ]t th[aà]nh vi[eê]n|mtv|th[uư][oơ]ng m[aạ]i|tm|d[iị]ch v[uụ]|dv|s[aả]n xu[aấ]t|sx|x[aâ]y d[uự]ng|xd|[dđ][aầ]u t[uư]|k[yỹ] thu[aậ]t|c[oô]ng ngh[eệ]|xu[aấ]t nh[aậ]p kh[aẩ]u|xnk|t[aậ]p [dđ]o[aà]n|ph[aá]t tri[eể]n|v[aà]|doanh nghi[eệ]p t[uư] nh[aâ]n|dntn|h[oộ] kinh doanh|chi nh[aá]nh)\b/giu;

const CSS = `
.xp-cfg { display: grid; gap: 12px; }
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
#xpWrap td.fn { font: 12.5px ui-monospace, Menlo, Consolas, monospace; word-break: break-all; }
.xp-tag { display: inline-block; font: 700 11px var(--font-body); padding: 2px 7px; border-radius: 999px; }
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
  <div class="xp-cfg" id="xpCfg" hidden>
    <div class="xp-g" id="xpGHd" hidden><b>Tên file hóa đơn <small>bấm thông tin để thêm vào mẫu, hoặc gõ thẳng</small></b>
      <div class="xp-tpl"><input type="text" id="xpTplHd" spellcheck="false" aria-label="Mẫu tên file hóa đơn">
        <label class="note">Ngày <select id="xpDate"><option value="y.m.d">2026.10.01</option><option value="d-m-y">01-10-2026</option><option value="d.m.y">01.10.2026</option><option value="ymd">20261001</option><option value="y-m-d">2026-10-01</option></select></label></div>
      <div class="xp-chips" data-for="xpTplHd">${TOK_HD.map(([k, t]) => `<button type="button" data-tok="${k}">${t}</button>`).join("")}</div>
      <div class="xp-ex" id="xpExHd"></div></div>
    <div class="xp-g" id="xpGTx" hidden><b>Tên file hồ sơ thuế <small>thông báo, tờ khai</small></b>
      <div class="xp-tpl"><input type="text" id="xpTplTx" spellcheck="false" aria-label="Mẫu tên file hồ sơ thuế">
        <label class="note">Kỳ <select id="xpKy"><option value="Q.y">Q3.2026</option><option value="Q_y">Q3_2026</option><option value="Q-y">Q3-2026</option><option value="Qy">Q32026</option></select></label></div>
      <div class="xp-chips" data-for="xpTplTx">${TOK_TX.map(([k, t]) => `<button type="button" data-tok="${k}">${t}</button>`).join("")}</div>
      <div class="xp-ex" id="xpExTx"></div>
      <div id="xpTatBox"></div></div>
  </div>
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
  const fmt = Object.assign({}, DEF, lsGet(LS_FMT, {}));
  let tat = lsGet(LS_TAT, {});
  $("xpTplHd").value = fmt.hd; $("xpTplTx").value = fmt.tx; $("xpDate").value = fmt.date; $("xpKy").value = fmt.ky;

  /* ---------- tên file ---------- */
  const fdate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "") || /^(\d{2})\/(\d{2})\/(\d{4})/.exec(iso || ""); if (!m) return "";
    const [y, mo, d] = m[0].includes("/") ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
    return { "y.m.d": `${y}.${mo}.${d}`, "d-m-y": `${d}-${mo}-${y}`, "d.m.y": `${d}.${mo}.${y}`, ymd: `${y}${mo}${d}`, "y-m-d": `${y}-${mo}-${d}` }[fmt.date];
  };
  const fky = (k) => {
    if (!k) return "";
    const sep = { "Q.y": ".", "Q_y": "_", "Q-y": "-", Qy: "" }[fmt.ky];
    if (k.q) return `Q${k.q}${sep}${k.y}`;
    if (k.m) return `${k.bare ? "" : "T"}${String(k.m).padStart(2, "0")}${sep}${k.y}`;
    return k.y;
  };
  const autoTat = (name) => {
    const s = String(name || "").replace(STRIP, " ").replace(/[\s,.-]+/g, " ").trim();
    return s || String(name || "").trim();
  };
  const tatOf = (mst, name) => (tat[mst] != null && tat[mst] !== "" ? tat[mst] : autoTat(name));
  function fill(tpl, v) {
    return clean(tpl.replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? String(v[k]) : ""))
      .replace(/([_\-. ])\1+/g, "$1").replace(/^[_\-. ]+|[_\-. ]+$/g, ""));
  }
  function nameOf(it) {
    const r = it.r;
    if (it.type === "hd") return fill($("xpTplHd").value || DEF.hd, { ngay: fdate(r.ngay), so: r.so, kyhieu: (r.mau || "") + r.kh, tenban: r.banTen, mstban: r.banMst, tenmua: r.muaTen, mstmua: r.muaMst }) || it.base;
    return fill($("xpTplTx").value || DEF.tx, { loai: r.code, tokhai: r.form, ky: fky(it.ky), tentat: tatOf(r.mst, r.ten), ten: r.ten, mst: r.mst, magd: r.maGD, ngay: fdate(r.kind === "tb" ? r.ngayTB : r.ngayKy || r.ngayLap) }) || it.base;
  }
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
      const tk = tks.find((t) => t.r.mst === it.r.mst && t.r.form === it.r.form && t.ky.y === it.ky.y && (t.ky.q === it.ky.m || t.ky.m === it.ky.m));
      const ref = (g && g.y === it.ky.y ? g : null) || (tk ? tk.ky : null);
      if (ref) it.ky = ref.q ? { q: it.ky.m, y: it.ky.y } : { m: it.ky.m, y: it.ky.y };
    }
  }
  function names() {
    const seen = new Map();
    for (const it of st.items) {
      let n = nameOf(it) || "file", k = n.toLowerCase(), c = seen.get(k) || 0;
      seen.set(k, c + 1); it.out = (c ? `${n} (${c + 1})` : n) + ".pdf";
    }
  }
  function renderList() {
    names();
    const desc = (it) => it.type === "hd" ? `${esc(it.r.banTen)} → ${esc(it.r.muaTen)}<br><small class="note">Số ${esc(it.r.so)} · ${esc(fdate(it.r.ngay))} · ${Math.round(it.r.tong || 0).toLocaleString("vi-VN")}đ</small>`
      : it.type === "tb" ? `${esc(it.r.tenTB)}<br><small class="note">${esc(it.r.ten)} · ${esc(it.r.tokhai)} · kỳ ${esc(it.r.ky)}</small>`
      : `${esc(it.r.tenTK)}<br><small class="note">${esc(it.r.ten)} · kỳ ${esc(it.r.ky)}</small>`;
    const lab = { hd: "Hóa đơn", tb: "Thông báo", tk: "Tờ khai" };
    $("xpBody").innerHTML = st.items.map((it, i) => `<tr><td class="num">${i + 1}</td><td><span class="xp-tag ${it.type}">${lab[it.type]}</span></td><td>${desc(it)}</td><td class="fn">${esc(it.out)}</td><td><button class="xp-view" type="button" data-i="${i}">Xem</button></td></tr>`).join("")
      + st.bad.map((b) => `<tr class="bad"><td></td><td colspan="3">${esc(b.name)}</td><td><span class="tag bad">${esc(b.msg)}</span></td></tr>`).join("");
    const hd = st.items.find((x) => x.type === "hd"), tx = st.items.find((x) => x.type !== "hd");
    $("xpGHd").hidden = !hd; $("xpGTx").hidden = !tx;
    $("xpExHd").innerHTML = hd ? `<span>Ví dụ:</span> ${esc(hd.out)}` : "";
    $("xpExTx").innerHTML = tx ? `<span>Ví dụ:</span> ${esc(tx.out)}` : "";
    // tên viết tắt theo từng MST
    const msts = [...new Map(st.items.filter((x) => x.type !== "hd").map((x) => [x.r.mst, x.r.ten])).entries()];
    const usesTat = /\{tentat\}/.test($("xpTplTx").value);
    $("xpTatBox").innerHTML = msts.length && usesTat ? `<div class="note" style="margin:2px 0 4px">Tên viết tắt <small>(app tự rút gọn; sửa được, nhớ cho lần sau)</small></div><div class="xp-tat">${msts.map(([m, t]) => `<span>${esc(t)} <small class="note">${esc(m)}</small></span><input type="text" data-mst="${esc(m)}" value="${esc(tatOf(m, t))}" spellcheck="false">`).join("")}</div>` : "";
  }
  const saveFmt = () => { fmt.hd = $("xpTplHd").value; fmt.tx = $("xpTplTx").value; fmt.date = $("xpDate").value; fmt.ky = $("xpKy").value; lsSet(LS_FMT, fmt); };
  ["xpTplHd", "xpTplTx"].forEach((id) => $(id).addEventListener("input", () => { saveFmt(); renderList(); }));
  ["xpDate", "xpKy"].forEach((id) => $(id).addEventListener("change", () => { saveFmt(); renderList(); }));
  $("xpCfg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tok]"); if (!b) return;
    const inp = $(b.parentElement.dataset.for), tok = `{${b.dataset.tok}}`;
    const v = inp.value, p = inp.selectionStart ?? v.length;
    const before = v.slice(0, p), after = v.slice(p), sepL = before && !/[_\-. ]$/.test(before) ? "_" : "", sepR = after && !/^[_\-. ]/.test(after) ? "_" : "";
    inp.value = before + sepL + tok + sepR + after; inp.focus(); saveFmt(); renderList();
  });
  $("xpCfg").addEventListener("input", (e) => {
    const m = e.target.dataset.mst; if (m === undefined) return;
    tat[m] = e.target.value.trim(); lsSet(LS_TAT, tat);
    names(); st.items.forEach((it, i) => { const td = $("xpBody").rows[i]?.cells[3]; if (td) td.textContent = it.out; });
    const tx = st.items.find((x) => x.type !== "hd"); if (tx) $("xpExTx").innerHTML = `<span>Ví dụ:</span> ${esc(tx.out)}`;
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
    $("xpCfg").hidden = !st.items.length; $("xpList").hidden = false; renderList();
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
