/* =====================================================================
   Sửa PDF: thêm chữ, tẩy trắng, tô sáng, gạch chân/gạch bỏ, khung, elip,
   mũi tên, vẽ tay, ảnh, chữ ký, con dấu; thêm/xóa/xoay/sắp xếp trang.
   Mọi xử lý trên máy người dùng. Lưu: mỗi trang có chỉnh sửa được phủ 1 lớp ảnh nét cao.
   ===================================================================== */
import { pageTextLines, ocrTextLines } from "./layout.mjs";
const I = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TOOLS = [
  ["select", "Chọn", '<path d="M5 3l14 8-6 2-3 6z"/>'],
  ["edit", "Sửa chữ", '<path d="M4 7V5h10v2M9 5v12M6.5 17h5"/><path d="M14.5 19.5l.6-2.6 4.6-4.6a1.4 1.4 0 0 1 2 2l-4.6 4.6z"/>'],
  ["find", "Tìm & thay", '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20"/>'],
  ["text", "Thêm chữ", '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'],
  ["white", "Tẩy trắng", '<path d="M4 16l9-9 7 7-5 5H8z"/><path d="M9 12l6 6M4 21h16"/>'],
  ["hl", "Tô sáng", '<path d="M14 4l6 6-9 9H5v-6z"/><path d="M4 21h8"/>'],
  ["ul", "Gạch chân", '<path d="M7 4v6a5 5 0 0 0 10 0V4M5 20h14"/>'],
  ["st", "Gạch bỏ", '<path d="M16 6a4 3 0 0 0-8 1c0 4 8 3 8 7a4 3 0 0 1-8 1M4 12h16"/>'],
  ["rect", "Khung", '<rect x="4" y="6" width="16" height="12" rx="1.5"/>'],
  ["ell", "Elip", '<ellipse cx="12" cy="12" rx="8.5" ry="6"/>'],
  ["arrow", "Mũi tên", '<path d="M5 19L19 5M10 5h9v9"/>'],
  ["ink", "Vẽ tay", '<path d="M3 17c3-4 5-9 8-9s1 8 4 8 3-4 6-5"/>'],
  ["img", "Ảnh", '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 16l-5-5-8 8"/>'],
  ["sign", "Chữ ký", '<path d="M3 17c2-1 3-6 5-6s0 6 2 6 3-4 5-4 1 3 3 3 2-1 3-1M3 21h18"/>'],
  ["stamp", "Con dấu", '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>'],
];
const STICKY = new Set(["white", "hl", "ul", "st", "ink"]);   // vẽ xong vẫn giữ công cụ
const DEF = {
  text: { color: "#111111", size: 12, font: "serif" }, white: { color: "#ffffff" }, hl: { color: "#ffe14d" },
  ul: { color: "#e53935", sw: 1.5 }, st: { color: "#e53935", sw: 1.5 }, rect: { color: "#e53935", sw: 2 }, ell: { color: "#e53935", sw: 2 },
  arrow: { color: "#e53935", sw: 2 }, ink: { color: "#1e63d6", sw: 2 },
};
const SWATCH = ["#111111", "#e53935", "#1e63d6", "#1d8a5b", "#f39c12", "#ffe14d", "#ffffff"];
const FONTS = { serif: '"Times New Roman", "Noto Serif", serif', sans: 'Arial, "Helvetica Neue", sans-serif' };
const SIG_LS = "tachpdf_chuky", SEAL_LS = "tachpdf_condau";

const CSS = `
main:has(#viewSua:not([hidden]) #suWork:not([hidden])){max-width:min(1800px,100%);padding-left:16px;padding-right:16px}
#suPick.compact .drop{display:none}
#suPick.compact{padding:10px 16px}
.suwrap{display:grid;gap:10px}
.suwrap.sufs{position:fixed;inset:0;z-index:55;background:var(--paper);padding:8px 10px;overflow:auto;align-content:start}
.suwrap.sufs .sumain,.suwrap.sufs .suthumbs{height:calc(100vh - 150px)}
body:has(.suwrap.sufs){overflow:hidden}
.subar{position:sticky;top:0;z-index:6;background:var(--sheet);border:1px solid var(--line);border-radius:12px;padding:6px;display:flex;flex-wrap:wrap;gap:2px;align-items:stretch}
@media (max-width:900px){.subar{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}}
.subar button.t{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:58px;padding:6px 4px;border:none;background:none;border-radius:9px;color:var(--ink);font:500 11.5px var(--font-body);cursor:pointer;white-space:nowrap}
.subar button.t:hover{background:var(--paper)}.subar button.t.on{background:#1f2937;color:#fff}
.subar .sep{width:1px;background:var(--line);margin:4px 4px}
.suprops{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;min-height:36px;padding:4px 4px;font-size:13.5px}
.suprops .sw{width:22px;height:22px;border-radius:50%;border:1px solid #bbb;cursor:pointer;padding:0}.suprops .sw.on{outline:2px solid #1e63d6;outline-offset:2px}
.suprops select,.suprops input[type=number]{padding:4px 6px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--ink);font:inherit}
.suprops .bt{min-width:32px;padding:4px 8px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--ink);cursor:pointer;font:inherit}.suprops .bt.on{background:#1f2937;color:#fff}
.subody{display:grid;grid-template-columns:minmax(0,1fr) 160px;gap:10px}
.sumain{height:calc(100vh - 210px);min-height:420px;overflow:auto;background:#e9ecf1;border-radius:12px;border:1px solid var(--line);padding:16px 0;position:relative}
[data-theme="dark"] .sumain{background:#2a2f37}
.supage{position:relative;margin:0 auto 18px;background:#fff;box-shadow:0 1px 5px rgba(0,0,0,.2)}
.supage canvas{position:absolute;inset:0;width:100%;height:100%}
.suov{position:absolute;inset:0}
.suov.draw{cursor:crosshair;touch-action:none}.suov.textmode{touch-action:none}.suo{touch-action:none}.suov.textmode{cursor:text}
.suo{position:absolute;box-sizing:border-box}
.suo.sel{outline:1.5px dashed #1e63d6;outline-offset:1px}
.suo .h{position:absolute;right:-7px;bottom:-7px;width:12px;height:12px;background:#1e63d6;border:2px solid #fff;border-radius:50%;cursor:nwse-resize;display:none}
.suo.sel .h{display:block}
.suo.tx{white-space:pre-wrap;word-break:break-word;line-height:1.25;outline-offset:2px;min-height:1em}
.suo.tx[contenteditable=true]{outline:1.5px solid #1e63d6;cursor:text}
.suo svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.suo img{width:100%;height:100%;display:block;pointer-events:none}
.suov.selmode .suo{cursor:move}
.suov:not(.selmode) .suo{pointer-events:none}
.suln{position:absolute;border:1px dashed rgba(30,99,214,.45);border-radius:2px;cursor:text;background:rgba(30,99,214,.04)}
.suln:hover{background:rgba(30,99,214,.14);border-style:solid}
.sufind{position:absolute;background:rgba(255,152,0,.35);outline:2px solid #ff9800;border-radius:2px;pointer-events:none}
.suov.editmode{cursor:text}
.subatch label{display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-size:14px}
.supnum{position:absolute;left:-2px;top:-17px;font-size:11px;color:#6b7280}
.suthumbs{height:calc(100vh - 210px);min-height:420px;overflow:auto;display:grid;gap:10px;align-content:start;padding:2px}
.suth{position:relative;border:2px solid transparent;border-radius:8px;padding:4px;background:var(--paper);cursor:pointer}
.suth.cur{border-color:#1e63d6}
.suth canvas{display:block;width:100%;background:#fff;box-shadow:0 0 0 1px var(--line)}
.suth .n{text-align:center;font-size:11.5px;color:var(--muted)}
.suth .ops{display:flex;justify-content:center;gap:2px;flex-wrap:wrap;margin-top:3px}
.suth .ops button{border:1px solid var(--line);background:var(--sheet);color:var(--ink);border-radius:6px;font-size:12px;padding:1px 5px;cursor:pointer}
.suzoom{display:flex;gap:6px;align-items:center;margin-left:auto}
.suzoom b{min-width:48px;text-align:center;font-size:13px}
.sumodal{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:14px}
.subox{background:var(--sheet);color:var(--ink);border-radius:14px;padding:16px;max-width:560px;width:100%}
.subox h3{margin:0 0 10px}
.supad{width:100%;height:200px;background:#fff;border:1px dashed #9aa4b2;border-radius:10px;touch-action:none;display:block}
.susigs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.susigs button{border:1px solid var(--line);border-radius:8px;background:#fff;padding:4px;cursor:pointer;position:relative}
.susigs img{height:46px;display:block}
.susigs .x{position:absolute;top:-8px;right:-8px;border-radius:50%;width:20px;height:20px;padding:0;background:#e53935;color:#fff;border:none;font-size:13px;line-height:20px}
@media (max-width:900px){.subody{grid-template-columns:1fr}.suthumbs{display:none}.subody.showth .suthumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));height:auto;max-height:40vh}.sumain{height:70vh}}
`;

