/* =====================================================================
   Bộ chọn thông tin để đặt tên file: hiện trang 1, người dùng bấm vào ô
   (hoặc chọn gợi ý), app tự suy ra "nhãn + vị trí ô" và tạo mẫu tên file.
   Dùng chung cho Tách theo nhãn và Mật khẩu PDF.
   ===================================================================== */
import { labelCells } from "./tool_nhan.mjs";

const CSS = `
.fp { display: grid; gap: 10px; }
.advlbl > summary { cursor: pointer; font: 600 13.5px var(--font-body); color: var(--muted); }
.fp-head { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
.fp-head b { font: 600 14px var(--font-body); } .fp-head small { color: var(--muted); font-size: 12.5px; }
.fp-wrap { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr); gap: 16px; align-items: start; }
.fp-pv { display: grid; gap: 6px; min-width: 0; }
.fp-zoom { display: flex; gap: 6px; align-items: center; font-size: 12.5px; color: var(--muted); }
.fp-zoom button { border: 1px solid var(--line); background: var(--sheet); color: var(--ink); border-radius: 7px; min-width: 30px; height: 28px; cursor: pointer; font: 600 13px var(--font-body); padding: 0 8px; }
.fp-zoom button:hover { border-color: var(--stamp); } .fp-zoom b { min-width: 42px; text-align: center; color: var(--ink); }
@media (max-width: 760px) { .fp-wrap { grid-template-columns: minmax(0, 1fr); } }
.fp-page { position: relative; border: 1px solid var(--line); border-radius: 8px; overflow: auto; max-height: min(78vh, 980px); background: #fff; }
.fp-page .fp-in { position: relative; width: max-content; }
.fp-page canvas { display: block; }
.fp-ov { position: absolute; left: 0; top: 0; }
.fp-cell { position: absolute; border: 1px solid transparent; border-radius: 3px; background: transparent; cursor: pointer; padding: 0; }
.fp-cell:hover, .fp-cell:focus-visible { border-color: #2f6fdc; background: rgba(47, 111, 220, .12); outline: none; }
.fp-cell.on { border: 2px solid #b83227; background: rgba(184, 50, 39, .14); }
.fp-cell.on::after { content: attr(data-n); position: absolute; right: -8px; top: -9px; min-width: 16px; height: 16px; border-radius: 8px; background: #b83227; color: #fff; font: 700 10px/16px var(--font-body); text-align: center; padding: 0 3px; }
.fp-side { display: grid; gap: 10px; min-width: 0; }
.fp-t { font: 600 12px var(--font-body); color: var(--muted); letter-spacing: .04em; text-transform: uppercase; }
.fp-sug { display: flex; flex-wrap: wrap; gap: 6px; max-height: 330px; overflow: auto; }
.fp-more { border: 0; background: none; color: var(--stamp); font: 600 12.5px var(--font-body); cursor: pointer; padding: 4px 2px; }
.fp-sug button { display: grid; text-align: left; gap: 1px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--sheet); color: var(--ink); cursor: pointer; max-width: 100%; }
.fp-sug button:hover { border-color: var(--stamp); }
.fp-sug button.on { border-color: #b83227; background: color-mix(in srgb, #b83227 8%, var(--sheet)); }
.fp-sug b { font: 600 13.5px var(--font-body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fp-sug small { font-size: 11.5px; color: var(--muted); }
.fp-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 40px; padding: 8px; border: 1px dashed var(--line); border-radius: 8px; }
.fp-chip { display: inline-flex; align-items: center; gap: 2px; padding: 3px 4px 3px 10px; border-radius: 999px; background: #b83227; color: #fff; font: 600 13px var(--font-body); max-width: 100%; }
.fp-chip.k { background: var(--ink); color: var(--sheet); }
.fp-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 180px; }
.fp-chip button { border: 0; background: transparent; color: inherit; cursor: pointer; font: 700 13px var(--font-body); padding: 0 5px; opacity: .8; }
.fp-chip button:hover { opacity: 1; }
.fp-sep { color: var(--muted); font-weight: 700; }
.fp-empty { color: var(--muted); font-size: 13px; }
.fp-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 13.5px; }
.fp-row select, .fp-row input { min-width: 0; }
.fp-out { display: grid; gap: 4px; font: 13px ui-monospace, Consolas, monospace; }
.fp-out div { padding: 6px 10px; border-radius: 6px; background: var(--paper, rgba(0,0,0,.03)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fp-msg { font-size: 13px; color: #b83227; min-height: 0; }
`;

