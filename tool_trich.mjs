/* =====================================================================
   Trích xuất dữ liệu PDF ra Excel
   Bấm vào thông tin trên trang (hoặc gõ nhãn) để tạo cột. Mỗi cột nhận nhiều nhãn
   thay thế nhau, nên một lần chạy đọc được nhiều mẫu PDF khác nhau.
   Mỗi file (hoặc mỗi trang) thành 1 dòng Excel. Lưu bộ cột để dùng lại.
   ===================================================================== */
import { readCells, labelish } from "./fieldpick.mjs";
import { findByLabel, extractCol, baseLabel, tidy, asNumber } from "./trich_core.mjs";

const LS_SETS = "tachpdf_trich_bo";
const KIND = "nhan";   // dùng chung lượt thử với Tách theo nhãn (đều là đọc thông tin theo nhãn)

const CSS = `
.tx-wrap { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(320px, 1fr); gap: 16px; align-items: start; }
@media (max-width: 860px) { .tx-wrap { grid-template-columns: minmax(0, 1fr); } }
.tx-pv { display: grid; gap: 6px; min-width: 0; }
.tx-bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12.5px; color: var(--muted); }
.tx-bar select { max-width: 260px; padding: 4px 6px; border: 1px solid var(--line); border-radius: 7px; background: var(--sheet); color: var(--ink); font: 13px var(--font-body); }
.tx-bar button { border: 1px solid var(--line); background: var(--sheet); color: var(--ink); border-radius: 7px; min-width: 30px; height: 28px; cursor: pointer; font: 600 13px var(--font-body); padding: 0 8px; }
.tx-bar button:hover { border-color: var(--stamp); } .tx-bar b { color: var(--ink); min-width: 38px; text-align: center; }
.tx-page { position: relative; border: 1px solid var(--line); border-radius: 8px; overflow: auto; max-height: min(78vh, 980px); background: #fff; }
.tx-in { position: relative; width: max-content; } .tx-page canvas { display: block; }
.tx-ov { position: absolute; left: 0; top: 0; }
.tx-cell { position: absolute; border: 1px solid transparent; border-radius: 3px; background: transparent; cursor: pointer; padding: 0; }
.tx-cell:hover, .tx-cell:focus-visible { border-color: #2f6fdc; background: rgba(47,111,220,.12); outline: none; }
.tx-cell.on { border: 2px solid var(--c, #b83227); background: color-mix(in srgb, var(--c, #b83227) 14%, transparent); }
.tx-cell.on::after { content: attr(data-n); position: absolute; right: -8px; top: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: var(--c, #b83227); color: #fff; font: 700 10px/16px var(--font-body); text-align: center; padding: 0 3px; }
.tx-side { display: grid; gap: 10px; min-width: 0; align-content: start; }
.tx-t { font: 600 12px var(--font-body); color: var(--muted); letter-spacing: .04em; text-transform: uppercase; display: flex; gap: 8px; align-items: center; }
.tx-t span { margin-left: auto; text-transform: none; letter-spacing: 0; font-weight: 400; }
.tx-cols { display: grid; gap: 8px; }
.tx-col { border: 1px solid var(--line); border-left: 4px solid var(--c); border-radius: 10px; padding: 8px 10px; background: var(--sheet); display: grid; gap: 6px; cursor: pointer; }
.tx-col.act { box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 45%, transparent); }
.tx-ch { display: flex; gap: 6px; align-items: center; }
.tx-n { width: 20px; height: 20px; flex: none; border-radius: 6px; background: var(--c); color: #fff; font: 700 11px/20px var(--font-body); text-align: center; }
.tx-ch input { flex: 1; min-width: 0; font: 600 13.5px var(--font-body); border: 1px solid transparent; border-radius: 6px; padding: 3px 6px; background: transparent; color: var(--ink); }
.tx-ch input:hover, .tx-ch input:focus { border-color: var(--line); background: var(--paper); }
.tx-ib { border: 0; background: none; color: var(--muted); cursor: pointer; font: 700 14px var(--font-body); padding: 2px 5px; border-radius: 5px; }
.tx-ib:hover { color: var(--ink); background: color-mix(in srgb, var(--muted) 14%, transparent); }
.tx-rules { display: flex; flex-wrap: wrap; gap: 5px; }
.tx-rule { display: inline-flex; align-items: center; gap: 2px; padding: 2px 3px 2px 9px; border-radius: 999px; font: 12.5px var(--font-body); background: color-mix(in srgb, var(--c) 12%, var(--sheet)); border: 1px solid color-mix(in srgb, var(--c) 35%, var(--line)); max-width: 100%; }
.tx-rule span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 210px; }
.tx-rule button { border: 0; background: none; cursor: pointer; color: var(--muted); font: 700 12px var(--font-body); padding: 0 5px; }
.tx-add { display: flex; gap: 6px; align-items: center; font-size: 12.5px; color: var(--muted); flex-wrap: wrap; }
.tx-add input { flex: 1; min-width: 120px; padding: 4px 8px; border: 1px solid var(--line); border-radius: 7px; background: var(--paper); color: var(--ink); font: 13px var(--font-body); }
.tx-add select { padding: 3px 4px; border: 1px solid var(--line); border-radius: 7px; background: var(--paper); color: var(--ink); font: 12.5px var(--font-body); }
.tx-hint { font-size: 12.5px; color: var(--muted); margin: 0; }
.tx-hint b { color: var(--ink); }
.tx-act { font-size: 12.5px; padding: 6px 10px; border-radius: 8px; background: color-mix(in srgb, var(--c, #b83227) 10%, var(--sheet)); border: 1px dashed color-mix(in srgb, var(--c, #b83227) 50%, var(--line)); }
.tx-empty { padding: 14px; border: 1px dashed var(--line); border-radius: 10px; color: var(--muted); font-size: 13px; text-align: center; }
.tx-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 13.5px; }
.tx-row select, .tx-row input { padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); font: 13.5px var(--font-body); }
.tx-tbl { overflow: auto; max-height: 420px; border: 1px solid var(--line); border-radius: 10px; }
.tx-tbl table { width: 100%; border-collapse: collapse; font-size: 13px; }
.tx-tbl th, .tx-tbl td { padding: 6px 9px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.tx-tbl th { position: sticky; top: 0; background: var(--sheet); color: var(--muted); font-weight: 600; white-space: nowrap; }
.tx-tbl td.miss { color: #b83227; } .tx-tbl td.num { text-align: right; font-variant-numeric: tabular-nums; }
.tx-tbl td { max-width: 360px; }
`;
const COLORS = ["#b83227", "#2563eb", "#16a34a", "#7c3aed", "#d97706", "#0891b2", "#db2777", "#4f46e5", "#65a30d", "#ea580c"];
const colorOf = (i) => COLORS[i % COLORS.length];