/* vẽ một trang chỉnh sửa lên canvas (dùng khi lưu) — toạ độ pt, gốc trên-trái */
function wrapText(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split("\n")) {
    const words = para.split(/(\s+)/); let line = "";
    for (const w of words) {
      const t = line + w;
      if (ctx.measureText(t).width > maxW && line.trim()) { out.push(line.replace(/\s+$/, "")); line = w.replace(/^\s+/, ""); }
      else line = t;
      while (ctx.measureText(line).width > maxW && line.length > 1) {   // từ quá dài: cắt theo ký tự
        let k = line.length - 1; while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--;
        out.push(line.slice(0, k)); line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out;
}
async function loadImg(src) { const im = new Image(); im.src = src; await im.decode(); return im; }
async function paintObjs(ctx, objs, imgs) {
  for (const o of objs) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = o.color || "#000"; ctx.lineWidth = o.sw || 1; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (o.t === "text") {
      ctx.font = `${o.i ? "italic " : ""}${o.b ? "bold " : ""}${o.size}px ${FONTS[o.font] || FONTS.serif}`; ctx.textBaseline = "alphabetic";
      const lines = wrapText(ctx, o.text, o.w), lh = o.size * 1.25;
      lines.forEach((l, k) => ctx.fillText(l, o.x, o.y + k * lh + (lh - o.size) / 2 + o.size * 0.86));
    } else if (o.t === "white" || o.t === "hl") { /* vẽ dạng hình vector khi lưu, không vào lớp ảnh */ }
    else if (o.t === "ul") { ctx.beginPath(); ctx.moveTo(o.x, o.y + o.h); ctx.lineTo(o.x + o.w, o.y + o.h); ctx.stroke(); }
    else if (o.t === "st") { ctx.beginPath(); ctx.moveTo(o.x, o.y + o.h / 2); ctx.lineTo(o.x + o.w, o.y + o.h / 2); ctx.stroke(); }
    else if (o.t === "rect") ctx.strokeRect(o.x, o.y, o.w, o.h);
    else if (o.t === "ell") { ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.abs(o.w / 2), Math.abs(o.h / 2), 0, 0, 7); ctx.stroke(); }
    else if (o.t === "arrow") {
      const [x1, y1, x2, y2] = o.p, a = Math.atan2(y2 - y1, x2 - x1), L = 6 + o.sw * 3;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - L * Math.cos(a - 0.45), y2 - L * Math.sin(a - 0.45)); ctx.moveTo(x2, y2); ctx.lineTo(x2 - L * Math.cos(a + 0.45), y2 - L * Math.sin(a + 0.45)); ctx.stroke();
    } else if (o.t === "ink") { ctx.beginPath(); o.p.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    else if (o.t === "img") ctx.drawImage(await loadImg(imgs.get(o.img)), o.x, o.y, o.w, o.h);
    ctx.restore();
  }
}
const bboxOf = (o) => {
  if (o.t === "arrow" || o.t === "ink") {
    const xs = [], ys = []; (o.t === "arrow" ? [[o.p[0], o.p[1]], [o.p[2], o.p[3]]] : o.p).forEach(([x, y]) => { xs.push(x); ys.push(y); });
    const pad = (o.sw || 2) * 2 + (o.t === "arrow" ? 6 : 0), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
    return { x: x0, y: y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
  }
  return { x: o.x, y: o.y, w: o.w, h: o.h || 0 };
};

export function initSua(D) {
  const { $ } = D;
  if (!document.getElementById("suCss")) { const s = document.createElement("style"); s.id = "suCss"; s.textContent = CSS; document.head.appendChild(s); }
  $("viewSua").innerHTML = `
<section class="panel" aria-label="Sửa PDF" id="suPick">
  <div class="drop" id="suDrop" tabindex="0" role="button">
    <strong>Kéo thả file PDF cần sửa vào đây, hoặc bấm để chọn</strong>
    <small>Thêm chữ, tẩy trắng, tô sáng, gạch chân, vẽ, chèn ảnh, chữ ký, con dấu; thêm, xóa, xoay, sắp xếp trang. File được sửa ngay trên máy bạn.</small>
    <span class="file" id="suName"></span>
    <input type="file" id="suInput" accept="application/pdf,.pdf" hidden>
  </div>
  <div class="status" id="suStatus" role="status">Chưa chọn file.</div>
</section>
<section class="suwrap" id="suWork" hidden>
  <div class="subar" id="suBar" role="toolbar" aria-label="Công cụ sửa">
    ${TOOLS.map(([k, n, d]) => `<button class="t${k === "select" ? " on" : ""}" type="button" data-tool="${k}" title="${n}">${I(d)}<span>${n}</span></button>`).join("")}
    <span class="sep"></span>
    <button class="t" type="button" id="suUndo" title="Hoàn tác (Ctrl+Z)">${I('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}<span>Hoàn tác</span></button>
    <button class="t" type="button" id="suRedo" title="Làm lại (Ctrl+Y)">${I('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>')}<span>Làm lại</span></button>
    <span class="sep"></span>
    <button class="t" type="button" id="suFs" title="Toàn màn hình (Esc để thoát)">${I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}<span>Toàn màn hình</span></button>
    <button class="t" type="button" id="suBatch" title="Áp các chỉnh sửa này cho nhiều file PDF khác">${I('<rect x="7" y="3" width="12" height="15" rx="1.5"/><path d="M4 7v13h11"/><path d="M10 9l2 2 4-4"/>')}<span>Hàng loạt</span></button>
    <button class="t" type="button" id="suSave" style="color:#c0392b" title="Lưu file PDF đã sửa">${I('<path d="M12 4v11m-4-4 4 4 4-4"/><path d="M5 20h14"/>')}<span>Lưu PDF</span></button>
  </div>
  <div class="suprops" id="suProps"></div>
  <div class="subody" id="suBody">
    <div class="sumain" id="suMain"></div>
    <div class="suthumbs" id="suThumbs" aria-label="Danh sách trang"></div>
  </div>
  <input type="file" id="suImgIn" accept="image/*" hidden>
  <div class="status" id="suStatus2" role="status"></div>
</section>`;
  const st = { lines: new Map(), find: { q: "", r: "", cs: false, hits: [] }, file: null, bytes: null, pdf: null, task: null, pages: [], zoom: 1, tool: "select", sel: null, undo: [], redo: [], imgs: new Map(), cur: 0, dirty: false, gen: 0, opts: {} };
  for (const k in DEF) st.opts[k] = { ...DEF[k] };
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__su = st;   // để kiểm thử
  const status = (t, err) => { const el = st.pdf ? $("suStatus2") : $("suStatus"); el.textContent = t; el.className = "status" + (err ? " err" : ""); };
  let nid = 1; const newId = () => "o" + nid++;

  /* ---------- mở file ---------- */
  async function pick(f) {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { status("Hãy chọn file PDF.", true); return; }
    if (st.dirty && !confirm("Bỏ các chỉnh sửa của file hiện tại để mở file mới?")) return;
    if (!(await D.trialAllow("sua", status))) return;
    try {
      if (st.task) st.task.destroy();
      const bytes = new Uint8Array(await f.arrayBuffer());
      st.task = D.pdfjsLib.getDocument({ data: bytes.slice() }); const pdf = await st.task.promise;
      st.lines = new Map(); st.find.hits = [];
      st.file = f; st.bytes = bytes; st.pdf = pdf; st.pages = []; st.undo = []; st.redo = []; st.sel = null; st.dirty = false; st.imgs.clear();
      for (let i = 0; i < pdf.numPages; i++) { const pg = await pdf.getPage(i + 1), v = pg.getViewport({ scale: 1 }); st.pages.push({ src: i, w: v.width, h: v.height, rot: 0, base: pg.rotate || 0, objs: [] }); }
      $("suName").innerHTML = `${D.esc(f.name)} <span class="sz">· ${pdf.numPages} trang · ${D.fmtMB(f.size)}</span>`;
      $("suWork").hidden = false; fitWidth(); buildAll(); setTool("select");
      status(`Đã mở ${pdf.numPages} trang. Chọn công cụ ở thanh trên rồi thao tác trực tiếp trên trang. Bấm "Lưu PDF" khi xong.`);
      $("suPick").classList.add("compact");
      $("suStatus").innerHTML = `Đang sửa: <b>${D.esc(f.name)}</b> · ${pdf.numPages} trang <button class="btn sm" type="button" id="suOther" style="margin-left:8px">Mở file khác</button>`;
      $("suWork").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { console.error(e); status("Không mở được file PDF: " + (e.message || e), true); }
  }
  const drop = $("suDrop");
  drop.addEventListener("click", () => $("suInput").click());
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("suInput").click(); } });
  $("suInput").addEventListener("change", (e) => { pick(e.target.files[0]); e.target.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => pick(e.dataTransfer.files[0]));
  window.addEventListener("beforeunload", (e) => { if (st.dirty) { e.preventDefault(); e.returnValue = ""; } });

  $("suStatus").addEventListener("click", (e) => { if (e.target.id === "suOther") $("suInput").click(); });
  function setFs(on) {
    $("suWork").classList.toggle("sufs", on);
    $("suFs").querySelector("span").textContent = on ? "Thu nhỏ" : "Toàn màn hình";
    const keep = st.zoom; fitWidth(); if (Math.abs(keep - st.zoom) > 0.01) buildAll(); else renderProps();
  }
  $("suFs").addEventListener("click", () => setFs(!$("suWork").classList.contains("sufs")));

  /* ---------- trạng thái, hoàn tác ---------- */
  const snap = () => JSON.stringify(st.pages);
  function commit() { st.undo.push(snap()); if (st.undo.length > 80) st.undo.shift(); st.redo = []; st.dirty = true; }
  function restore(s) { st.pages = JSON.parse(s); st.sel = null; buildAll(); }
  $("suUndo").addEventListener("click", () => { if (!st.undo.length) return; st.redo.push(snap()); restore(st.undo.pop()); });
  $("suRedo").addEventListener("click", () => { if (!st.redo.length) return; st.undo.push(snap()); restore(st.redo.pop()); });
  const vdim = (p) => (p.rot % 180 ? [p.h, p.w] : [p.w, p.h]);

  /* ---------- công cụ & thuộc tính ---------- */
  function setTool(t) {
    if (t === "img") { $("suImgIn").click(); return; }
    if (t === "sign") { openSign(); return; }
    if (t === "stamp") { placeStamp(); return; }
    st.tool = t; $("suBar").querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    document.querySelectorAll(".suov").forEach((ov) => { ov.classList.toggle("selmode", t === "select"); ov.classList.toggle("draw", !["select", "text", "edit", "find"].includes(t)); ov.classList.toggle("textmode", t === "text"); ov.classList.toggle("editmode", t === "edit"); });
    if (t !== "select") select(null);
    showLineBoxes(); if (t !== "find") showFindHits([]);
    renderProps();
  }
  $("suBar").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool); });
  const selObj = () => (st.sel ? st.pages[st.sel.pi]?.objs.find((o) => o.id === st.sel.id) : null);
  function renderProps() {
    const o = selObj(), k = o ? o.t : st.tool, P = o || st.opts[k];
    const box = $("suProps"); let h = "";
    if (k === "find" && !o) {
      const F = st.find;
      box.innerHTML = `<label>Tìm <input type="text" id="suFq" value="${D.esc(F.q)}" placeholder="chữ cần tìm" style="width:170px;padding:5px 8px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--ink)"></label>
        <label>Thay bằng <input type="text" id="suFr" value="${D.esc(F.r)}" placeholder="chữ mới (để trống = xóa)" style="width:190px;padding:5px 8px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--ink)"></label>
        <label style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="suFcs"${F.cs ? " checked" : ""}> Phân biệt hoa/thường</label>
        <button class="bt" type="button" id="suFgo">Tìm</button><button class="bt" type="button" id="suFrep" style="font-weight:600">Thay tất cả</button>
        <span id="suFinfo" style="color:var(--muted);font-size:12.5px;flex:1 1 220px">${F.info || "Tìm trong toàn bộ file. Chỗ tìm thấy được tô cam, bấm Thay tất cả để thay."}</span>`;
      return;
    }
    const tips = { edit: "Các dòng chữ của trang có khung xanh nhạt. Bấm vào dòng cần sửa: chữ cũ được tẩy đi và hiện ô để gõ lại. File scan: app tự nhận dạng chữ (lần đầu hơi lâu).", select: "Bấm vào đối tượng để chọn, kéo để di chuyển, kéo chấm xanh để đổi cỡ. Bấm đúp vào chữ để sửa. Phím Delete để xóa.", text: "Bấm vào trang ở chỗ muốn thêm chữ rồi gõ.", white: "Kéo chuột phủ lên chỗ cần xóa. Muốn che thông tin nhạy cảm thật sự, dùng công cụ Che thông tin.", hl: "Kéo chuột qua dòng chữ cần tô sáng.", ul: "Kéo chuột dọc theo dòng chữ cần gạch chân.", st: "Kéo chuột dọc theo dòng chữ cần gạch bỏ.", rect: "Kéo chuột để vẽ khung.", ell: "Kéo chuột để vẽ elip.", arrow: "Kéo từ gốc tới đầu mũi tên.", ink: "Giữ chuột và vẽ tự do.", img: "Kéo để di chuyển, kéo chấm xanh để đổi cỡ." };
    if (P && P.color !== undefined && k !== "white" && k !== "img") h += `<span>Màu</span>${SWATCH.map((c) => `<button class="sw${(P.color || "").toLowerCase() === c ? " on" : ""}" type="button" data-color="${c}" style="background:${c}" aria-label="Màu ${c}"></button>`).join("")}<input type="color" data-color-in value="${P.color}" aria-label="Chọn màu khác" style="width:30px;height:26px;border:none;background:none;padding:0">`;
    if (k === "text") h += `<label>Cỡ <input type="number" min="5" max="96" step="0.5" data-size value="${P.size}" style="width:62px"></label><select data-font aria-label="Kiểu chữ"><option value="serif"${P.font === "serif" ? " selected" : ""}>Có chân (Times)</option><option value="sans"${P.font === "sans" ? " selected" : ""}>Không chân (Arial)</option></select><button class="bt${P.b ? " on" : ""}" type="button" data-b><b>B</b></button><button class="bt${P.i ? " on" : ""}" type="button" data-i><i>I</i></button>`;
    if (P && P.sw !== undefined) h += `<label>Nét <select data-sw>${[1, 1.5, 2, 3, 4, 6].map((v) => `<option${+P.sw === v ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
    if (o) h += `<button class="bt" type="button" data-dup>Nhân bản</button><button class="bt" type="button" data-del style="color:#c0392b">Xóa</button>`;
    h += `<span style="color:var(--muted);font-size:12.5px;flex:1 1 260px">${tips[k] || ""}</span>`;
    h += `<span class="suzoom"><button class="bt" type="button" data-z="-1" aria-label="Thu nhỏ">−</button><b>${Math.round(st.zoom * 100)}%</b><button class="bt" type="button" data-z="1" aria-label="Phóng to">+</button><button class="bt" type="button" data-z="0">Vừa khung</button><button class="bt" type="button" data-th style="display:none">Trang</button></span>`;
    box.innerHTML = h;
    if (matchMedia("(max-width:900px)").matches) box.querySelector("[data-th]").style.display = "";
  }
  function setProp(fn) {
    const o = selObj();
    if (o) { commit(); fn(o); redrawObj(st.sel.pi, o); } else if (st.opts[st.tool]) fn(st.opts[st.tool]);
    renderProps();
  }
  $("suProps").addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.id === "suFgo") { readFind(); doFind(); return; }
    if (t.id === "suFrep") { readFind(); doReplace(); return; }
    if (t.dataset.color) setProp((o) => (o.color = t.dataset.color));
    else if (t.hasAttribute("data-b")) setProp((o) => (o.b = !o.b));
    else if (t.hasAttribute("data-i")) setProp((o) => (o.i = !o.i));
    else if (t.hasAttribute("data-del")) delSel();
    else if (t.hasAttribute("data-dup")) dupSel();
    else if (t.hasAttribute("data-th")) $("suBody").classList.toggle("showth");
    else if (t.dataset.z !== undefined) { const d = +t.dataset.z; d ? setZoom(st.zoom * (d > 0 ? 1.25 : 0.8)) : (fitWidth(), buildAll()); }
  });
  $("suProps").addEventListener("change", (e) => {
    const t = e.target;
    if (t.hasAttribute("data-color-in")) setProp((o) => (o.color = t.value));
    else if (t.hasAttribute("data-size")) setProp((o) => (o.size = Math.max(5, Math.min(96, +t.value || 12))));
    else if (t.hasAttribute("data-font")) setProp((o) => (o.font = t.value));
    else if (t.hasAttribute("data-sw")) setProp((o) => (o.sw = +t.value));
  });

  /* ---------- phóng to ---------- */
  function fitWidth() {
    const W = $("suMain").clientWidth - 40, mx = Math.max(...st.pages.map((p) => vdim(p)[0]), 100);
    st.zoom = Math.max(0.3, Math.min(1.6, W / mx));   // màn hình rộng: không phóng quá to
  }
  function setZoom(z) {
    const m = $("suMain"), fy = m.scrollTop / Math.max(1, m.scrollHeight);
    st.zoom = Math.max(0.3, Math.min(4, z)); buildAll(); m.scrollTop = fy * m.scrollHeight; renderProps();
  }

  /* ---------- dựng trang ---------- */
  let io = null;
  function buildAll() {
    const gen = ++st.gen, main = $("suMain"); main.innerHTML = "";
    if (io) io.disconnect();
    io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { renderPage(+en.target.dataset.pi, gen); io.unobserve(en.target); } }), { root: main, rootMargin: "600px 0px" });
    st.pages.forEach((p, pi) => {
      const [vw, vh] = vdim(p), z = st.zoom;
      const d = document.createElement("div"); d.className = "supage"; d.dataset.pi = pi;
      d.style.width = vw * z + "px"; d.style.height = vh * z + "px";
      d.innerHTML = `<span class="supnum">Trang ${pi + 1}</span><canvas></canvas><div class="suov${st.tool === "select" ? " selmode" : st.tool === "text" ? " textmode" : " draw"}"></div>`;
      main.appendChild(d); io.observe(d);
      p.objs.forEach((o) => d.querySelector(".suov").appendChild(objEl(pi, o)));
    });
    buildThumbs(); renderProps(); showLineBoxes(); showFindHits(st.tool === "find" ? st.find.hits : []);
    if (st.sel) { const el = findEl(st.sel.pi, st.sel.id); if (el) el.classList.add("sel"); else st.sel = null; }
  }
  async function renderPage(pi, gen) {
    const p = st.pages[pi], d = $("suMain").querySelector(`.supage[data-pi="${pi}"]`); if (!d) return;
    const c = d.querySelector("canvas"), [vw, vh] = vdim(p), dpr = Math.min(2, window.devicePixelRatio || 1), sc = st.zoom * dpr;
    c.width = Math.round(vw * sc); c.height = Math.round(vh * sc);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    if (p.src < 0) return;
    try {
      const page = await st.pdf.getPage(p.src + 1); if (gen !== st.gen) return;
      await page.render({ canvasContext: x, viewport: page.getViewport({ scale: sc, rotation: (p.base + p.rot) % 360 }) }).promise;
    } catch (e) { if (!/cancel/i.test(e?.message || "")) console.warn(e); }
  }
  function buildThumbs() {
    const box = $("suThumbs"); box.innerHTML = "";
    st.pages.forEach((p, pi) => {
      const t = document.createElement("div"); t.className = "suth" + (pi === st.cur ? " cur" : ""); t.dataset.pi = pi;
      t.innerHTML = `<canvas></canvas><div class="n">${pi + 1}</div><div class="ops"><button type="button" data-op="l" title="Xoay trái">⟲</button><button type="button" data-op="r" title="Xoay phải">⟳</button><button type="button" data-op="u" title="Lên trên">▲</button><button type="button" data-op="d" title="Xuống dưới">▼</button><button type="button" data-op="a" title="Thêm trang trắng phía sau">＋</button><button type="button" data-op="x" title="Xóa trang">✕</button></div>`;
      box.appendChild(t);
      const [vw, vh] = vdim(p), c = t.querySelector("canvas"), sc = 120 / Math.max(vw, vh);
      c.width = Math.round(vw * sc); c.height = Math.round(vh * sc);
      if (p.src >= 0) st.pdf.getPage(p.src + 1).then((page) => page.render({ canvasContext: c.getContext("2d"), viewport: page.getViewport({ scale: sc, rotation: (p.base + p.rot) % 360 }) }).promise).catch(() => {});
      else { const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
    });
  }
  $("suThumbs").addEventListener("click", (e) => {
    const t = e.target.closest(".suth"); if (!t) return; const pi = +t.dataset.pi, op = e.target.closest("[data-op]")?.dataset.op;
    if (!op) { const pg = $("suMain").querySelector(`.supage[data-pi="${pi}"]`); if (pg) $("suMain").scrollTop = pg.offsetTop - 20; return; }
    pageOp(pi, op);
  });
  function rotObjs(p, dir) {   // xoay trang 90°: đổi toạ độ các đối tượng theo (chữ, ảnh vẫn đứng thẳng)
    const [vw, vh] = vdim(p);
    const P = (x, y) => (dir > 0 ? [vh - y, x] : [y, vw - x]);
    for (const o of p.objs) {
      if (o.t === "arrow") { const [a, b] = P(o.p[0], o.p[1]), [c2, d2] = P(o.p[2], o.p[3]); o.p = [a, b, c2, d2]; continue; }
      if (o.t === "ink") { o.p = o.p.map(([x, y]) => P(x, y)); continue; }
      const h = o.h || o.size * 1.25 || 0, [nx, ny] = dir > 0 ? P(o.x, o.y + h) : P(o.x + o.w, o.y);
      if (o.t === "text" || o.t === "img") {   // giữ đứng thẳng, đặt lại tâm và kéo vào trong trang
        const cx = o.x + o.w / 2, cy = o.y + h / 2, [ncx, ncy] = P(cx, cy);
        o.x = Math.max(0, Math.min(vh - o.w, ncx - o.w / 2)); o.y = Math.max(0, Math.min(vw - h, ncy - h / 2));
      }
      else { o.x = nx; o.y = ny; [o.w, o.h] = [o.h, o.w]; if (o.t === "ul" || o.t === "st") o.h = Math.max(o.h, 6); }
    }
  }
  function pageOp(pi, op) {
    const p = st.pages[pi];
    if (op === "x" && st.pages.length === 1) { status("File phải còn ít nhất 1 trang.", true); return; }
    commit();
    if (op === "l" || op === "r") { const dir = op === "r" ? 1 : -1; rotObjs(p, dir); p.rot = (p.rot + (dir > 0 ? 90 : 270)) % 360; }
    else if (op === "u" && pi > 0) [st.pages[pi - 1], st.pages[pi]] = [st.pages[pi], st.pages[pi - 1]];
    else if (op === "d" && pi < st.pages.length - 1) [st.pages[pi + 1], st.pages[pi]] = [st.pages[pi], st.pages[pi + 1]];
    else if (op === "a") { const [vw, vh] = vdim(p); st.pages.splice(pi + 1, 0, { src: -1, w: vw, h: vh, rot: 0, base: 0, objs: [] }); }
    else if (op === "x") st.pages.splice(pi, 1);
    st.sel = null; buildAll();
  }
  $("suMain").addEventListener("scroll", () => {
    const m = $("suMain"), mid = m.scrollTop + m.clientHeight / 3; let cur = 0;
    m.querySelectorAll(".supage").forEach((d) => { if (d.offsetTop <= mid) cur = +d.dataset.pi; });
    if (cur !== st.cur) { st.cur = cur; $("suThumbs").querySelectorAll(".suth").forEach((t) => t.classList.toggle("cur", +t.dataset.pi === cur)); const t = $("suThumbs").querySelector(`.suth[data-pi="${cur}"]`); if (t && !matchMedia("(max-width:900px)").matches) t.scrollIntoView({ block: "nearest" }); }
  }, { passive: true });

  /* ---------- đối tượng trên trang ---------- */
  const findEl = (pi, id) => $("suMain").querySelector(`.supage[data-pi="${pi}"] .suo[data-id="${id}"]`);
  function objEl(pi, o) {
    const el = document.createElement("div"); el.className = "suo"; el.dataset.id = o.id; el.dataset.pi = pi;
    styleObj(el, o); return el;
  }
  function styleObj(el, o) {
    const z = st.zoom, b = bboxOf(o);
    el.style.left = b.x * z + "px"; el.style.top = b.y * z + "px"; el.style.width = Math.max(4, b.w * z) + "px";
    el.className = "suo" + (o.t === "text" ? " tx" : "") + (st.sel && st.sel.id === o.id ? " sel" : "");
    const H = '<span class="h"></span>';
    if (o.t === "text") {
      if (el.getAttribute("contenteditable") !== "true") el.textContent = o.text;
      Object.assign(el.style, { height: "", fontSize: o.size * z + "px", color: o.color, fontFamily: FONTS[o.font] || FONTS.serif, fontWeight: o.b ? "700" : "400", fontStyle: o.i ? "italic" : "normal" });
      if (!el.querySelector(".h")) el.insertAdjacentHTML("beforeend", H);
      return;
    }
    el.style.height = Math.max(4, b.h * z) + "px";
    let inner = "";
    if (o.t === "white") el.style.background = "#fff";
    else if (o.t === "hl") el.style.background = hexA(o.color, 0.42);
    else if (o.t === "img") inner = `<img src="${st.imgs.get(o.img) || ""}" alt="">`;
    else {
      const vb = `${b.x} ${b.y} ${b.w} ${b.h}`, s = `stroke="${o.color}" stroke-width="${o.sw}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
      let g = "";
      if (o.t === "ul") g = `<line x1="${o.x}" y1="${o.y + o.h}" x2="${o.x + o.w}" y2="${o.y + o.h}" ${s}/>`;
      else if (o.t === "st") g = `<line x1="${o.x}" y1="${o.y + o.h / 2}" x2="${o.x + o.w}" y2="${o.y + o.h / 2}" ${s}/>`;
      else if (o.t === "rect") g = `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" ${s}/>`;
      else if (o.t === "ell") g = `<ellipse cx="${o.x + o.w / 2}" cy="${o.y + o.h / 2}" rx="${Math.abs(o.w / 2)}" ry="${Math.abs(o.h / 2)}" ${s}/>`;
      else if (o.t === "arrow") { const [x1, y1, x2, y2] = o.p, a = Math.atan2(y2 - y1, x2 - x1), L = 6 + o.sw * 3; g = `<path d="M${x1} ${y1}L${x2} ${y2}M${x2} ${y2}L${x2 - L * Math.cos(a - 0.45)} ${y2 - L * Math.sin(a - 0.45)}M${x2} ${y2}L${x2 - L * Math.cos(a + 0.45)} ${y2 - L * Math.sin(a + 0.45)}" ${s}/>`; }
      else if (o.t === "ink") g = `<polyline points="${o.p.map((q) => q.join(",")).join(" ")}" ${s}/>`;
      inner = `<svg viewBox="${vb}" preserveAspectRatio="none">${g}</svg>`;
    }
    el.innerHTML = inner + H;
  }
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function redrawObj(pi, o) { const el = findEl(pi, o.id); if (el) styleObj(el, o); }
  function select(ref) {
    $("suMain").querySelectorAll(".suo.sel").forEach((e) => { e.classList.remove("sel"); if (e.getAttribute("contenteditable") === "true") e.blur(); });
    st.sel = ref; if (ref) { const el = findEl(ref.pi, ref.id); if (el) el.classList.add("sel"); }
    renderProps();
  }
  function addObj(pi, o, keepTool) {
    commit(); o.id = newId(); st.pages[pi].objs.push(o);
    const ov = $("suMain").querySelector(`.supage[data-pi="${pi}"] .suov`); ov.appendChild(objEl(pi, o));
    if (!keepTool) setTool("select");
    select({ pi, id: o.id }); return o;
  }
  function delSel() {
    const o = selObj(); if (!o) return; commit();
    const p = st.pages[st.sel.pi], gone = new Set([o.id, o.cover].filter(Boolean));
    p.objs = p.objs.filter((x) => !gone.has(x.id)); gone.forEach((id) => findEl(st.sel.pi, id)?.remove()); select(null); showLineBoxes();
  }
  function dupSel() {
    const o = selObj(); if (!o) return; const c = JSON.parse(JSON.stringify(o)), d = 10;
    if (c.p) c.p = c.t === "arrow" ? c.p.map((v) => v + d) : c.p.map(([x, y]) => [x + d, y + d]); else { c.x += d; c.y += d; }
    addObj(st.sel.pi, c);
  }
  function moveObj(o, dx, dy) {
    if (o.t === "arrow") o.p = [o.p[0] + dx, o.p[1] + dy, o.p[2] + dx, o.p[3] + dy];
    else if (o.t === "ink") o.p = o.p.map(([x, y]) => [x + dx, y + dy]);
    else { o.x += dx; o.y += dy; }
  }
  function resizeObj(o, b0, nw, nh) {
    if (o.t === "text") { o.w = Math.max(20, nw); return; }
    if (o.t === "arrow" || o.t === "ink") {
      const sx = nw / Math.max(1, b0.w), sy = nh / Math.max(1, b0.h), f = ([x, y]) => [b0.x + (x - b0.x) * sx, b0.y + (y - b0.y) * sy];
      if (o.t === "arrow") { const a = f([o.p0[0], o.p0[1]]), c2 = f([o.p0[2], o.p0[3]]); o.p = [...a, ...c2]; } else o.p = o.p0.map(f);
      return;
    }
    if (o.t === "img") { const r = o.h0 / o.w0; o.w = Math.max(10, nw); o.h = o.w * r; return; }
    o.w = Math.max(4, nw); o.h = Math.max(o.t === "ul" || o.t === "st" ? 3 : 4, nh);
  }
  const ptOf = (e, pageEl) => { const r = pageEl.getBoundingClientRect(); return [(e.clientX - r.left) / st.zoom, (e.clientY - r.top) / st.zoom]; };

  /* ---------- thao tác chuột / cảm ứng ---------- */
  $("suMain").addEventListener("pointerdown", (e) => {
    const pageEl = e.target.closest(".supage"); if (!pageEl || e.button > 0) return;
    const pi = +pageEl.dataset.pi, [x, y] = ptOf(e, pageEl), ov = pageEl.querySelector(".suov");
    const objE = e.target.closest(".suo");
    if (st.tool === "select") {
      if (!objE) { select(null); return; }
      if (objE.getAttribute("contenteditable") === "true") return;   // đang gõ chữ
      e.preventDefault();
      const o = st.pages[pi].objs.find((q) => q.id === objE.dataset.id); if (!o) return;
      select({ pi, id: o.id });
      const resize = e.target.classList.contains("h"), b0 = bboxOf(o);
      if (o.p) o.p0 = JSON.parse(JSON.stringify(o.p)); if (o.t === "img") { o.w0 = o.w; o.h0 = o.h; }
      let moved = false, last = [x, y]; const before = snap();
      const mv = (ev) => {
        const [nx, ny] = ptOf(ev, pageEl);
        if (!moved && Math.hypot(nx - x, ny - y) < 2) return; moved = true;
        if (resize) resizeObj(o, b0, b0.w + (nx - x), b0.h + (ny - y));
        else {   // giữ đối tượng trong trang (chừa ít nhất 12pt nhìn thấy)
          const [vw, vh] = vdim(st.pages[pi]), b = bboxOf(o);
          const dx = Math.max(12 - b.x - b.w, Math.min(vw - 12 - b.x, nx - last[0])), dy = Math.max(12 - b.y - b.h, Math.min(vh - 12 - b.y, ny - last[1]));
          moveObj(o, dx, dy); last = [nx, ny];
        }
        styleObj(objE, o);
      };
      const up = () => {
        pageEl.removeEventListener("pointermove", mv); pageEl.removeEventListener("pointerup", up); pageEl.removeEventListener("pointercancel", up);
        delete o.p0; delete o.w0; delete o.h0;
        if (moved) { st.undo.push(before); st.redo = []; st.dirty = true; if (o.t === "text") o.h = objE.offsetHeight / st.zoom; }
      };
      pageEl.setPointerCapture(e.pointerId); pageEl.addEventListener("pointermove", mv); pageEl.addEventListener("pointerup", up); pageEl.addEventListener("pointercancel", up);
      return;
    }
    if (st.tool === "edit") { const ln = e.target.closest(".suln"); if (ln) { e.preventDefault(); editLine(pi, +ln.dataset.k); } return; }
    if (st.tool === "find") return;
    if (st.tool === "text") {
      e.preventDefault();
      const O = st.opts.text, o = addObj(pi, { t: "text", x, y: y - O.size * 0.65, w: 200, text: "", size: O.size, color: O.color, font: O.font, b: !!O.b, i: !!O.i });
      editText(pi, o); return;
    }
    // các công cụ vẽ
    e.preventDefault();
    const tool = st.tool, O = st.opts[tool];
    const tmp = { t: tool, color: O.color, sw: O.sw, id: "tmp" };
    if (tool === "arrow") tmp.p = [x, y, x, y]; else if (tool === "ink") tmp.p = [[x, y]]; else Object.assign(tmp, { x, y, w: 0, h: 0 });
    const el = objEl(pi, tmp); ov.appendChild(el);
    const mv = (ev) => {
      let [nx, ny] = ptOf(ev, pageEl);
      if (tool === "arrow") tmp.p = [x, y, nx, ny];
      else if (tool === "ink") tmp.p.push([nx, ny]);
      else if (tool === "ul" || tool === "st") { tmp.x = Math.min(x, nx); tmp.w = Math.abs(nx - x); tmp.y = Math.min(y, ny); tmp.h = Math.max(Math.abs(ny - y), 3); }
      else { tmp.x = Math.min(x, nx); tmp.y = Math.min(y, ny); tmp.w = Math.abs(nx - x); tmp.h = Math.abs(ny - y); }
      styleObj(el, tmp);
    };
    const up = () => {
      pageEl.removeEventListener("pointermove", mv); pageEl.removeEventListener("pointerup", up); pageEl.removeEventListener("pointercancel", up);
      el.remove();
      const b = bboxOf(tmp), tiny = tool === "arrow" ? Math.hypot(tmp.p[2] - tmp.p[0], tmp.p[3] - tmp.p[1]) < 4 : tool === "ink" ? tmp.p.length < 2 : b.w < 3;
      if (tiny) return;
      if (tool === "ink" && tmp.p.length > 3) tmp.p = simplify(tmp.p, 0.6);
      delete tmp.id; if (tool === "white" || tool === "hl") delete tmp.sw;
      addObj(pi, tmp, STICKY.has(tool));
      if (STICKY.has(tool)) select(null);
    };
    pageEl.setPointerCapture(e.pointerId); pageEl.addEventListener("pointermove", mv); pageEl.addEventListener("pointerup", up); pageEl.addEventListener("pointercancel", up);
  });
  function simplify(pts, tol) { const out = [pts[0]]; for (const p of pts.slice(1)) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= tol) out.push(p); } return out.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
  $("suMain").addEventListener("dblclick", (e) => {
    const el = e.target.closest(".suo.tx"); if (!el || st.tool !== "select") return;
    const pi = +el.dataset.pi, o = st.pages[pi].objs.find((q) => q.id === el.dataset.id); if (o) editText(pi, o);
  });
  function editText(pi, o, selAll) {
    const el = findEl(pi, o.id); if (!el) return;
    const before = snap();
    el.querySelector(".h")?.remove();
    el.setAttribute("contenteditable", "true"); el.focus();
    const r = document.createRange(); r.selectNodeContents(el); if (!selAll) r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const done = () => {
      el.removeEventListener("blur", done); el.removeAttribute("contenteditable");
      const txt = el.innerText.replace(/ /g, " ").replace(/\n$/, "");
      if (!txt.trim()) { st.pages[pi].objs = st.pages[pi].objs.filter((q) => q !== o); el.remove(); if (st.sel?.id === o.id) select(null); st.dirty = true; return; }   // dòng sửa bị xóa hết: giữ phần tẩy trắng
      if (txt !== o.text) { if (o.text) { st.undo.push(before); st.redo = []; } o.text = txt; st.dirty = true; }
      o.h = el.offsetHeight / st.zoom; styleObj(el, o);
    };
    el.addEventListener("blur", done);
  }
  document.addEventListener("keydown", (e) => {
    if ($("viewSua").hidden || !st.pdf || document.querySelector(".sumodal")) return;
    const editing = document.activeElement && (document.activeElement.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName));
    if ((e.ctrlKey || e.metaKey) && !editing && e.key.toLowerCase() === "z") { e.preventDefault(); $(e.shiftKey ? "suRedo" : "suUndo").click(); return; }
    if ((e.ctrlKey || e.metaKey) && !editing && e.key.toLowerCase() === "y") { e.preventDefault(); $("suRedo").click(); return; }
    if (editing) {
      if (e.key === "Escape") document.activeElement.blur();
      if (e.key === "Enter" && (document.activeElement.id === "suFq" || document.activeElement.id === "suFr")) { e.preventDefault(); $("suFgo").click(); }
      return;
    }
    const o = selObj();
    if (o && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); delSel(); }
    else if (o && /^Arrow/.test(e.key)) { e.preventDefault(); commit(); const d = e.shiftKey ? 10 : 1; moveObj(o, e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0, e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0); redrawObj(st.sel.pi, o); }
    else if (e.key === "Escape") { if (!st.sel && $("suWork").classList.contains("sufs")) setFs(false); select(null); setTool("select"); }
  });


  /* ---------- đợt 2: sửa chữ có sẵn, tìm và thay thế ---------- */
  async function linesOf(src) {
    if (st.lines.has(src)) return st.lines.get(src);
    const job = (async () => {
      const page = await st.pdf.getPage(src + 1);
      let L = await pageTextLines(page);
      if (L.reduce((a, l) => a + l.text.replace(/\s/g, "").length, 0) < 25) {   // trang scan: nhận dạng chữ
        status(`Đang nhận dạng chữ trang scan… lần đầu có thể mất 10–30 giây.`);
        try { L = await ocrTextLines(page, (await D.getOcrWorkers())[0]); } catch (e) { console.warn(e); status("Không nhận dạng được chữ trên trang scan: " + (e.message || e), true); L = []; }
      }
      return L;
    })();
    st.lines.set(src, job); return job;
  }
  const edited = (p, k) => p.objs.some((o) => o.line === `${p.src}:${k}`);
  async function showLineBoxes() {
    $("suMain").querySelectorAll(".suln").forEach((e) => e.remove());
    if (st.tool !== "edit" || !st.pdf) return;
    const gen = st.gen, m = $("suMain");
    const pagesEls = [...m.querySelectorAll(".supage")].filter((d) => { const r = d.getBoundingClientRect(), R = m.getBoundingClientRect(); return r.bottom > R.top - 400 && r.top < R.bottom + 400; });
    for (const d of pagesEls) {
      const pi = +d.dataset.pi, p = st.pages[pi]; if (!p || p.src < 0) continue;
      if (p.rot) { status("Trang đã xoay: xoay trang về như ban đầu để sửa chữ có sẵn.", true); continue; }
      const L = await linesOf(p.src); if (gen !== st.gen || st.tool !== "edit") return;
      const ov = d.querySelector(".suov"); if (!ov || ov.querySelector(".suln")) continue;
      L.forEach((l, k) => {
        if (edited(p, k)) return;
        const b = document.createElement("div"); b.className = "suln"; b.dataset.k = k; b.title = "Bấm để sửa dòng này";
        Object.assign(b.style, { left: (l.x0 - 1) * st.zoom + "px", top: (l.top - l.size * 0.15) * st.zoom + "px", width: (l.x1 - l.x0 + 2) * st.zoom + "px", height: l.size * 1.3 * st.zoom + "px" });
        ov.appendChild(b);
      });
    }
    if (st.tool === "edit") status("Bấm vào dòng chữ cần sửa (khung xanh nhạt).");
  }
  $("suMain").addEventListener("scroll", () => { if (st.tool === "edit") { clearTimeout(st.lbT); st.lbT = setTimeout(showLineBoxes, 250); } }, { passive: true });
  function inkColor(pi, x0, y0, x1, y1) {   // màu chữ gốc: trung bình các điểm tối trong vùng
    try {
      const c = $("suMain").querySelector(`.supage[data-pi="${pi}"] canvas`), [vw] = vdim(st.pages[pi]), k = c.width / vw;
      const X = Math.max(0, Math.floor(x0 * k)), Y = Math.max(0, Math.floor(y0 * k)), W = Math.max(1, Math.min(c.width - X, Math.ceil((x1 - x0) * k))), H = Math.max(1, Math.min(c.height - Y, Math.ceil((y1 - y0) * k)));
      const d = c.getContext("2d").getImageData(X, Y, W, H).data; let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 330) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      if (n < 5) return "#111111";
      const h = (v) => Math.round(Math.max(0, v / n - 25)).toString(16).padStart(2, "0");   // đậm hơn chút: viền chữ bị khử răng cưa
      return "#" + h(r) + h(g) + h(b);
    } catch { return "#111111"; }
  }
  function lineObjs(pi, l, x0, x1, text, color, tag) {
    const sz = Math.round(l.size * 2) / 2, top = l.base - sz * 0.985;
    const cover = { t: "white", x: x0 - 1, y: l.top - l.size * 0.12, w: x1 - x0 + 2, h: l.size * 1.3, id: newId(), from: "edit", line: tag };
    const tx = { t: "text", x: x0, y: top, w: Math.max(40, (x1 - x0) * 1.15 + 24), text, size: sz, color, font: l.sans ? "sans" : "serif", b: l.bold, i: l.italic, id: newId(), cover: cover.id, from: "edit", line: tag };
    return [cover, tx];
  }
  async function editLine(pi, k) {
    const p = st.pages[pi], L = await linesOf(p.src), l = L[k]; if (!l) return;
    const color = inkColor(pi, l.x0, l.top, l.x1, l.base + l.size * 0.2);
    const [cover, tx] = lineObjs(pi, l, l.x0, l.x1, l.text.trim(), color, `${p.src}:${k}`);
    commit(); p.objs.push(cover, tx);
    const ov = $("suMain").querySelector(`.supage[data-pi="${pi}"] .suov`); ov.appendChild(objEl(pi, cover)); ov.appendChild(objEl(pi, tx));
    ov.querySelector(`.suln[data-k="${k}"]`)?.remove();
    editText(pi, tx, true);
    status("Gõ nội dung mới rồi bấm ra ngoài. Xóa hết chữ = xóa dòng này. Muốn đổi cỡ, màu: chọn công cụ Chọn rồi bấm vào chữ.");
  }
  function readFind() { st.find.q = $("suFq").value; st.find.r = $("suFr").value; st.find.cs = $("suFcs").checked; }
  function showFindHits(hits) {
    $("suMain").querySelectorAll(".sufind").forEach((e) => e.remove());
    for (const h of hits) {
      const ov = $("suMain").querySelector(`.supage[data-pi="${h.pi}"] .suov`); if (!ov) continue;
      const b = document.createElement("div"); b.className = "sufind";
      Object.assign(b.style, { left: h.x0 * st.zoom + "px", top: (h.l.top - h.l.size * 0.1) * st.zoom + "px", width: (h.x1 - h.x0) * st.zoom + "px", height: h.l.size * 1.25 * st.zoom + "px" });
      ov.appendChild(b);
    }
  }
  async function findAll() {
    const F = st.find, q = F.q.normalize("NFC"); if (!q.trim()) return null;
    const norm = (t) => (F.cs ? t : t.toLowerCase()), Q = norm(q), hits = [];
    let scan = 0;
    for (let pi = 0; pi < st.pages.length; pi++) {
      const p = st.pages[pi]; if (p.src < 0 || p.rot) continue;
      if (!st.lines.has(p.src)) status(`Đang đọc chữ trang ${pi + 1}/${st.pages.length}…`);
      const L = await linesOf(p.src); if (L.some((l) => l.ocr)) scan++;
      L.forEach((l, k) => {
        if (edited(p, k)) return;
        const T = norm(l.text.normalize("NFC")); let i = T.indexOf(Q);
        while (i >= 0) { const c0 = l.chars[i], c1 = l.chars[i + Q.length - 1]; if (c0 && c1) hits.push({ pi, k, l, i, x0: c0.x0, x1: c1.x1 }); i = T.indexOf(Q, i + Q.length); }
      });
    }
    return { hits, scan };
  }
  async function doFind() {
    const r = await findAll(); if (!r) { $("suFinfo").textContent = "Nhập chữ cần tìm."; return; }
    st.find.hits = r.hits; const pages = new Set(r.hits.map((h) => h.pi)).size;
    st.find.info = r.hits.length ? `Tìm thấy ${r.hits.length} chỗ ở ${pages} trang.${r.scan ? " Có trang scan: kết quả phụ thuộc chất lượng nhận dạng chữ." : ""}` : "Không tìm thấy." + (r.scan ? " File có trang scan, chữ nhận dạng có thể khác bản gốc." : "");
    $("suFinfo").textContent = st.find.info; showFindHits(r.hits); status(st.find.info);
    if (r.hits.length) { const pg = $("suMain").querySelector(`.supage[data-pi="${r.hits[0].pi}"]`); if (pg) $("suMain").scrollTop = pg.offsetTop + r.hits[0].l.top * st.zoom - 120; }
  }
  async function doReplace() {
    const r = await findAll(); if (!r || !r.hits.length) { $("suFinfo").textContent = r ? "Không tìm thấy chỗ nào để thay." : "Nhập chữ cần tìm."; return; }
    commit();
    // gom các chỗ trong cùng một dòng: thay cả dòng bằng chữ mới để giữ khoảng cách tự nhiên
    const byLine = new Map();
    for (const h of r.hits) { const key = h.pi + ":" + h.k; if (!byLine.has(key)) byLine.set(key, []); byLine.get(key).push(h); }
    const F = st.find, Q = F.q.normalize("NFC").length;
    for (const [, hs] of byLine) {
      const { pi, k, l } = hs[0], p = st.pages[pi];
      let text = l.text.normalize("NFC");
      [...hs].sort((a, b) => b.i - a.i).forEach((h) => {
        const orig = text.slice(h.i, h.i + Q); let rep = F.r;
        if (!F.cs && /\p{L}/u.test(orig)) {   // giữ kiểu chữ của chỗ cũ: IN HOA / Viết hoa đầu
          if (orig === orig.toUpperCase() && orig !== orig.toLowerCase()) rep = rep.toUpperCase();
          else if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) rep = rep.charAt(0).toUpperCase() + rep.slice(1);
        }
        text = text.slice(0, h.i) + rep + text.slice(h.i + Q);
      });
      const color = inkColor(pi, l.x0, l.top, l.x1, l.base + l.size * 0.2);
      const [cover, tx] = lineObjs(pi, l, l.x0, l.x1, text.trim(), color, `${p.src}:${k}`);
      if (!text.trim()) p.objs.push(cover); else p.objs.push(cover, tx);
    }
    st.find.hits = []; st.find.info = `Đã thay ${r.hits.length} chỗ ở ${new Set(r.hits.map((h) => h.pi)).size} trang. Kiểm tra lại các trang, có thể Hoàn tác (Ctrl+Z).`;
    buildAll(); status(st.find.info);
  }

  /* ---------- đợt 3: áp chỉnh sửa cho nhiều file ---------- */
  $("suBatch").addEventListener("click", () => {
    if (!st.pdf) return;
    if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
    const hasObjs = st.pages.some((p) => p.objs.length);
    if (!hasObjs) { status("Chưa có chỉnh sửa nào để áp dụng. Hãy thêm chữ, chữ ký, con dấu… trên file này trước.", true); return; }
    const m = document.createElement("div"); m.className = "sumodal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Áp dụng hàng loạt");
    const nLast = st.pages.length - 1;
    m.innerHTML = `<div class="subox subatch"><h3>Áp dụng cho nhiều file</h3>
      <p class="note" style="margin:0 0 8px">Chữ, chữ ký, con dấu, tẩy trắng, tô sáng… đang có trên file này sẽ được thêm vào các file PDF bạn chọn, đúng vị trí tương ứng. Ví dụ: ký và đóng dấu 100 hợp đồng cùng lúc.</p>
      <label><input type="radio" name="suBm" value="same" checked> <span><b>Theo số trang</b> – chỉnh sửa ở trang 1 áp vào trang 1 của mỗi file, trang 2 vào trang 2…</span></label>
      <label><input type="radio" name="suBm" value="all"> <span><b>Mọi trang</b> – lấy chỉnh sửa của trang 1, áp lên tất cả các trang (ví dụ dấu treo, ghi chú đầu trang)</span></label>
      <label><input type="radio" name="suBm" value="last"> <span><b>Trang cuối</b> – lấy chỉnh sửa của trang ${nLast + 1} (trang cuối), áp lên trang cuối của mỗi file (chỗ ký, đóng dấu)</span></label>
      <label><input type="checkbox" id="suBskip" checked> <span>Bỏ qua phần "Sửa chữ" / "Tìm & thay" (chỉ đúng với file này)</span></label>
      <div class="actions" style="margin-top:10px;flex-wrap:wrap"><button class="btn" type="button" id="suBpick">Chọn các file PDF…</button><span id="suBn" class="note"></span>
      <span style="flex:1"></span><button class="btn" type="button" id="suBx">Đóng</button><button class="btn primary" type="button" id="suBgo" disabled>Áp dụng và tải về</button></div>
      <div class="progress" aria-hidden="true" style="margin-top:10px"><div id="suBbar"></div></div><div class="status" id="suBst" role="status"></div>
      <input type="file" id="suBin" accept="application/pdf,.pdf" multiple hidden></div>`;
    document.body.appendChild(m);
    const q = (x) => m.querySelector(x); let files = [];
    const close = () => m.remove();
    q("#suBx").addEventListener("click", close); m.addEventListener("click", (e) => { if (e.target === m) close(); });
    q("#suBpick").addEventListener("click", () => q("#suBin").click());
    q("#suBin").addEventListener("change", (e) => { files = [...e.target.files].filter((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf"); q("#suBn").textContent = files.length ? `${files.length} file đã chọn` : ""; q("#suBgo").disabled = !files.length; });
    q("#suBgo").addEventListener("click", async () => {
      if (!(await D.trialAllow("sua", (t, er) => { q("#suBst").textContent = t; q("#suBst").className = "status" + (er ? " err" : ""); }))) return;
      const mode = m.querySelector('input[name="suBm"]:checked').value, skip = q("#suBskip").checked;
      const tpl = st.pages.map((p) => { const [vw, vh] = vdim(p); return { vw, vh, objs: p.objs.filter((o) => !(skip && o.from === "edit")) }; });
      q("#suBgo").disabled = true; const outs = [], bad = [];
      for (let i = 0; i < files.length; i++) {
        q("#suBst").textContent = `Đang xử lý file ${i + 1}/${files.length}: ${files[i].name}`;
        try {
          const doc = await PDFLib.PDFDocument.load(new Uint8Array(await files[i].arrayBuffer()), { ignoreEncryption: true, updateMetadata: false });
          const pages = doc.getPages(), N = pages.length;
          for (let j = 0; j < N; j++) {
            const t = mode === "same" ? tpl[j] : mode === "all" ? tpl[0] : j === N - 1 ? tpl[nLast] : null;
            if (!t || !t.objs.length) continue;
            const pg = pages[j], rot = ((pg.getRotation().angle % 360) + 360) % 360, { width: pw, height: ph } = pg.getMediaBox(), [tw, th] = rot % 180 ? [ph, pw] : [pw, ph];
            await drawObjsOnPage(doc, pg, scaleObjs(t.objs, tw / t.vw, th / t.vh), rot);
          }
          outs.push({ name: files[i].name.replace(/\.pdf$/i, "") + "_dasua.pdf", bytes: await doc.save() });
        } catch (e) { console.warn(e); bad.push(files[i].name); }
        q("#suBbar").style.width = Math.round(((i + 1) / files.length) * 100) + "%";
      }
      if (outs.length) D.trialUse("sua", outs.length);
      if (outs.length === 1) D.offerSave(outs[0].name, new Blob([outs[0].bytes], { type: "application/pdf" }));
      else if (outs.length) {
        const zip = new JSZip(); outs.forEach((o) => zip.file(o.name, o.bytes, { binary: true }));
        D.offerSave(`DaSua_${outs.length}file.zip`, await zip.generateAsync({ type: "blob", compression: "STORE" }));
      }
      q("#suBst").textContent = `Xong ${outs.length}/${files.length} file.` + (bad.length ? ` Không xử lý được: ${bad.join(", ")} (file hỏng hoặc có mật khẩu).` : "");
      q("#suBgo").disabled = false;
    });
  });
  function scaleObjs(objs, sx, sy) {   // vị trí co giãn theo khổ trang đích, kích thước giữ nguyên
    return objs.map((o) => {
      const c = { ...o };
      if (o.t === "arrow") c.p = [o.p[0] * sx, o.p[1] * sy, o.p[2] * sx, o.p[3] * sy];
      else if (o.t === "ink") { const b = bboxOf(o), cx = b.x * sx - b.x, cy = b.y * sy - b.y; c.p = o.p.map(([x, y]) => [x + cx, y + cy]); }
      else { c.x = o.x * sx; c.y = o.y * sy; }
      return c;
    });
  }

  /* ---------- ảnh, chữ ký, con dấu ---------- */
  function visiblePage() { return Math.min(st.cur, st.pages.length - 1); }
  function placeImage(src, wPt) {
    const im = new Image();
    im.onload = () => {
      const pi = visiblePage(), [vw, vh] = vdim(st.pages[pi]), w = Math.min(wPt || 180, vw * 0.8), h = (w * im.height) / im.width;
      const m = $("suMain"), pg = m.querySelector(`.supage[data-pi="${pi}"]`);
      const yView = (m.scrollTop + m.clientHeight / 2 - pg.offsetTop) / st.zoom;
      const id = "i" + Math.random().toString(36).slice(2, 9); st.imgs.set(id, src);
      addObj(pi, { t: "img", img: id, x: (vw - w) / 2, y: Math.max(10, Math.min(vh - h - 10, yView - h / 2)), w, h });
    };
    im.src = src;
  }
  $("suImgIn").addEventListener("change", async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    const src = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
    placeImage(await shrink(src, 1800), 200);
  });
  async function shrink(src, max) {   // ảnh chụp quá to: thu nhỏ cho nhẹ file
    const im = await loadImg(src); if (Math.max(im.width, im.height) <= max) return src;
    const k = max / Math.max(im.width, im.height), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return /png/i.test(src.slice(0, 30)) ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9);
  }
  async function clearWhite(src) {   // bỏ nền trắng của ảnh chữ ký / con dấu chụp trên giấy
    const im = await loadImg(src), k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement("canvas");
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const x = c.getContext("2d"); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const m = Math.min(a[i], a[i + 1], a[i + 2]); if (m > 200) a[i + 3] = 0; else if (m > 150) a[i + 3] = Math.round(((200 - m) / 50) * 255); }
    x.putImageData(d, 0, 0); return c.toDataURL("image/png");
  }
  const sigs = () => { try { return JSON.parse(localStorage.getItem(SIG_LS) || "[]"); } catch { return []; } };
  function openSign() {
    const m = document.createElement("div"); m.className = "sumodal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Chữ ký");
    m.innerHTML = `<div class="subox"><h3>Chữ ký</h3>
      <div class="susigs" id="suSigs"></div>
      <p class="note" style="margin:4px 0 6px">Ký bằng chuột hoặc ngón tay vào khung dưới, hoặc tải ảnh chữ ký (tự bỏ nền trắng).</p>
      <canvas class="supad" id="suPad" width="1000" height="400"></canvas>
      <div class="actions" style="margin-top:10px;flex-wrap:wrap">
        <select id="suPadColor" aria-label="Màu mực"><option value="#0b3aa8">Mực xanh</option><option value="#111111">Mực đen</option><option value="#c0392b">Mực đỏ</option></select>
        <button class="btn" type="button" id="suPadClr">Ký lại</button>
        <button class="btn" type="button" id="suPadUp">Tải ảnh chữ ký</button>
        <label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="suPadKeep" checked> Lưu cho lần sau</label>
        <span style="flex:1"></span>
        <button class="btn" type="button" id="suPadX">Hủy</button>
        <button class="btn primary" type="button" id="suPadOk">Chèn chữ ký</button>
      </div><input type="file" id="suPadIn" accept="image/*" hidden></div>`;
    document.body.appendChild(m);
    const q = (s) => m.querySelector(s), pad = q("#suPad"), x = pad.getContext("2d"); let drawn = false;
    x.lineCap = x.lineJoin = "round"; x.lineWidth = 5;
    const list = () => {
      const L = sigs(); q("#suSigs").innerHTML = L.length ? L.map((s, k) => `<button type="button" data-k="${k}" title="Chèn chữ ký này"><img src="${s}" alt="Chữ ký đã lưu ${k + 1}"><span class="x" data-del="${k}" role="button" aria-label="Xóa">×</span></button>`).join("") : "";
    };
    list();
    const close = () => m.remove();
    q("#suSigs").addEventListener("click", (e) => {
      const d = e.target.closest("[data-del]"); if (d) { const L = sigs(); L.splice(+d.dataset.del, 1); localStorage.setItem(SIG_LS, JSON.stringify(L)); list(); return; }
      const b = e.target.closest("[data-k]"); if (b) { placeImage(sigs()[+b.dataset.k], 140); close(); }
    });
    const pos = (e) => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * pad.width, ((e.clientY - r.top) / r.height) * pad.height]; };
    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault(); pad.setPointerCapture(e.pointerId); x.strokeStyle = q("#suPadColor").value; let [px, py] = pos(e); drawn = true;
      x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill();
      const mv = (ev) => { const [nx, ny] = pos(ev); x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); [px, py] = [nx, ny]; };
      const up = () => { pad.removeEventListener("pointermove", mv); pad.removeEventListener("pointerup", up); };
      pad.addEventListener("pointermove", mv); pad.addEventListener("pointerup", up);
    });
    q("#suPadColor").addEventListener("change", () => { x.fillStyle = q("#suPadColor").value; });
    x.fillStyle = q("#suPadColor").value;
    q("#suPadClr").addEventListener("click", () => { x.clearRect(0, 0, pad.width, pad.height); drawn = false; });
    q("#suPadX").addEventListener("click", close);
    m.addEventListener("click", (e) => { if (e.target === m) close(); });
    q("#suPadUp").addEventListener("click", () => q("#suPadIn").click());
    const save = (src) => { if (!q("#suPadKeep").checked) return; const L = sigs(); L.unshift(src); try { localStorage.setItem(SIG_LS, JSON.stringify(L.slice(0, 5))); } catch {} };
    q("#suPadIn").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const src = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
      const c = await clearWhite(src); save(c); placeImage(c, 140); close();
    });
    q("#suPadOk").addEventListener("click", () => {
      if (!drawn) { q("#suPadUp").focus(); return; }
      // cắt sát nét ký
      const d = x.getImageData(0, 0, pad.width, pad.height).data; let x0 = pad.width, y0 = pad.height, x1 = 0, y1 = 0;
      for (let yy = 0; yy < pad.height; yy++) for (let xx = 0; xx < pad.width; xx++) if (d[(yy * pad.width + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      const c = document.createElement("canvas"); c.width = x1 - x0 + 16; c.height = y1 - y0 + 16;
      c.getContext("2d").drawImage(pad, x0 - 8, y0 - 8, c.width, c.height, 0, 0, c.width, c.height);
      const src = c.toDataURL("image/png"); save(src); placeImage(src, 140); close();
    });
  }
  async function placeStamp() {
    let src = null; try { src = localStorage.getItem(SEAL_LS); } catch {}
    if (src) { placeImage(src, 36 * 72 / 25.4); status("Đã chèn con dấu đã lưu (từ công cụ Đóng dấu). Kéo để đặt đúng chỗ, kéo chấm xanh để đổi cỡ."); return; }
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const raw = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
      const c = await clearWhite(raw); try { localStorage.setItem(SEAL_LS, c); } catch {}
      placeImage(c, 36 * 72 / 25.4); status("Đã chèn con dấu và lưu lại cho lần sau (dùng chung với công cụ Đóng dấu).");
    };
    status("Chọn ảnh con dấu (chụp/scan trên giấy trắng, công cụ tự bỏ nền).");
    inp.click();
  }

  /* ---------- lưu PDF ---------- */
  async function drawObjsOnPage(doc, pg, objs, rot) {
    const { x: mx, y: my, width: pw, height: ph } = pg.getMediaBox();
    // tẩy trắng, tô sáng: hình chữ nhật vector (nét, nhẹ, không viền mờ)
    const map = (X, Y) => (rot === 90 ? [Y, ph - X] : rot === 180 ? [pw - X, ph - Y] : rot === 270 ? [pw - Y, X] : [X, Y]);
    for (const o of objs) if (o.t === "white" || o.t === "hl") {
      const [a0, b0] = map(o.x, o.y), [a1, b1] = map(o.x + o.w, o.y + o.h);
      const L = Math.min(a0, a1), T = Math.min(b0, b1), R = Math.max(a0, a1), B = Math.max(b0, b1);
      const n = parseInt((o.t === "white" ? "#ffffff" : o.color).slice(1), 16);
      pg.drawRectangle({ x: mx + L, y: my + ph - B, width: R - L, height: B - T, color: PDFLib.rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255), opacity: o.t === "hl" ? 0.42 : 1, borderWidth: 0 });
    }
    if (!objs.some((o) => o.t !== "white" && o.t !== "hl")) return;
    const S = Math.min(3, 4200 / Math.max(pw, ph)), c = document.createElement("canvas");
    c.width = Math.round(pw * S); c.height = Math.round(ph * S);
    const x = c.getContext("2d"); x.scale(S, S); viewToUser(x, rot, pw, ph); await paintObjs(x, objs, st.imgs);
    const png = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/png"))).arrayBuffer());
    pg.drawImage(await doc.embedPng(png), { x: mx, y: my, width: pw, height: ph }); c.width = c.height = 0;
  }
  /* lớp chỉnh sửa vẽ theo khổ trang gốc (chưa xoay) rồi phủ thẳng lên trang: trang xoay bao nhiêu thì lớp này xoay theo */
  function viewToUser(ctx, rot, pw, ph) {
    if (rot === 90) { ctx.translate(0, ph); ctx.rotate(-Math.PI / 2); }
    else if (rot === 180) { ctx.translate(pw, ph); ctx.rotate(Math.PI); }
    else if (rot === 270) { ctx.translate(pw, 0); ctx.rotate(Math.PI / 2); }
  }
  $("suSave").addEventListener("click", async () => {
    if (!st.pdf) return;
    if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
    if (!(await D.trialAllow("sua", status))) return;
    $("suSave").disabled = true;
    try {
      status("Đang lưu file…");
      const src = await PDFLib.PDFDocument.load(st.bytes, { ignoreEncryption: true, updateMetadata: false });
      const out = await PDFLib.PDFDocument.create();
      const used = st.pages.filter((p) => p.src >= 0).map((p) => p.src), copied = used.length ? await out.copyPages(src, used) : [];
      let ci = 0, n = 0;
      for (const p of st.pages) {
        const pg = p.src >= 0 ? out.addPage(copied[ci++]) : out.addPage([p.w, p.h]);
        const rot = ((p.base + p.rot) % 360 + 360) % 360; pg.setRotation(PDFLib.degrees(rot));
        if (p.objs.length) await drawObjsOnPage(out, pg, p.objs, rot);
        status(`Đang lưu trang ${++n}/${st.pages.length}…`);
      }
      const bytes = await out.save();
      const name = st.file.name.replace(/\.pdf$/i, "") + "_dasua.pdf";
      D.offerSave(name, new Blob([bytes], { type: "application/pdf" }));
      D.trialUse("sua", 1);
      st.dirty = false;
      status(`Đã lưu ${name} (${st.pages.length} trang, ${D.fmtMB(bytes.length)}). Có thể sửa tiếp và lưu lại.`);
    } catch (e) { console.error(e); status("Lỗi khi lưu: " + (e.message || e), true); }
    $("suSave").disabled = false;
  });
  window.addEventListener("resize", () => { if (st.pdf && !$("viewSua").hidden) renderProps(); });
  return { pick };
}