const KEYS = /ma|ten|ho|code|mnv|msnv|phong|bo phan|so|khach|nhan vien|don vi|hop dong|lop|chuc vu|kinh gui/;

/* tách dòng và ô giống hệt pageLines của app, kèm vị trí từng ô */
export async function readCells(page) {
  const tc = await page.getTextContent();
  const items = tc.items.filter((it) => it.str && it.str.trim() !== "");
  const lines = [];
  for (const it of items) {
    const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 8;
    let ln = lines.find((l) => Math.abs(l.y - y) <= Math.max(2, h * 0.35));
    if (!ln) { ln = { y, items: [] }; lines.push(ln); }
    ln.items.push({ x, y, h, w: it.width, s: it.str, cw: it.width / Math.max(1, it.str.length) });
  }
  lines.sort((a, b) => b.y - a.y);
  const out = [];
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    let txt = "", end = null, cur = null; const cells = [];
    const open = (it) => { cur = { s: "", x0: it.x, x1: it.x + it.w, y: it.y, h: it.h }; cells.push(cur); };
    for (const it of l.items) {
      if (end !== null) {
        const gap = it.x - end;
        if (gap > it.cw * 3) { txt += "   "; open(it); }
        else if (gap > it.cw * 0.25 && !txt.endsWith(" ") && !it.s.startsWith(" ")) { txt += " "; cur.s += " "; }
      } else open(it);
      txt += it.s; cur.s += it.s; cur.x1 = Math.max(cur.x1, it.x + it.w); cur.h = Math.max(cur.h, it.h); cur.y = Math.min(cur.y, it.y);
      end = it.x + it.w;
    }
    out.push({ text: txt.replace(/\s+$/, ""), cells });
  }
  return { text: out.map((l) => l.text).join("\n"), lines: out };
}
export const clean = (x) => String(x).trim().replace(/^[:;.\-|_ ]+|[:;.\-|_ ]+$/g, "").replace(/(?<![\d.,])\d(?: \d){4,}(?![\d.,])/g, (d) => d.replace(/ /g, ""));
export const labelish = (t) => { const s = clean(t); return s.length >= 2 && s.length <= 45 && /\p{L}/u.test(s) && (s.match(/\d/g) || []).length <= 3 && !/^\d/.test(s); };