const HTML = `
<section class="panel" aria-label="Trích xuất dữ liệu PDF">
  <div class="drop" id="txDrop" tabindex="0" role="button" aria-describedby="txHint">
    <strong>Kéo thả các file PDF cần lấy thông tin vào đây, hoặc bấm để chọn</strong>
    <small id="txHint">Hóa đơn, phiếu lương, giấy báo, sao kê… Có thể lẫn nhiều mẫu khác nhau. Đọc được cả file scan.</small>
    <span class="file" id="txFileName"></span>
    <input type="file" id="txInput" accept="application/pdf,.pdf" multiple hidden>
  </div>
  <div class="namebox" id="txBox" hidden>
    <div class="tx-wrap">
      <div class="tx-pv">
        <div class="tx-bar">
          <select id="txFile" aria-label="File đang xem"></select>
          <button type="button" id="txPp" title="Trang trước">‹</button><b id="txPn">1/1</b><button type="button" id="txPx" title="Trang sau">›</button>
          <span style="width:8px"></span>
          <button type="button" id="txZo" title="Thu nhỏ">−</button><b id="txZv">100%</b><button type="button" id="txZi" title="Phóng to">+</button><button type="button" id="txZf">Vừa khung</button>
        </div>
        <div class="tx-page" id="txPage"><div class="tx-in"><canvas id="txCv"></canvas><div class="tx-ov" id="txOv"></div></div></div>
      </div>
      <div class="tx-side">
        <p class="tx-hint"><b>Bấm vào thông tin trên trang</b> để tạo cột Excel (VD: số hóa đơn, nội dung, số tiền). App tự nhớ nhãn đứng trước thông tin đó để tìm ở mọi file.</p>
        <div class="tx-act" id="txActive" hidden></div>
        <div class="tx-t">Các cột Excel<span id="txColN"></span></div>
        <div class="tx-cols" id="txCols"></div>
        <div class="tx-row"><button class="btn sm" type="button" id="txNew">+ Cột mới (gõ nhãn)</button>
          <select id="txSets" aria-label="Bộ cột đã lưu"><option value="">Bộ cột đã lưu…</option></select>
          <button class="btn sm" type="button" id="txSave">Lưu bộ</button><button class="btn sm" type="button" id="txDel" hidden>Xóa bộ</button></div>
        <div class="tx-row"><label>Mỗi dòng Excel là <select id="txMode"><option value="file">1 file PDF</option><option value="page">1 trang PDF</option></select></label></div>
      </div>
    </div>
    <div class="tx-t" style="margin-top:12px">Xem trước <span>vài file đầu, ô đỏ là chưa tìm thấy</span></div>
    <div class="tx-tbl" id="txPrev"></div>
  </div>
  <div class="actions">
    <button class="btn" id="txTest" type="button" disabled>Thử 10 file đầu</button>
    <button class="btn primary" id="txRun" type="button" disabled>Trích xuất ra Excel</button>
    <button class="btn" id="txDl" type="button" disabled>Tải file Excel</button>
    <button class="btn" id="txStop" type="button" hidden>Dừng</button>
  </div>
  <div class="progress" aria-hidden="true"><div id="txBarP"></div></div>
  <div class="status" id="txStatus" role="status">Chưa chọn file.</div>
</section>
<section aria-label="Kết quả trích xuất" id="txOut" hidden style="display:grid;gap:10px">
  <div class="tx-tbl" id="txRes" style="max-height:560px"></div>
</section>`;

export function initTrich(D) {
  const { $, esc, fold } = D;
  if (!document.getElementById("txCss")) { const s = document.createElement("style"); s.id = "txCss"; s.textContent = CSS; document.head.appendChild(s); }
  $("viewTrich").innerHTML = HTML;
  const st = { files: [], cache: new Map(), cols: [], active: -1, view: { fi: 0, pn: 1, zoom: 1, cells: [] }, running: false, stop: false, rows: [], xlsx: null };
  const status = (t, err) => { $("txStatus").textContent = t; $("txStatus").className = "status" + (err ? " err" : ""); };

  /* ---------- đọc file ---------- */
  async function pick(list) {
    const files = [...list].filter((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    if (!files.length) { status("Hãy chọn file PDF.", true); return; }
    files.sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
    st.files = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    st.cache.clear(); st.rows = []; st.xlsx = null; $("txOut").hidden = true; $("txDl").disabled = true;
    const mb = st.files.reduce((a, f) => a + f.bytes.length, 0) / 1048576;
    $("txFileName").textContent = st.files.length > 1 ? `${st.files.length} file PDF · ${mb.toFixed(1).replace(".", ",")} MB` : `${st.files[0].name} · ${mb.toFixed(1).replace(".", ",")} MB`;
    $("txFile").innerHTML = st.files.slice(0, 300).map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join("");
    $("txBox").hidden = false; lock(false);
    st.view.fi = 0; st.view.pn = 1;
    await show();
    status(st.cols.length ? "Đã chọn file. Bấm \"Thử 10 file đầu\" để kiểm tra." : "Bấm vào thông tin trên trang để tạo cột Excel.");
    preview();
  }
  /* chữ + ô của 1 trang (lưu tạm để xem trước nhanh) */
  async function pageData(fi, pn, pdf) {
    const key = fi + ":" + pn;
    if (st.cache.has(key)) return st.cache.get(key);
    let own = null;
    try {
      if (!pdf) { own = D.pdfjsLib.getDocument({ data: st.files[fi].bytes.slice() }); pdf = await own.promise; }
      const page = await pdf.getPage(pn), vp = page.getViewport({ scale: 1 });
      const r = await readCells(page);
      const pg = { text: r.text, lines: r.lines, W: vp.width, H: vp.height, n: pdf.numPages, scan: D.isImagePage(r.text) };
      if (st.cache.size < 60) st.cache.set(key, pg);
      page.cleanup(); return pg;
    } finally { if (own) try { await own.destroy(); } catch {} }
  }

  /* ---------- xem trang + bấm chọn ---------- */
  let shown = null, rtask = null;
  async function show() {
    const { fi, pn } = st.view;
    if (shown) { try { await shown.destroy(); } catch {} shown = null; }
    const task = D.pdfjsLib.getDocument({ data: st.files[fi].bytes.slice() }); shown = task;
    try {
      const pdf = await task.promise; st.view.n = pdf.numPages; st.view.pn = Math.min(pn, pdf.numPages);
      st.view.page = await pdf.getPage(st.view.pn);
      st.view.data = await pageData(fi, st.view.pn, pdf);
      $("txPn").textContent = `${st.view.pn}/${pdf.numPages}`;
      await draw();
    } catch (e) { console.error(e); $("txOv").innerHTML = ""; status("Không mở được file này: " + st.files[fi].name, true); }
  }
  async function draw() {
    const page = st.view.page; if (!page) return;
    const box = $("txPage"), base = page.getViewport({ scale: 1 });
    const scale = Math.max(0.6, ((box.clientWidth || 640) - 4) / base.width) * st.view.zoom;
    const vp = page.getViewport({ scale }), cv = $("txCv"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + "px"; cv.style.height = vp.height + "px";
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (rtask) try { rtask.cancel(); } catch {}
    rtask = page.render({ canvasContext: ctx, viewport: vp });
    try { await rtask.promise; } catch { return; }
    const T = vp.transform, P = (x, y) => [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]];
    const d = st.view.data, cells = [];
    d.lines.forEach((ln, li) => ln.cells.forEach((c, k) => {
      if (!tidy(c.s)) return;
      const [x0, yT] = P(c.x0, c.y + c.h * 0.95), [x1, yB] = P(c.x1, c.y - c.h * 0.28);
      cells.push({ li, k, s: tidy(c.s), html: `left:${Math.min(x0, x1) - 2}px;top:${Math.min(yT, yB) - 2}px;width:${Math.abs(x1 - x0) + 4}px;height:${Math.abs(yB - yT) + 4}px` });
    }));
    st.view.cells = cells;
    $("txOv").style.width = vp.width + "px"; $("txOv").style.height = vp.height + "px";
    $("txOv").innerHTML = d.scan ? "" : cells.map((c, i) => `<button type="button" class="tx-cell" data-i="${i}" title="${esc(c.s)}" style="${c.html}"></button>`).join("");
    $("txZv").textContent = Math.round(st.view.zoom * 100) + "%";
    if (d.scan) status("Trang này là bản scan (ảnh): không bấm chọn được. Hãy thêm cột bằng nút \"+ Cột mới (gõ nhãn)\" và gõ đúng nhãn in trên giấy.");
    mark();
  }
  /* tô các ô đang được lấy trên trang hiện tại */
  function mark() {
    const d = st.view.data; if (!d) return;
    const hits = new Map();
    st.cols.forEach((col, ci) => {
      const r = extractCol(d, col, fold); if (!r) return;
      const v = fold(r.value), rl = col.rules[r.rule], lb = rl && !rl.pos ? fold(baseLabel(rl.label) || rl.label) : "";
      const cand = st.view.cells.map((c, i) => [c, i]).filter(([c]) => { const f = fold(c.s); return f === v || (v.length > 3 && (v.startsWith(f) || f.endsWith(v) || f.includes(v))); });
      // cùng giá trị xuất hiện nhiều chỗ: ưu tiên ô nằm cùng dòng với nhãn
      const pick = cand.find(([c]) => lb && fold(d.lines[c.li].text).includes(lb)) || cand[0], i = pick ? pick[1] : -1;
      if (i >= 0 && !hits.has(i)) hits.set(i, ci);
    });
    $("txOv").querySelectorAll(".tx-cell").forEach((b) => {
      const ci = hits.get(+b.dataset.i), on = ci !== undefined;
      b.classList.toggle("on", on); b.dataset.n = on ? ci + 1 : ""; b.style.setProperty("--c", on ? colorOf(ci) : "");
    });
  }
  const zoomTo = (z) => { st.view.zoom = Math.min(3, Math.max(0.5, Math.round(z * 100) / 100)); draw(); };
  $("txZi").addEventListener("click", () => zoomTo(st.view.zoom + 0.25));
  $("txZo").addEventListener("click", () => zoomTo(st.view.zoom - 0.25));
  $("txZf").addEventListener("click", () => zoomTo(1));
  $("txPage").addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomTo(st.view.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => st.view.page && draw(), 200); }).observe($("txPage"));
  $("txFile").addEventListener("change", () => { st.view.fi = +$("txFile").value; st.view.pn = 1; show(); });
  $("txPp").addEventListener("click", () => { if (st.view.pn > 1) { st.view.pn--; show(); } });
  $("txPx").addEventListener("click", () => { if (st.view.pn < (st.view.n || 1)) { st.view.pn++; show(); } });

  /* suy ra luật từ ô vừa bấm: nhãn cùng ô / ô bên trái / dòng phía trên; không có nhãn thì lấy theo vị trí */
  function inferRule(li, k) {
    const d = st.view.data, line = d.lines[li], cell = tidy(line.cells[k].s);
    const ok = (rule) => { const h = findByLabel(d.text, rule, fold); return h && fold(h.value) === fold(rule._v); };
    const tryLabels = (raw, idx, v, colon) => {
      for (const lb of [baseLabel(raw), tidy(raw)]) {
        if (!labelish(lb)) continue;
        for (const c of colon ? [false, true] : [false]) {
          const r = { label: lb, idx, _v: v, colon: c || undefined };
          if (ok(r)) return { label: lb, idx, value: v, colon: c || undefined };
        }
      }
      return null;
    };
    const m = /^(.{2,70}?)\s*[:：]\s*(.+)$/.exec(cell);
    if (m) { const r = tryLabels(m[1], 0, tidy(m[2]), true); if (r) return r; }
    // nhãn ở ô bên trái (phần tiếng Anh trong ngoặc có thể nằm ở ô riêng → thử cả vị trí ô nhỏ hơn)
    for (let j = k - 1; j >= 0 && k - j <= 5; j--) for (let idx = k - j - 1; idx >= 0; idx--) { const r = tryLabels(line.cells[j].s, idx, cell); if (r) return r; }
    // nhãn nằm ở dòng ngay trên
    if (li > 0) for (const c of d.lines[li - 1].cells) { const r = tryLabels(c.s, 0, cell); if (r) return r; }
    const c = line.cells[k], W = d.W, H = d.H;
    return { pos: { x0: Math.max(0, c.x0 / W - 0.004), x1: Math.min(1, c.x1 / W + 0.004), y0: Math.max(0, 1 - (c.y + c.h * 1.1) / H), y1: Math.min(1, 1 - (c.y - c.h * 0.3) / H) }, value: cell };
  }
  const ruleName = (r) => r.pos ? "📍 Vị trí trên trang" : (r.idx ? `ô ${r.idx + 1} sau "${r.label}"` : r.label + (r.colon ? ":" : ""));
  const sameRule = (a, b) => (a.pos && b.pos) ? JSON.stringify(a.pos) === JSON.stringify(b.pos) : !a.pos && !b.pos && fold(a.label) === fold(b.label) && (a.idx || 0) === (b.idx || 0) && !a.colon === !b.colon;

  $("txOv").addEventListener("click", (e) => {
    const b = e.target.closest(".tx-cell"); if (!b) return;
    const c = st.view.cells[+b.dataset.i]; if (!c) return;
    const inf = inferRule(c.li, c.k), rule = inf.pos ? { pos: inf.pos } : { label: inf.label, idx: inf.idx, ...(inf.colon ? { colon: true } : {}) };
    // bấm lại ô đang được lấy → bỏ luật đó
    for (let ci = 0; ci < st.cols.length; ci++) {
      const ri = st.cols[ci].rules.findIndex((r) => sameRule(r, rule));
      if (ri >= 0 && b.classList.contains("on")) { st.cols[ci].rules.splice(ri, 1); if (!st.cols[ci].rules.length) st.cols.splice(ci, 1); st.active = -1; return changed(); }
    }
    if (st.active >= 0 && st.cols[st.active]) {
      const col = st.cols[st.active];
      if (!col.rules.some((r) => sameRule(r, rule))) col.rules.push(rule);
    } else {
      const name = inf.pos ? `Cột ${st.cols.length + 1}` : (inf.idx ? `${inf.label} (${inf.idx + 1})` : inf.label);
      st.cols.push({ name: name.charAt(0).toUpperCase() + name.slice(1), rules: [rule], more: 0 });
    }
    changed();
    if (inf.pos) status(`Thông tin "${inf.value.slice(0, 40)}" không có nhãn đi kèm nên app lấy theo vị trí trên trang: chỉ đúng với các file cùng bố cục.`);
  });

  /* ---------- danh sách cột ---------- */
  function renderCols() {
    $("txColN").textContent = st.cols.length ? `${st.cols.length} cột` : "";
    $("txCols").innerHTML = st.cols.length ? st.cols.map((c, i) => `
      <div class="tx-col${st.active === i ? " act" : ""}" data-ci="${i}" style="--c:${colorOf(i)}">
        <div class="tx-ch"><span class="tx-n">${i + 1}</span><input type="text" data-name="${i}" value="${esc(c.name)}" aria-label="Tên cột ${i + 1}" spellcheck="false">
          <button class="tx-ib" type="button" data-up="${i}" title="Lên"${i ? "" : " disabled"}>↑</button><button class="tx-ib" type="button" data-dn="${i}" title="Xuống"${i < st.cols.length - 1 ? "" : " disabled"}>↓</button><button class="tx-ib" type="button" data-rm="${i}" title="Xóa cột">×</button></div>
        <div class="tx-rules">${c.rules.map((r, j) => `<span class="tx-rule" title="${esc(ruleName(r))}"><span>${esc(ruleName(r))}</span><button type="button" data-rr="${i}:${j}" aria-label="Bỏ nhãn">×</button></span>`).join("")}</div>
        <div class="tx-add"><input type="text" data-addl="${i}" placeholder="+ nhãn khác (mẫu khác), Enter" spellcheck="false">
          <select data-more="${i}" title="Nội dung dài bị xuống dòng"><option value="0">1 dòng</option><option value="1">+1 dòng dưới</option><option value="2">+2 dòng dưới</option><option value="3">+3 dòng dưới</option></select></div>
      </div>`).join("") : `<div class="tx-empty">Chưa có cột nào. Bấm vào thông tin trên trang bên trái, hoặc chọn một bộ cột đã lưu.</div>`;
    st.cols.forEach((c, i) => { const s = $("txCols").querySelector(`[data-more="${i}"]`); if (s) s.value = String(c.more || 0); });
    const a = st.cols[st.active];
    $("txActive").hidden = !a;
    if (a) { $("txActive").style.setProperty("--c", colorOf(st.active)); $("txActive").innerHTML = `Đang thêm nhãn cho cột <b>${esc(a.name)}</b>: mở file mẫu khác rồi bấm vào ô tương ứng. <button class="tx-ib" type="button" id="txUnact">Xong</button>`; }
  }
  function changed() { renderCols(); mark(); preview(); lock(false); }
  $("txCols").addEventListener("click", (e) => {
    const t = e.target, g = (k) => t.closest(`[data-${k}]`)?.dataset[k];
    let v;
    if ((v = g("rm")) !== undefined) { st.cols.splice(+v, 1); st.active = -1; return changed(); }
    if ((v = g("up")) !== undefined) { const i = +v; [st.cols[i - 1], st.cols[i]] = [st.cols[i], st.cols[i - 1]]; st.active = -1; return changed(); }
    if ((v = g("dn")) !== undefined) { const i = +v; [st.cols[i + 1], st.cols[i]] = [st.cols[i], st.cols[i + 1]]; st.active = -1; return changed(); }
    if ((v = g("rr")) !== undefined) { const [i, j] = v.split(":").map(Number); st.cols[i].rules.splice(j, 1); if (!st.cols[i].rules.length) { st.cols.splice(i, 1); st.active = -1; } return changed(); }
    if (t.closest("input,select,button")) return;
    const ci = t.closest("[data-ci]"); if (ci) { st.active = st.active === +ci.dataset.ci ? -1 : +ci.dataset.ci; renderCols(); }
  });
  $("txCols").addEventListener("input", (e) => { const n = e.target.dataset.name; if (n !== undefined) { st.cols[+n].name = e.target.value; previewSoon(); } });
  $("txCols").addEventListener("change", (e) => { const m = e.target.dataset.more; if (m !== undefined) { st.cols[+m].more = +e.target.value; changed(); } });
  $("txCols").addEventListener("keydown", (e) => {
    const a = e.target.dataset.addl; if (a === undefined || e.key !== "Enter") return;
    e.preventDefault(); const lb = tidy(e.target.value.replace(/[:：]+\s*$/, "")); if (lb.length < 2) return;
    const col = st.cols[+a]; if (!col.rules.some((r) => !r.pos && fold(r.label) === fold(lb))) col.rules.push({ label: lb, idx: 0 });
    changed(); const inp = $("txCols").querySelector(`[data-addl="${a}"]`); if (inp) inp.focus();
  });
  $("txActive").addEventListener("click", (e) => { if (e.target.id === "txUnact") { st.active = -1; renderCols(); } });
  $("txNew").addEventListener("click", () => {
    const lb = prompt("Gõ nhãn in trên giấy, ngay trước thông tin cần lấy (VD: Nội dung, Số hóa đơn, Họ và tên).\nCó thể gõ nhiều nhãn cách nhau bằng dấu ; cho nhiều mẫu khác nhau.");
    if (!lb) return;
    const rules = lb.split(/[;|]/).map((x) => tidy(x.replace(/[:：]+\s*$/, ""))).filter((x) => x.length >= 2).map((label) => ({ label, idx: 0 }));
    if (!rules.length) return;
    st.cols.push({ name: baseLabel(rules[0].label) || rules[0].label, rules, more: 0 }); changed();
  });

  /* ---------- bộ cột đã lưu ---------- */
  const loadSets = () => { try { return JSON.parse(localStorage.getItem(LS_SETS) || "[]"); } catch { return []; } };
  const saveSets = (a) => { try { localStorage.setItem(LS_SETS, JSON.stringify(a)); } catch {} };
  function renderSets(sel = "") {
    const sets = loadSets();
    $("txSets").innerHTML = `<option value="">${sets.length ? "Bộ cột đã lưu…" : "Chưa lưu bộ cột nào"}</option>` + sets.map((s, i) => `<option value="${i}">${esc(s.name)} (${s.cols.length} cột)</option>`).join("");
    $("txSets").value = sel; $("txDel").hidden = sel === "";
  }
  $("txSets").addEventListener("change", () => {
    const v = $("txSets").value; $("txDel").hidden = v === ""; if (v === "") return;
    const s = loadSets()[+v]; if (!s) return;
    st.cols = JSON.parse(JSON.stringify(s.cols)); if (s.mode) $("txMode").value = s.mode; st.active = -1; changed();
    status(`Đã dùng bộ cột "${s.name}".`);
  });
  $("txSave").addEventListener("click", () => {
    if (!st.cols.length) { status("Chưa có cột nào để lưu.", true); return; }
    const sets = loadSets(), cur = $("txSets").value !== "" ? sets[+$("txSets").value] : null;
    const name = prompt("Tên bộ cột (VD: Phí ngân hàng ACB, Phiếu lương T12):", cur ? cur.name : ""); if (!name) return;
    const i = sets.findIndex((s) => s.name.toLowerCase() === name.trim().toLowerCase());
    const item = { name: name.trim(), cols: st.cols.map((c) => ({ name: c.name, rules: c.rules, more: c.more || 0 })), mode: $("txMode").value };
    if (i >= 0) sets[i] = item; else sets.push(item);
    saveSets(sets); renderSets(String(i >= 0 ? i : sets.length - 1)); status(`Đã lưu bộ cột "${item.name}". Lần sau chỉ cần thả file vào và chọn bộ này.`);
  });
  $("txDel").addEventListener("click", () => {
    const v = $("txSets").value; if (v === "") return;
    const sets = loadSets(); if (!confirm(`Xóa bộ cột "${sets[+v].name}"?`)) return;
    sets.splice(+v, 1); saveSets(sets); renderSets();
  });
  renderSets();
  $("txMode").addEventListener("change", () => preview());

  /* ---------- xem trước ---------- */
  let pvTimer;
  const previewSoon = () => { clearTimeout(pvTimer); pvTimer = setTimeout(preview, 250); };
  async function preview() {
    if (!st.files.length) return;
    if (!st.cols.length) { $("txPrev").innerHTML = `<div class="tx-empty">Chọn cột xong, bảng xem trước của vài file đầu sẽ hiện ở đây.</div>`; return; }
    const rows = [], byPage = $("txMode").value === "page";
    for (let fi = 0; fi < Math.min(st.files.length, 6) && rows.length < 8; fi++) {
      try {
        const first = await pageData(fi, 1); const n = Math.min(first.n, byPage ? 3 : 4);
        const pages = [first]; for (let p = 2; p <= n; p++) pages.push(await pageData(fi, p));
        if (byPage) pages.forEach((pg, k) => rows.push(rowOf([pg], fi, k + 1)));
        else rows.push(rowOf(pages, fi, 1));
      } catch { rows.push({ fi, trang: "", vals: st.cols.map(() => ""), err: "Không mở được" }); }
    }
    $("txPrev").innerHTML = table(rows.slice(0, 8), byPage);
  }
  /* 1 dòng kết quả từ các trang: mỗi cột lấy ở trang đầu tiên tìm thấy */
  function rowOf(pages, fi, trang) {
    const vals = st.cols.map((col) => { for (const pg of pages) { if (pg.scan && !pg.ocr) continue; const r = extractCol(pg, col, fold); if (r) return r.value; } return ""; });
    return { fi, trang, vals, scan: pages.some((p) => p.scan) };
  }
  function table(rows, byPage) {
    const head = `<tr><th>#</th>${st.cols.map((c, i) => `<th style="color:${colorOf(i)}">${esc(c.name || "Cột " + (i + 1))}</th>`).join("")}<th>File</th>${byPage ? "<th>Trang</th>" : ""}</tr>`;
    const body = rows.map((r, i) => `<tr><td>${i + 1}</td>${r.vals.map((v) => v ? `<td${asNumber(v) !== null ? ' class="num"' : ""}>${esc(v)}</td>` : `<td class="miss">${r.err ? esc(r.err) : r.scan ? "(scan)" : "—"}</td>`).join("")}<td>${esc(st.files[r.fi].name)}</td>${byPage ? `<td>${r.trang}</td>` : ""}</tr>`).join("");
    return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }

  /* ---------- chạy ---------- */
  function lock(on) {
    st.running = on;
    $("txTest").disabled = $("txRun").disabled = on || !st.files.length || !st.cols.length;
    $("txDl").disabled = on || !st.xlsx; $("txStop").hidden = !on; $("txInput").disabled = on;
  }
  $("txStop").addEventListener("click", () => { st.stop = true; });
  $("txTest").addEventListener("click", () => run(10));
  $("txRun").addEventListener("click", () => run(0));
  async function run(limit) {
    if (st.running || !st.files.length || !st.cols.length) return;
    if (!(await D.trialAllow(KIND, status))) return;
    const left = D.trialLeft(KIND);
    let max = limit || st.files.length; if (left !== Infinity) max = Math.min(max, left);
    const byPage = $("txMode").value === "page";
    st.stop = false; st.rows = []; st.xlsx = null; lock(true); $("txBarP").style.width = "0%";
    const t0 = Date.now(), rows = [], bad = [];
    let ws = null, scans = 0;
    try {
      for (let fi = 0; fi < Math.min(st.files.length, max) && !st.stop; fi++) {
        if (!st.files[fi].bytes.length) { bad.push(st.files[fi].name + " (file rỗng)"); continue; }
        let task;
        try {
          task = D.pdfjsLib.getDocument({ data: st.files[fi].bytes.slice() });
          const pdf = await task.promise, pages = [];
          for (let p = 1; p <= pdf.numPages && !st.stop; p++) {
            const page = await pdf.getPage(p), vp = page.getViewport({ scale: 1 });
            const r = await readCells(page); let pg = { text: r.text, lines: r.lines, W: vp.width, H: vp.height };
            if (D.isImagePage(r.text)) {
              ws = ws || await D.getOcrWorkers();
              status(`Đang đọc file scan ${fi + 1}/${Math.min(st.files.length, max)}, trang ${p}…`);
              pg = { text: await D.ocrPage(ws[0], page, true), lines: [], W: vp.width, H: vp.height, ocr: true }; scans++;
            }
            page.cleanup();
            if (byPage) { const row = rowOf([pg], fi, p); if (row.vals.some(Boolean)) rows.push(row); }
            else {
              pages.push(pg);
              // đủ hết các cột rồi thì thôi đọc tiếp (file nhiều trang)
              if (rowOf(pages, fi, 1).vals.every(Boolean)) break;
            }
          }
          if (!byPage) rows.push(rowOf(pages, fi, pdf.numPages > 1 ? `1-${pdf.numPages}` : "1"));
        } catch (e) { bad.push(`${st.files[fi].name} (${/password/i.test(e && e.name + e.message) ? "có mật khẩu" : "file hỏng"})`); }
        finally { if (task) try { await task.destroy(); } catch {} }
        $("txBarP").style.width = Math.round(100 * (fi + 1) / Math.min(st.files.length, max)) + "%";
        if (fi % 5 === 4) { status(`Đang đọc ${fi + 1}/${Math.min(st.files.length, max)} file (${Math.round((Date.now() - t0) / 1000)}s)…`); await new Promise((r) => setTimeout(r)); }
      }
      st.rows = rows;
      // cột toàn số tiền → ghi dạng số trong Excel để cộng được
      const types = st.cols.map((_, ci) => {
        const vs = rows.map((r) => r.vals[ci]).filter(Boolean);
        // số tiền có dấu phân cách nghìn ("3,400,000"); số hóa đơn/mã số ("58850495", "0310555153") vẫn để dạng chữ
        return vs.length && vs.every((v) => asNumber(v) !== null) && vs.filter((v) => /\d[.,]\d/.test(v)).length >= vs.length / 2 ? "money" : "text";
      });
      const missing = (r) => st.cols.filter((_, ci) => !r.vals[ci]).map((c) => c.name);
      const sheets = [{ name: "Dữ liệu", cols: [{ header: "STT", width: 6, type: "int" },
        ...st.cols.map((c, ci) => ({ header: c.name || "Cột " + (ci + 1), width: Math.min(60, Math.max(12, ...rows.slice(0, 200).map((r) => (r.vals[ci] || "").length + 2), (c.name || "").length + 2)), type: types[ci] })),
        { header: "File gốc", width: 34 }, { header: "Trang", width: 8, type: "text" }, { header: "Ghi chú", width: 30 }],
        rows: rows.map((r, i) => [i + 1, ...r.vals.map((v, ci) => types[ci] === "money" ? asNumber(v) : v), st.files[r.fi].name, String(r.trang),
          [missing(r).length ? "Không thấy: " + missing(r).join(", ") : "", r.scan ? "file scan, nên kiểm tra" : ""].filter(Boolean).join("; ")]),
        totals: types.map((t, ci) => (t === "money" ? ci + 1 : -1)).filter((x) => x >= 0) }];
      if (bad.length) sheets.push({ name: "File lỗi", cols: [{ header: "File bị bỏ qua", width: 70 }], rows: bad.map((b) => [b]) });
      st.xlsx = new Blob([await D.buildXlsx(sheets)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      D.trialUse(KIND, Math.min(st.files.length, max));
      $("txOut").hidden = false; $("txRes").innerHTML = table(rows.slice(0, 300), byPage) + (rows.length > 300 ? `<p class="tx-hint" style="padding:8px">… và ${rows.length - 300} dòng nữa trong file Excel.</p>` : "");
      const miss = rows.filter((r) => r.vals.some((v) => !v)).length;
      $("txBarP").style.width = "100%";
      status(`${st.stop ? "Đã dừng. " : ""}Xong ${rows.length} dòng${limit ? " (chạy thử)" : left !== Infinity && max < st.files.length ? " (đã hết lượt dùng thử, kích hoạt bản quyền để chạy hết)" : ""}.`
        + (miss ? ` ${miss} dòng thiếu thông tin (ô đỏ): thêm nhãn khác cho cột đó rồi chạy lại.` : "")
        + (bad.length ? ` Bỏ qua ${bad.length} file lỗi.` : "") + (scans ? ` Có ${scans} trang scan, nên kiểm tra lại.` : "") + ` Bấm "Tải file Excel" để lưu.`);
    } catch (err) { console.error(err); status("Lỗi khi xử lý: " + (err && err.message ? err.message : err), true); }
    lock(false);
  }
  $("txDl").addEventListener("click", () => {
    if (!st.xlsx) return;
    const d = new Date(), nm = `TrichXuat_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.xlsx`;
    D.offerSave(nm, st.xlsx);
  });

  /* ---------- thả file ---------- */
  const drop = $("txDrop"), inp = $("txInput");
  drop.addEventListener("click", () => !st.running && inp.click());
  drop.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !st.running) { e.preventDefault(); inp.click(); } });
  inp.addEventListener("change", () => { if (inp.files.length) pick(inp.files); inp.value = ""; });
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => { if (!st.running && e.dataTransfer.files.length) pick(e.dataTransfer.files); });
  renderCols();
  return { pick };
}