export function createPicker(D, host, opts = {}) {
  const { $, esc, fold } = D;
  if (!document.getElementById("fpCss")) { const st = document.createElement("style"); st.id = "fpCss"; st.textContent = CSS; document.head.appendChild(st); }
  const id = "fp" + Math.random().toString(36).slice(2, 7);
  host.innerHTML = `<div class="fp">
    <div class="fp-head"><b>Bấm vào thông tin trên trang để đặt tên file</b><small>VD: bấm vào mã nhân viên rồi bấm vào họ tên. Hoặc chọn nhanh ở phần Gợi ý.</small></div>
    <div class="fp-wrap">
      <div class="fp-pv"><div class="fp-zoom"><button type="button" id="${id}Zo" title="Thu nhỏ">−</button><b id="${id}Zv">100%</b><button type="button" id="${id}Zi" title="Phóng to">+</button><button type="button" id="${id}Zf">Vừa khung</button><span>· bấm vào ô thông tin trên trang để chọn</span></div>
      <div class="fp-page" id="${id}Page"><div class="fp-in"><canvas id="${id}Cv"></canvas><div class="fp-ov" id="${id}Ov"></div></div></div></div>
      <div class="fp-side">
        <div><div class="fp-t">Gợi ý</div><div class="fp-sug" id="${id}Sug"></div></div>
        <div><div class="fp-t">Tên file gồm</div><div class="fp-chips" id="${id}Chips"></div></div>
        <div class="fp-row"><button class="btn sm" type="button" id="${id}Stt">+ Số thứ tự</button>${opts.tengoc ? `<button class="btn sm" type="button" id="${id}Goc">+ Tên file gốc</button>` : ""}
          <label>Nối bằng <select id="${id}Sep"><option value="_">_ gạch dưới</option><option value=" - ">- gạch ngang</option><option value=" ">khoảng trắng</option></select></label></div>
        <div class="fp-row"><label style="display:flex;gap:6px;align-items:center;flex:1">Thêm chữ phía trước <input type="text" id="${id}Pre" placeholder="VD: PhieuLuong_T12" spellcheck="false" style="flex:1"></label></div>
        <p class="fp-msg" id="${id}Msg"></p>
        <div><div class="fp-t">Tên file của các trang đầu</div><div class="fp-out" id="${id}Out"></div></div>
      </div>
    </div>
  </div>`;
  const E = (k) => document.getElementById(id + k);
  const st = { pages: [], chips: [], fields: new Map(), sample: [] };

  /* nhãn "ổn định": có mặt ở nhiều trang (không phải dữ liệu riêng của 1 người) */
  function stable(label) {
    if (st.sample.length < 2) return true;
    return st.sample.filter((t) => labelCells(t, label, fold).length).length >= 2;
  }
  /* tìm nhãn bên trái cùng dòng để lấy được ô này ở mọi trang */
  function fieldOf(line, k) {
    const cell = clean(line.cells[k].s); if (!cell) return null;
    // nhãn và giá trị cùng 1 ô: "Họ và tên: NGUYỄN VĂN AN"
    const m = /^([^:：]{2,45})[:：]\s*(.+)$/.exec(cell);
    if (m && labelish(m[1]) && stable(clean(m[1]))) {
      const lb = clean(m[1]), cells = labelCells(st.pages[0].text, lb, fold);
      if (cells[0] && cells[0] === clean(m[2])) return { label: lb, idx: 0, value: cells[0] };
    }
    for (let j = k - 1; j >= 0; j--) {
      const lb = clean(line.cells[j].s);
      if (!labelish(lb) || !stable(lb)) continue;
      const cells = labelCells(st.pages[0].text, lb, fold), idx = k - j - 1;
      if (idx < 5 && cells[idx] === cell) return { label: lb, idx, value: cell };
    }
    return null;
  }
  /* thông tin thay đổi giữa các trang (mã NV, họ tên…), bỏ qua tiêu đề cột cố định */
  function varies(f) {
    const vals = new Set();
    for (const t of st.sample) { const c = labelCells(t, f.label, fold); if (c.length > f.idx) vals.add(c[f.idx]); }
    return vals.size >= 2 || st.sample.filter((t) => labelCells(t, f.label, fold).length).length < 2;
  }
  /* chữ in sẵn trên mẫu (có ở hầu hết các trang) thì không phải thông tin cần lấy */
  function printed(v) {
    if (st.sample.length < 3) return false;
    const fv = fold(v); return st.sample.filter((t) => fold(t).includes(fv)).length >= Math.ceil(st.sample.length * 0.8);
  }
  const keyOf = (f) => f.label + "#" + f.idx;
  const nameOf = (f) => (f.idx ? `ô ${f.idx + 1} sau "${f.label}"` : `"${f.label}"`);

  function build() {
    // map nhãn -> nhan1/nhan2
    const labels = [];
    for (const c of st.chips) if (c.t === "f" && !labels.includes(c.f.label)) labels.push(c.f.label);
    if (labels.length > 2) return { err: "Chỉ chọn được thông tin theo tối đa 2 nhãn khác nhau. Hãy bỏ bớt 1 thông tin." };
    const sep = E("Sep").value, pre = E("Pre").value.trim();
    const parts = st.chips.map((c) => c.t === "stt" ? "{stt}" : c.t === "goc" ? "{tengoc}" : `{nhan${labels.indexOf(c.f.label) + 1}${c.f.idx ? "_" + (c.f.idx + 1) : ""}}`);
    return { label1: labels[0] || "", label2: labels[1] || "", tpl: (pre ? pre + sep : "") + parts.join(sep) };
  }
  function render() {
    // ô trên trang
    E("Ov").querySelectorAll(".fp-cell").forEach((b) => { const n = st.chips.findIndex((c) => c.t === "f" && keyOf(c.f) === b.dataset.fk); b.classList.toggle("on", n >= 0); b.dataset.n = n >= 0 ? n + 1 : ""; });
    E("Sug").querySelectorAll("button").forEach((b) => b.classList.toggle("on", st.chips.some((c) => c.t === "f" && keyOf(c.f) === b.dataset.fk)));
    const sep = E("Sep").value.trim() || "␣";
    E("Chips").innerHTML = st.chips.length ? st.chips.map((c, i) => (i ? `<span class="fp-sep">${esc(sep)}</span>` : "") + `<span class="fp-chip${c.t === "f" ? "" : " k"}" title="${c.t === "f" ? esc(nameOf(c.f)) : ""}">
        ${i ? `<button type="button" data-l="${i}" aria-label="Chuyển sang trái">‹</button>` : ""}<span>${esc(c.t === "stt" ? "Số thứ tự" : c.t === "goc" ? "Tên file gốc" : c.f.value)}</span>
        ${i < st.chips.length - 1 ? `<button type="button" data-r="${i}" aria-label="Chuyển sang phải">›</button>` : ""}<button type="button" data-x="${i}" aria-label="Bỏ">×</button></span>`).join("")
      : `<span class="fp-empty">Chưa chọn thông tin nào</span>`;
    const r = build();
    E("Msg").textContent = r.err || "";
    if (r.err) return;
    // tên file mẫu của vài trang đầu
    const names = [];
    st.sample.forEach((t, i) => {
      if (!r.label1) return;
      const c1 = labelCells(t, r.label1, fold); if (!c1.length) return;
      const c2 = r.label2 ? labelCells(t, r.label2, fold) : [];
      const v = { stt: String(names.length + 1).padStart(3, "0"), tengoc: opts.fileName ? opts.fileName() : "" };
      for (let j = 0; j < 5; j++) { v["nhan1" + (j ? "_" + (j + 1) : "")] = c1[j] || ""; v["nhan2" + (j ? "_" + (j + 1) : "")] = c2[j] || ""; }
      const nm = r.tpl.replace(/\{(nhan[12](?:_[2-5])?|stt|tengoc)\}/g, (_, k) => v[k] || "").replace(/[\\/:*?"<>|\r\n\t]/g, " ").replace(/\s+/g, " ").trim();
      if (names.length < 3) names.push(nm + ".pdf");
    });
    E("Out").innerHTML = names.length ? names.map((n) => `<div title="${esc(n)}">${esc(n)}</div>`).join("") : `<div>${st.chips.length ? "Chọn thêm 1 thông tin có trên trang" : "—"}</div>`;
    if (r.label1) opts.onApply && opts.onApply(r);
  }
  function toggle(f) {
    const i = st.chips.findIndex((c) => c.t === "f" && keyOf(c.f) === keyOf(f));
    if (i >= 0) st.chips.splice(i, 1); else st.chips.push({ t: "f", f });
    render();
  }
  E("Chips").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset, a = st.chips;
    if (d.x !== undefined) a.splice(+d.x, 1);
    if (d.l !== undefined) { const i = +d.l; [a[i - 1], a[i]] = [a[i], a[i - 1]]; }
    if (d.r !== undefined) { const i = +d.r; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }
    render();
  });
  E("Stt").addEventListener("click", () => { if (!st.chips.some((c) => c.t === "stt")) st.chips.unshift({ t: "stt" }); render(); });
  if (opts.tengoc) E("Goc").addEventListener("click", () => { if (!st.chips.some((c) => c.t === "goc")) st.chips.unshift({ t: "goc" }); render(); });
  E("Sep").addEventListener("change", render); E("Pre").addEventListener("input", render);
  E("Sug").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.more) return showSug(true); toggle(st.fields.get(b.dataset.fk)); });
  E("Ov").addEventListener("click", (e) => { const b = e.target.closest(".fp-cell"); if (b) toggle(st.fields.get(b.dataset.fk)); });

  function showSug(all) {
    const sug = st.sug || [], N = 10;
    E("Sug").innerHTML = sug.length ? (all ? sug : sug.slice(0, N)).map((f) => `<button type="button" data-fk="${esc(keyOf(f))}"><b>${esc(f.value)}</b><small>${esc(nameOf(f))}</small></button>`).join("")
      + (!all && sug.length > N ? `<button type="button" class="fp-more" data-more="1">+ ${sug.length - N} thông tin khác…</button>` : "")
      : '<span class="fp-empty">Không thấy thông tin nào thay đổi giữa các trang (mã, họ tên…). Có thể file chỉ là hồ sơ của 1 người, hoặc dùng mục "Gõ nhãn bằng tay".</span>';
    render();
  }
  /* vẽ trang 1 theo mức phóng, đặt lại các ô bấm được */
  async function draw() {
    const page = st.page1; if (!page) return;
    const box = E("Page"), base = page.getViewport({ scale: 1 });
    const fit = Math.max(0.6, ((box.clientWidth || 600) - 4) / base.width);
    const scale = fit * st.zoom;
    const vp = page.getViewport({ scale }), cv = E("Cv"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + "px"; cv.style.height = vp.height + "px";
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (st.rtask) try { st.rtask.cancel(); } catch {}
    st.rtask = page.render({ canvasContext: ctx, viewport: vp });
    try { await st.rtask.promise; } catch { return; }
    const T = vp.transform, P = (x, y) => [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]];
    E("Ov").style.width = vp.width + "px"; E("Ov").style.height = vp.height + "px";
    E("Ov").innerHTML = st.cells.map(({ key, f, c }) => {
      const [x0, yTop] = P(c.x0, c.y + c.h * 0.95), [x1, yBot] = P(c.x1, c.y - c.h * 0.28);
      return `<button type="button" class="fp-cell" data-fk="${esc(key)}" title="${esc(f.value)} (${esc(nameOf(f))})" style="left:${Math.min(x0, x1) - 2}px;top:${Math.min(yTop, yBot) - 2}px;width:${Math.abs(x1 - x0) + 4}px;height:${Math.abs(yBot - yTop) + 4}px"></button>`;
    }).join("");
    E("Zv").textContent = Math.round(st.zoom * 100) + "%";
    render();
  }
  const zoomTo = (z) => { st.zoom = Math.min(3, Math.max(0.5, Math.round(z * 100) / 100)); draw(); };
  E("Zi").addEventListener("click", () => zoomTo((st.zoom || 1) + 0.25));
  E("Zo").addEventListener("click", () => zoomTo((st.zoom || 1) - 0.25));
  E("Zf").addEventListener("click", () => zoomTo(1));
  E("Page").addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomTo((st.zoom || 1) * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => st.page1 && draw(), 200); }).observe(E("Page"));

  async function load(bytes, extra = []) {
    if (st.task) { try { await st.task.destroy(); } catch {} st.task = null; st.page1 = null; }
    st.chips = []; st.fields.clear(); st.pages = []; st.sample = []; st.cells = []; st.sug = [];
    E("Sug").innerHTML = '<span class="fp-empty">Đang đọc trang…</span>'; E("Ov").innerHTML = ""; E("Out").innerHTML = "";
    let task;
    try {
      task = D.pdfjsLib.getDocument({ data: bytes.slice() });
      const pdf = await task.promise, n = Math.min(pdf.numPages, 6);
      for (let p = 1; p <= n; p++) { const pg = await pdf.getPage(p); const r = await readCells(pg); st.pages.push(r); st.sample.push(r.text); if (p > 1) pg.cleanup(); }
      // file ít trang (mỗi file 1 hóa đơn/1 phiếu): lấy thêm trang 1 của vài file khác để biết thông tin nào thay đổi
      for (const eb of extra.slice(0, Math.max(0, 6 - n))) {
        try { const t2 = D.pdfjsLib.getDocument({ data: eb.slice() }), d2 = await t2.promise; st.sample.push((await readCells(await d2.getPage(1))).text); await t2.destroy(); } catch {}
      }
      if (D.isImagePage(st.pages[0].text)) {
        E("Sug").innerHTML = '<span class="fp-empty">File scan (ảnh chụp): chưa bấm chọn được trên trang. Dùng mục "Gõ nhãn bằng tay" bên dưới.</span>';
        await task.destroy(); render(); return;
      }
      // ô bấm được + gợi ý
      st.page1 = await pdf.getPage(1); st.cells = [];
      const sug = [];
      st.pages[0].lines.forEach((line) => line.cells.forEach((c, k) => {
        const f = fieldOf(line, k); if (!f || !varies(f) || printed(f.value)) return;
        const key = keyOf(f); if (st.fields.has(key)) return;
        st.fields.set(key, f); st.cells.push({ key, f, c }); sug.push(f);
      }));
      const money = (v) => /\d{1,3}([.,]\d{3})+/.test(v) || /^[\d\s.,%/-]+$/.test(v);
      const isMst = (f) => /^\d{10}(?:-?\d{3})?$/.test(f.value.replace(/\s/g, "")) || /ma so thue|\bmst\b|tax ?code/.test(fold(f.label));
      const score = (f) => (isMst(f) ? 3 : 0) + (KEYS.test(fold(f.label)) ? 2 : 0) + (money(f.value) && !isMst(f) ? -3 : 0) + (f.label.length > 30 ? -1 : 0);
      sug.sort((a, b) => score(b) - score(a));
      st.sug = sug; showSug(false);
      st.zoom = 1; await draw();
      st.task = task;
    } catch (e) { console.error(e); E("Sug").innerHTML = '<span class="fp-empty">Không đọc được trang 1 của file này.</span>'; try { task && task.destroy(); } catch {} }
    render();
  }
  return { load, refresh: render, clear() { st.chips = []; render(); } };
}
