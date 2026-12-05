/* =====================================================================
   Đọc bố cục trang PDF: dòng chữ, đoạn văn, căn lề, đậm/nghiêng, bảng.
   Dùng cho PDF sang Word / Excel. Trang scan: dùng OCR (vị trí từng từ).
   ===================================================================== */

/* ---------- 1. Lấy các "mảnh chữ" của trang ---------- */
async function textPieces(page) {
  try { await page.getOperatorList(); } catch {}          // để biết tên font (đậm, nghiêng)
  const vp = page.getViewport({ scale: 1 }), H = vp.height;
  const tc = await page.getTextContent();
  const fontInfo = {};
  const out = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue;
    if (!fontInfo[it.fontName]) {
      let name = "";
      try { name = page.commonObjs.get(it.fontName)?.name || ""; } catch {}
      fontInfo[it.fontName] = { bold: /bold|black|heavy|semibold|demi|,b\b|-b\b/i.test(name), italic: /italic|oblique|,i\b|-i\b/i.test(name), sans: /arial|helvet|sans|tahoma|verdana|calibri|segoe|roboto|inter\b/i.test(name) };
    }
    const [a, b, c, d, e, f] = it.transform;
    if (Math.abs(b) > Math.abs(a) * 0.3) continue;          // bỏ chữ xoay dọc
    const size = Math.hypot(c, d) || Math.abs(d) || 10;
    // toạ độ theo khung nhìn (gốc trên-trái), có xét trang bị xoay
    const [ta, tb, tc2, td, te, tf] = vp.transform;
    const x0 = ta * e + tc2 * f + te, y0 = tb * e + td * f + tf;
    out.push({ s: it.str.normalize("NFC"), x0, x1: x0 + it.width, base: y0, size, ...fontInfo[it.fontName] });
  }
  return { w: vp.width, h: vp.height, pieces: out };
}
/* ---------- 1b. Làm sạch ảnh scan: bỏ viền đen/bóng gáy/ngón tay, tách trang đôi, làm rõ chữ ---------- */
export function cleanScan(src) {
  const W = src.width, H = src.height, x = src.getContext("2d", { willReadFrequently: true });
  const id = x.getImageData(0, 0, W, H), d = id.data, g = new Uint8Array(W * H);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  // 1) lưới ô 8px: ô tối nối ra mép ảnh = nền đen của máy scan / bóng gáy / tay
  const B = 8, bw = Math.ceil(W / B), bh = Math.ceil(H / B), mean = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let s = 0, n = 0;
    for (let y = by * B; y < Math.min(H, by * B + B); y++) for (let xx = bx * B; xx < Math.min(W, bx * B + B); xx++) { s += g[y * W + xx]; n++; }
    mean[by * bw + bx] = s / n;
  }
  const bg = new Uint8Array(bw * bh), st = [];
  const dark = (k) => mean[k] < 125;
  for (let bx = 0; bx < bw; bx++) { st.push(bx, (bh - 1) * bw + bx); }
  for (let by = 0; by < bh; by++) { st.push(by * bw, by * bw + bw - 1); }
  while (st.length) {
    const k = st.pop(); if (bg[k] || !dark(k)) continue; bg[k] = 1;
    const bx = k % bw, by = (k / bw) | 0;
    if (bx > 0) st.push(k - 1); if (bx < bw - 1) st.push(k + 1); if (by > 0) st.push(k - bw); if (by < bh - 1) st.push(k + bw);
  }
  // nới vùng nền thêm 2 ô để xóa viền xám chuyển tiếp
  const bg2 = bg.slice();
  for (let k = 0; k < bg.length; k++) if (bg[k]) { const bx = k % bw, by = (k / bw) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = bx + dx, Y = by + dy; if (X >= 0 && Y >= 0 && X < bw && Y < bh) bg2[Y * bw + X] = 1; } }
  // 2) khung giấy = các ô không phải nền
  let x0 = bw, x1 = -1, y0 = bh, y1 = -1;
  for (let k = 0; k < bg2.length; k++) if (!bg2[k]) { const bx = k % bw, by = (k / bw) | 0; if (bx < x0) x0 = bx; if (bx > x1) x1 = bx; if (by < y0) y0 = by; if (by > y1) y1 = by; }
  if (x1 < 0) return [{ canvas: src, ox: 0, oy: 0 }];
  // 3) trang đôi (2 trang sách trên 1 ảnh): chia ở cột ít chữ nhất quanh giữa
  const regions = [];
  const pw = x1 - x0 + 1, ph = y1 - y0 + 1;
  if (pw / ph > 1.18) {
    const ink = new Float32Array(pw);
    for (let bx = x0; bx <= x1; bx++) { let c = 0; for (let by = y0; by <= y1; by++) { const k = by * bw + bx; if (bg2[k] || mean[k] < 235) c++; } ink[bx - x0] = c; }
    let best = -1, bv = Infinity;
    for (let i = Math.floor(pw * 0.4); i <= Math.ceil(pw * 0.6); i++) {
      let v = 0; for (let t = -2; t <= 2; t++) v += ink[Math.min(pw - 1, Math.max(0, i + t))];
      v += Math.abs(i - pw / 2) * 0.02 * ph;   // ưu tiên gần giữa
      if (v < bv) { bv = v; best = i; }
    }
    const m = x0 + (best < 0 ? Math.floor(pw / 2) : best);
    regions.push([x0, y0, m, y1], [m + 1, y0, x1, y1]);
  } else regions.push([x0, y0, x1, y1]);
  // 4) mỗi vùng: chữ đen trên nền trắng (ngưỡng thích nghi theo độ sáng xung quanh)
  const ii = new Uint32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += g[y * W + xx]; ii[(y + 1) * (W + 1) + xx + 1] = ii[y * (W + 1) + xx + 1] + row; } }
  const R = Math.max(12, Math.round(Math.min(W, H) / 90));
  // chỉ làm rõ chữ (đen/trắng thích nghi) khi là ảnh xám/màu; ảnh vốn đen trắng thì giữ nguyên để không sinh hạt nhiễu
  let mid = 0, tot = 0;
  for (let j = 0; j < g.length; j += 7) { tot++; if (g[j] > 70 && g[j] < 185) mid++; }
  const binar = globalThis.__BINAR ?? false;   // thử nghiệm: giữ ảnh xám cho kết quả đọc tốt hơn cả với sách scan xám lẫn đen trắng
  return regions.map(([a, b, c2, e]) => {
    const X0 = a * B, Y0 = b * B, X1 = Math.min(W, (c2 + 1) * B), Y1 = Math.min(H, (e + 1) * B), w = X1 - X0, h = Y1 - Y0;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d"), out = cx.createImageData(w, h), o = out.data;
    for (let y = 0; y < h; y++) {
      const Y = y + Y0, ya = Math.max(0, Y - R), yb = Math.min(H, Y + R + 1);
      for (let xx = 0; xx < w; xx++) {
        const X = xx + X0, k = ((Y / B) | 0) * bw + ((X / B) | 0), p = (y * w + xx) * 4;
        let v = 255;
        if (!bg2[k] && !binar) v = g[Y * W + X];
        else if (!bg2[k]) {
          const xa = Math.max(0, X - R), xb = Math.min(W, X + R + 1);
          const sum = ii[yb * (W + 1) + xb] - ii[ya * (W + 1) + xb] - ii[yb * (W + 1) + xa] + ii[ya * (W + 1) + xa];
          const m = sum / ((yb - ya) * (xb - xa)), gv = g[Y * W + X];
          v = gv < m * 0.86 && gv < 215 ? 0 : 255;
        }
        o[p] = o[p + 1] = o[p + 2] = v; o[p + 3] = 255;
      }
    }
    cx.putImageData(out, 0, 0);
    return { canvas: cv, ox: X0, oy: Y0 };
  });
}
/* ---------- 1c. Lọc chữ rác của OCR ---------- */
const LEADER = /^(?=.*[.…·])[.·…,:;'"`\-–—~_=*]{4,}$/;   // dòng chấm (có dấu chấm, ≥4 ký tự); "--" trong câu giữ nguyên
function isLeaderJunk(w) {
  const t = w.replace(/\d+$/, "");
  if (!t) return false;
  if (LEADER.test(t)) return true;
  // dòng chấm mục lục bị đọc thành "nnneeeenrnrr..."
  return t.length >= 6 && /^[.·…,:;'`\-–—~_nrmeuctwvsGC]+$/.test(t) && (/[rn]{4}|(.)\1\1\1|[.]{5,}/.test(t))
    || /^[A-Za-z€]{16,}$/.test(t.replace(/[.,:;'`\-–—~_]/g, ""));   // chuỗi chữ Latin rất dài liền không dấu: rác của dòng chấm

}
/* sửa lỗi đọc nhầm hay gặp: chữ "v" đầu từ bị đọc thành u/o (uề -> về), số 5 thành S (5artre) */
const V_WORDS = "về và với vẫn văn vấn việc viết vậy vào vẻ vừa vợ vai vẽ vật vị vì ví vùng vượt vững vui vô vốn vòng vẹn vụ vực vây vận vấp vết vệ viên viện vinh vĩnh võ vua vương vườn vay vắng vắt vần vẫy vĩ vỡ vội vốn vọng vọng vớ vờ vở vỡ vợt vú vũ vụn vườn vướng vừng vững vị vịnh vì vĩ vô vổ vỏ vốc vội vơ vấn vật vẻ vế vệt".split(" ");
const U_FIX = new Map(), O_OK = new Set("oà oai oái oan oán oản oang oanh oát oi oí ói om on ong oằn oe oé oẹ".split(" ")), U_OK = new Set("uốn uống uổng uất uẩn uế uể ủ ú ù ụ uy ui um un ung út úp ụp uôm ùa úa".split(" "));
for (const v of V_WORDS) { if (!U_OK.has("u" + v.slice(1))) U_FIX.set("u" + v.slice(1), v); if (!O_OK.has("o" + v.slice(1))) U_FIX.set("o" + v.slice(1), v); }
function fixWord(s) {
  const m = s.match(/^([“"(‘']?)([\p{L}]+)([^\p{L}]*)$/u);
  if (m) {
    const low = m[2].toLowerCase(), v = m[2].length > 1 && m[2] === m[2].toUpperCase() ? null : U_FIX.get(low);   // bỏ qua chữ IN HOA (tiêu đề)
    if (v) return m[1] + (m[2][0] === m[2][0].toUpperCase() && m[2][0] !== m[2][0].toLowerCase() ? v[0].toUpperCase() + v.slice(1) : v) + m[3];
  }
  return s.replace(/(^|[“"(])5(?=\p{Ll}{2,})/u, "$1S");
}
function cleanWords(words) {
  const out = [];
  for (const w of words) {
    let s = w.s;
    if (isLeaderJunk(s)) {
      const num = (s.match(/\d+$/) || [""])[0], last = out[out.length - 1];
      if (last && last.lead) { last.x1 = w.x1; if (num) last.num = num; continue; }
      out.push({ ...w, s: "", lead: true, num }); continue;
    }
    // rác dòng chấm dính sau chữ: "HẰN:-ssssssesitsiisse..."
    const g = s.match(/^(.*?\p{L}[^A-Za-z€]*?)([-:.~_]*[A-Za-z€]{16,}.*)$/u);
    if (g && (/^[-:.~_]/.test(g[2]) || !/[A-Za-z]$/.test(g[1]))) { out.push({ ...w, s: fixWord(g[1].replace(/[-:.~_]+$/, "")) }); out.push({ ...w, s: "", lead: true, num: (g[2].match(/\d+$/) || [""])[0] }); continue; }
    // dấu chấm dẫn dính vào cuối từ: "người.........--"
    const m = s.match(/^(.*?[\p{L}\p{N})])([.·…\-–~_]{4,}.*)$/u);
    if (m && isLeaderJunk(m[2].replace(/^[.·…]+/, "...") )) { out.push({ ...w, s: m[1] }); out.push({ ...w, s: "", lead: true, num: (m[2].match(/\d+$/) || [""])[0] }); continue; }
    if (w.conf < 30 && !/[\p{L}\p{N}]{2,}/u.test(s)) continue;            // mảnh rác không chắc chắn
    // số 0 lẫn trong chữ in hoa: SIM0NE -> SIMONE, Đ0ẠN -> ĐOẠN
    if (/\p{L}/u.test(s) && /0/.test(s) && !/\d{2,}/.test(s.replace(/0(?=\p{L})|(?<=\p{L})0/gu, ""))) s = s.replace(/(?<=\p{Lu})0|0(?=\p{Lu})/gu, "O").replace(/(?<=\p{Ll})0|0(?=\p{Ll})/gu, "o");
    out.push({ ...w, s: fixWord(s) });
  }
  return out.map((w) => (w.lead ? { ...w, s: "........" + (w.num ? " " + w.num : "") } : w));
}
async function ocrPieces(page, worker) {
  const vp1 = page.getViewport({ scale: 1 });
  // ảnh đủ nét cho chữ nhỏ, nhưng không quá lớn (trang đôi khổ ngang)
  const k = Math.min(300 / 72, 3400 / Math.max(vp1.width, vp1.height)), vp = page.getViewport({ scale: k });
  const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: x, viewport: vp }).promise;
  let parts;
  try { parts = cleanScan(c); } catch (e) { console.warn(e); parts = [{ canvas: c, ox: 0, oy: 0 }]; }
  await worker.setParameters({ tessedit_pageseg_mode: "3" });
  const res = [];
  let lid = 0;
  for (const pt of parts) {
    const r = await worker.recognize(pt.canvas, {}, { text: true, blocks: true });
    const lines = [];
    for (const bl of r.data.blocks || []) for (const p of bl.paragraphs || []) for (const l of p.lines || []) {
      const ws = [];
      for (const w of l.words || []) {
        let s = (w.text || "").normalize("NFC").trim().replace(/^[|_]+|[|_]+$/g, ""); if (!s || /^[|_\[\]]+$/.test(s)) continue;   // đường kẻ bảng bị đọc thành | _
        const bb = w.bbox;
        ws.push({ s, x0: bb.x0 / k, x1: bb.x1 / k, conf: w.confidence ?? 90 });
      }
      const conf = ws.length ? ws.reduce((a, w) => a + w.conf, 0) / ws.length : 0;
      if (!ws.length || conf < 38) continue;                                  // cả dòng là nhiễu (vết bẩn, bóng tối)
      const size = Math.max(6, Math.min(30, ((l.bbox.y1 - l.bbox.y0) / k) * 0.78));
      lid++;
      lines.push(...cleanWords(ws).map((w) => ({ s: w.s, x0: w.x0, x1: w.x1, base: l.bbox.y1 / k, size, bold: false, italic: false, ocr: true, lid })));
    }
    res.push({ w: pt.canvas.width / k, h: pt.canvas.height / k, pieces: lines });
    if (pt.canvas !== c) pt.canvas.width = pt.canvas.height = 0;
  }
  c.width = c.height = 0;
  if (res.length === 1 && parts[0].canvas === c) res[0].w = vp1.width, res[0].h = vp1.height;
  return res;
}

/* ---------- 1d. Dòng chữ của trang cho công cụ Sửa PDF (toạ độ pt, gốc trên-trái, theo hướng hiển thị gốc) ---------- */
function linesWithChars(lines) {
  return lines.map((l) => {
    const chars = [];
    l.items.forEach((it, k) => {
      if (k && it.x0 - l.items[k - 1].x1 > l.size * 0.12 && !/\s$/.test(l.items[k - 1].s)) chars.push({ c: " ", x0: l.items[k - 1].x1, x1: it.x0 });
      const n = [...it.s].length, w = (it.x1 - it.x0) / Math.max(1, n);
      [...it.s].forEach((c, j) => chars.push({ c, x0: it.x0 + j * w, x1: it.x0 + (j + 1) * w }));
    });
    const it0 = l.items[0] || {};
    return { text: chars.map((c) => c.c).join(""), chars, x0: l.x0, x1: l.x1, base: l.base, size: l.size, top: l.base - l.size, bold: !!it0.bold, italic: !!it0.italic, sans: !!it0.sans, ocr: !!it0.ocr };
  }).filter((l) => l.text.trim());
}
export async function pageTextLines(page) {
  const r = await textPieces(page);
  return linesWithChars(toLines(r.pieces, r.w));
}
export async function ocrTextLines(page, worker) {
  const vp1 = page.getViewport({ scale: 1 }), k = Math.min(300 / 72, 3200 / Math.max(vp1.width, vp1.height)), vp = page.getViewport({ scale: k });
  const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: x, viewport: vp }).promise;
  await worker.setParameters({ tessedit_pageseg_mode: "3" });
  const res = await worker.recognize(c, {}, { text: true, blocks: true });
  c.width = c.height = 0;
  const pieces = []; let lid = 0;
  for (const bl of res.data.blocks || []) for (const p of bl.paragraphs || []) for (const l of p.lines || []) {
    lid++;
    const ws = (l.words || []).filter((w) => (w.confidence ?? 90) >= 30 && (w.text || "").trim());
    if (!ws.length) continue;
    const size = Math.max(6, Math.min(40, ((l.bbox.y1 - l.bbox.y0) / k) * 0.78));
    for (const w of ws) pieces.push({ s: fixWord((w.text || "").normalize("NFC").trim()), x0: w.bbox.x0 / k, x1: w.bbox.x1 / k, base: l.bbox.y1 / k - size * 0.18, size, bold: false, italic: false, ocr: true, lid });
  }
  return linesWithChars(toLines(pieces, vp1.width));
}

/* ---------- 2. Ghép thành dòng và các đoạn trong dòng ---------- */
function toLines(pieces, W) {
  pieces.sort((a, b) => a.base - b.base || a.x0 - b.x0);
  const lines = [], byLid = new Map();
  for (const p of pieces) {
    if (p.lid) {   // OCR đã chia dòng sẵn: giữ nguyên, tránh trộn 2 dòng khi trang scan bị nghiêng
      let ln = byLid.get(p.lid);
      if (!ln) { ln = { base: p.base, size: p.size, items: [] }; lines.push(ln); byLid.set(p.lid, ln); }
      ln.items.push(p); continue;
    }
    let ln = null;
    for (let i = lines.length - 1; i >= 0 && i >= lines.length - 4; i--) {
      const L = lines[i]; if (Math.abs(L.base - p.base) <= Math.max(L.size, p.size) * 0.45) { ln = L; break; }
    }
    if (!ln) { ln = { base: p.base, size: p.size, items: [] }; lines.push(ln); }
    ln.items.push(p); ln.size = Math.max(ln.size, p.size);
  }
  for (const ln of lines) {
    ln.items.sort((a, b) => a.x0 - b.x0);
    const segs = []; let cur = null;
    for (const it of ln.items) {
      const gap = cur ? it.x0 - cur.x1 : 0;
      if (!cur || gap > Math.max(ln.size * 1.5, 14)) { cur = { x0: it.x0, x1: it.x1, runs: [], text: "" }; segs.push(cur); }
      else if ((gap > ln.size * 0.12 || it.ocr) && !/\s$/.test(cur.text) && !/^\s/.test(it.s)) { addRun(cur, " ", it); }
      addRun(cur, it.s, it); cur.x1 = Math.max(cur.x1, it.x1);
    }
    segs.forEach((s) => { s.text = s.text.replace(/\s+/g, " ").trim(); });
    ln.segs = segs.filter((s) => s.text);
    ln.x0 = ln.segs.length ? ln.segs[0].x0 : 0; ln.x1 = ln.segs.length ? ln.segs[ln.segs.length - 1].x1 : 0;
    ln.fsegs = fineSegs(ln);
    ln.top = ln.base - ln.size;
  }
  return lines.filter((l) => l.segs.length);
}
/* tách mịn: mỗi ô bảng thường là một mảnh chữ riêng, cách nhau > ~1 cỡ chữ */
function fineSegs(l) {
  const segs = []; let cur = null;
  for (const it of l.items) {
    const gap = cur ? it.x0 - cur.x1 : 0;
    if (!cur || gap > Math.max(l.size * 0.9, 3)) { cur = { x0: it.x0, x1: it.x1, runs: [], text: "" }; segs.push(cur); }
    else if ((gap > l.size * 0.12 || it.ocr) && !/\s$/.test(cur.text) && !/^\s/.test(it.s)) addRun(cur, " ", it);
    addRun(cur, it.s, it); cur.x1 = Math.max(cur.x1, it.x1);
  }
  segs.forEach((x) => { x.text = x.text.replace(/\s+/g, " ").trim(); x.runs = cleanRuns(x.runs); });
  return segs.filter((x) => x.text);
}
function addRun(seg, text, it) {
  const last = seg.runs[seg.runs.length - 1], size = Math.round(it.size * 2) / 2;
  if (last && last.bold === it.bold && last.italic === it.italic && Math.abs(last.size - size) < 0.6) last.text += text;
  else seg.runs.push({ text, bold: !!it.bold, italic: !!it.italic, size });
  seg.text += text;
}
const cleanRuns = (runs) => {
  const r = runs.map((x) => ({ ...x })); if (!r.length) return r;
  r[0].text = r[0].text.replace(/^\s+/, ""); r[r.length - 1].text = r[r.length - 1].text.replace(/\s+$/, "");
  return r.filter((x) => x.text);
};

export async function readPages(pdfjsLib, bytes, { onProgress, getOcr, getOcrAll, shouldStop } = {}) {
  const task = pdfjsLib.getDocument({ data: bytes.slice() }), pdf = await task.promise, N = pdf.numPages, res = new Array(N + 1);
  let done = 0;
  const tick = (n, scan) => onProgress && onProgress(`Đang đọc trang ${Math.min(N, done + 1)}/${N}${scan ? " (file scan)" : ""}…`, done / N);
  async function one(n, worker) {
    const page = await pdf.getPage(n);
    let r = await textPieces(page);
    if (r.pieces.reduce((a, p) => a + p.s.replace(/\s/g, "").length, 0) < 25 && (worker || getOcr)) {
      tick(n, true);
      const parts = await ocrPieces(page, worker || (await getOcr()));
      res[n] = parts.map((p, i) => ({ n, part: parts.length > 1 ? i + 1 : 0, w: p.w, h: p.h, ocr: true, lines: toLines(p.pieces, p.w) }));
    } else { tick(n, false); res[n] = [{ n, part: 0, w: r.w, h: r.h, ocr: false, lines: toLines(r.pieces, r.w) }]; }
    page.cleanup(); done++;
  }
  try {
    const workers = getOcrAll ? null : [null];
    let next = 1;
    const run = async (w) => { while (next <= N && !(shouldStop && shouldStop())) { const n = next++; await one(n, w); } };
    // lấy bộ đọc khi gặp trang scan đầu tiên; có nhiều bộ đọc thì đọc song song
    const first = await pdf.getPage(1), t1 = await textPieces(first); first.cleanup();
    const scan = t1.pieces.reduce((a, p) => a + p.s.replace(/\s/g, "").length, 0) < 25;
    if (scan && getOcrAll) { const ws = await getOcrAll(); await Promise.all(ws.map((w) => run(w))); }
    else await Promise.all((workers || [null]).map(() => run(null)));
  } finally { await task.destroy(); }
  return res.filter(Boolean).flat();
}

/* ---------- 3a. Văn bản liền mạch (sách, tài liệu scan): đoạn văn nối liền, 1 cỡ chữ, không bảng ---------- */
const norm = (t) => t.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
export function toFlowModel(pages, { pageMarks = true } = {}) {
  // dòng đầu/cuối trang lặp lại nhiều lần (tên sách, tên chương ở đầu trang) và số trang -> bỏ
  const cnt = new Map();
  for (const p of pages) for (const l of [p.lines[0], p.lines[1], p.lines[p.lines.length - 1]]) if (l) { const k = norm(l.segs.map((s) => s.text).join(" ")); cnt.set(k, (cnt.get(k) || 0) + 1); }
  const blocks = [], P = (text, o = {}) => ({ type: "p", align: o.align || "both", first: o.first || 0, left: 0, before: o.before || 0, runs: [{ text, bold: !!o.bold, italic: false, size: o.size || 13 }] });
  for (const pg of pages) {
    if (pageMarks) blocks.push({ ...P(`[Trang ${pg.n}${pg.part ? (pg.part === 1 ? " – trái" : " – phải") : ""}]`, { align: "left", size: 9, before: blocks.length ? 10 : 0 }), mark: pg.n });
    let lines = pg.lines.filter((l, i) => {
      const t = l.segs.map((s) => s.text).join(" ").trim();
      if (!t) return false;
      const edge = i <= 1 || i === pg.lines.length - 1;
      if (edge && /^[\divxlc|.\-–\s]{1,8}$/i.test(t)) return false;            // số trang
      if (edge && t.length < 90 && (cnt.get(norm(t)) || 0) >= (/^\d{1,4}\b|\b\d{1,4}$/.test(t) && pages.length >= 4 ? 2 : 3)) return false;  // tiêu đề chạy đầu trang
      return true;
    });
    if (!lines.length) continue;
    const xs0 = lines.map((l) => l.x0).sort((a, b) => a - b), xs1 = lines.map((l) => l.x1).sort((a, b) => a - b);
    const L = xs0[Math.floor(xs0.length * 0.15)], R = xs1[Math.floor(xs1.length * 0.85)], W = Math.max(1, R - L);
    const sizes = lines.map((l) => l.size).sort((a, b) => a - b), body = sizes[Math.floor(sizes.length / 2)];
    let cur = null;
    const flush = () => { if (cur) { blocks.push(P(cur.text.replace(/\s+/g, " ").trim(), cur.o)); cur = null; } };
    lines.forEach((l, i) => {
      let t = l.segs.map((s) => s.text).join(" ").replace(/\s+/g, " ").trim(); const prev = lines[i - 1];
      // mục lục: sau dòng chấm thường là chữ rác rồi mới tới số trang
      if (/\d\s*$/.test(t)) t = t.replace(/(?:\.{4,}|…{2,}).*$/, (m) => { const num = m.match(/(\d{1,4})\s*$/); return "........ " + (num ? num[1] : ""); }).trim();
      const ind = l.x0 - L, gap = prev ? l.top - prev.base : 0, c = (l.x0 + l.x1) / 2;
      const centered = Math.abs(c - (L + R) / 2) < W * 0.06 && l.x1 - l.x0 < W * 0.75 && ind > W * 0.08;
      const heading = centered || (l.size > body * 1.35 && l.x1 - l.x0 < W * 0.7 && t.length < 90);   // dòng dài cỡ chữ to thường do trang nghiêng, không phải tiêu đề
      const newPara = !cur || heading || cur.heading || gap > body * 1.0 ||
        (ind > body * 0.9 && ind < W * 0.3) ||                                  // dòng đầu đoạn thụt vào
        (prev && prev.x1 < R - W * 0.12 && /[.!?:;…"»)]$/.test(cur.text.trim())) || // dòng trước ngắn và hết câu
        /\.{4,}/.test(t) || /\.{4,}/.test(cur?.text || "");                       // mục lục: mỗi dòng 1 mục
      if (newPara) {
        flush();
        cur = { text: t, heading, o: heading ? { align: "center", bold: true, before: 6 } : { first: ind > body * 0.9 && ind < W * 0.3 ? 28 : 0, before: gap > body * 1.6 ? 6 : 0, align: /\.{4,}/.test(t) ? "left" : "both" } };
      } else {
        // nối dòng: bỏ gạch nối cuối dòng
        cur.text = /[\p{L}]-$/u.test(cur.text) ? cur.text.slice(0, -1) + t : cur.text + " " + t;
      }
    });
    flush();
  }
  const pg0 = pages[0] || { w: 595, h: 842 };
  // khổ giấy A4 lề 2 cm cho dễ đọc, không phụ thuộc ảnh scan
  return { blocks, page: { w: 595.3, h: 841.9 }, L: 56.7, R: 595.3 - 56.7, top: 62, flow: true, src: pg0 };
}

/* ---------- 3. Mô hình văn bản cho Word ---------- */
function margins(pages) {
  const xs0 = [], xs1 = [];
  pages.forEach((p) => p.lines.forEach((l) => { xs0.push(l.x0); xs1.push(l.x1); }));
  xs0.sort((a, b) => a - b); xs1.sort((a, b) => a - b);
  const q = (a, f) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * f))] : 0);
  return { L: q(xs0, 0.06), R: q(xs1, 0.94) };
}
/* các dòng -> đoạn văn trong vùng [L, R] */
function paragraphs(lines, L, R, cell = false) {
  const W = R - L || 1, mid = (L + R) / 2, out = [];
  const alignOf = (l) => {
    const w = l.x1 - l.x0, c = (l.x0 + l.x1) / 2;
    if (cell && Math.abs((l.x0 - L) - (R - l.x1)) < W * 0.12) return "center";
    if (l.x1 > R - W * 0.025 && l.x0 - L < W * 0.15) return w > W * 0.6 ? "both" : "left";   // dòng đầu đoạn thụt vào, chạy hết lề phải
    if (Math.abs(c - mid) < W * 0.035 && l.x0 - L > W * 0.06) return "center";
    if (l.x1 > R - W * 0.03 && l.x0 - L > W * 0.35) return "right";
    return w > W * 0.9 ? "both" : "left";
  };
  let cur = null;
  for (const l of lines) {
    const runs = l.segs.flatMap((s, i) => (i ? [{ text: "\t", bold: false, italic: false, size: l.size }] : []).concat(s.runs));
    const a = alignOf(l);
    const prev = cur && cur.last;
    const gap = prev ? l.top - prev.base : 99;
    const cont = cur && gap < l.size * 0.9 && Math.abs(prev.size - l.size) < 1.2 && (
      (cur.align === "both" || cur.align === "left") && prev.x1 > R - W * 0.08 && l.x0 - L < W * 0.03 ||
      cur.align === "center" && a === "center" && prev.x1 - prev.x0 > W * 0.85 && !!prev.items[0]?.bold === !!l.items[0]?.bold);
    if (cont) {
      const lastRun = cur.runs[cur.runs.length - 1];
      if (lastRun && !/[\s-]$/.test(lastRun.text)) cur.runs.push({ ...runs[0], text: " " });
      cur.runs.push(...runs); cur.last = l;
      if (cur.align === "left" && a === "both") cur.align = "both";
      continue;
    }
    if (cur) out.push(cur);
    const indent = a === "left" || a === "both" ? Math.max(0, l.x0 - L) : 0;
    cur = { type: "p", align: a, first: indent > W * 0.015 && indent < W * 0.2 ? indent : 0, left: indent >= W * 0.2 ? indent : 0, runs, last: l, before: prev ? Math.max(0, gap - l.size * 0.4) : 0, size: l.size };
  }
  if (cur) out.push(cur);
  out.forEach((p) => { p.runs = cleanRuns(p.runs); if (p.align === "both" && p.last && p.last.x1 < R - W * 0.15 && !p.runs.some((r) => r.text.includes(" "))) p.align = "left"; delete p.last; });
  return out.filter((p) => p.runs.length);
}
/* cột của một nhóm dòng nhiều đoạn: khoảng trống chung theo trục x */
function columnsOf(lines, L, R, key = "segs", tolF = 0.04) {
  const step = 1, n = Math.ceil((R - L) / step) + 2, cov = new Uint16Array(n), tol = Math.floor(lines.length * tolF);
  for (const l of lines) for (const s of l[key]) for (let x = Math.max(0, Math.floor((s.x0 - L) / step)); x <= Math.min(n - 1, Math.ceil((s.x1 - L) / step)); x++) cov[x]++;
  const cuts = []; let i = 0;
  while (i < n) {
    if (cov[i] <= tol) { let j = i; while (j < n && cov[j] <= tol) j++; if (j - i >= 2 || tol === 0) cuts.push(L + ((i + j) / 2) * step); i = j; } else i++;
  }
  const xs = [-Infinity, ...cuts.filter((c) => c > L + 2 && c < R - 2), Infinity];
  let cols = []; for (let k = 0; k < xs.length - 1; k++) cols.push([xs[k], xs[k + 1]]);
  // bỏ cột không có ô nào (gộp vào cột bên trái)
  const used = cols.map(() => 0);
  for (const l of lines) for (const s of l[key]) used[colOf(cols, s)]++;
  const keep = [];
  cols.forEach((c, k) => { if (used[k] >= Math.max(1, lines.length * 0.03) || !keep.length) keep.push([...c]); else keep[keep.length - 1][1] = c[1]; });
  if (keep.length) keep[keep.length - 1][1] = Infinity;
  return keep;
}
const colOf = (cols, s) => { const c = (s.x0 + s.x1) / 2; const k = cols.findIndex(([a, b]) => c >= a && c < b); return k < 0 ? 0 : k; };

export function toWordModel(pages) {
  const { L, R } = margins(pages), W = R - L, blocks = [];
  pages.forEach((pg, pi) => {
    if (pi) blocks.push({ type: "break" });
    const lines = pg.lines;
    let i = 0;
    const pend = [];
    const flush = () => { if (pend.length) { blocks.push(...paragraphs(pend, L, R)); pend.length = 0; } };
    while (i < lines.length) {
      const l = lines[i];
      if (l.segs.length < 2) { pend.push(l); i++; continue; }
      // nhóm các dòng nhiều đoạn liên tiếp (cho phép dòng 1 đoạn chen giữa nếu nằm gọn trong 1 cột)
      let j = i + 1; const grp = [l];
      while (j < lines.length) {
        const m = lines[j], gap = m.top - grp[grp.length - 1].base;
        if (gap > m.size * 2.2) break;
        if (m.segs.length >= 2) { grp.push(m); j++; continue; }
        if (m.x1 - m.x0 < W * 0.45 && j + 1 < lines.length && lines[j + 1].segs.length >= 2) { grp.push(m); j++; continue; }
        break;
      }
      const maxSegs = Math.max(...grp.map((g) => g.segs.length));
      if (grp.length === 1 && maxSegs === 2 && l.segs[0].x1 - l.segs[0].x0 > W * 0.5) { pend.push(l); i++; continue; }   // dòng có dấu tab bình thường
      flush();
      const cols = columnsOf(grp, L, R, "fsegs");
      const maxF = Math.max(...grp.map((g) => g.fsegs.length));
      if (maxF <= 2 || cols.length <= 2) {
        // khối 2 cột (đầu văn bản hành chính, phần ký tên): 1 hàng, mỗi ô là các đoạn văn
        // điểm chia 2 khối: khoảng trống chung rộng nhất giữa các dòng
        const n = Math.ceil(R - L) + 2, cov = new Uint16Array(n);
        for (const g of grp) for (const s of g.segs) for (let x = Math.max(0, Math.floor(s.x0 - L)); x <= Math.min(n - 1, Math.ceil(s.x1 - L)); x++) cov[x]++;
        let best = [0, 0], i0 = -1;
        for (let x = 0; x <= n; x++) { const z = x < n && cov[x] === 0 && x > 5 && x < n - 5; if (z && i0 < 0) i0 = x; if (!z && i0 >= 0) { if (x - i0 > best[1] - best[0]) best = [i0, x]; i0 = -1; } }
        const split = best[1] > best[0] ? L + (best[0] + best[1]) / 2 : (L + R) / 2;
        const cells = [[], []];
        for (const g of grp) for (const s of g.segs) { const k = (s.x0 + s.x1) / 2 < split ? 0 : 1; cells[k].push({ ...g, segs: [s], x0: s.x0, x1: s.x1 }); }
        const widths = [split - L, R - split];
        const bounds = [[L, split], [split, R]];
        blocks.push({ type: "table", border: false, widths, rows: [cells.map((cl, k) => paragraphs(cl, k ? bounds[k][0] + 2 : Math.min(bounds[0][0], ...cl.map((x) => x.x0)), k ? Math.max(bounds[1][1], ...cl.map((x) => x.x1)) : bounds[0][1] - 2, true))] });
      } else {
        const rows = [];
        for (const g of grp) {
          const row = cols.map(() => []);
          for (const s of g.fsegs) { const k = colOf(cols, s); if (row[k].length) row[k].push({ text: " ", bold: false, italic: false, size: g.size }); row[k].push(...s.runs); }
          const filled = row.filter((r) => r.length).length, prevRow = rows[rows.length - 1];
          if (prevRow && filled < cols.length * 0.5 && g.top - prevRow.base < g.size * 0.8) {
            row.forEach((r, k) => { if (r.length) prevRow.cells[k].push({ text: " ", bold: false, italic: false, size: g.size }, ...r); });
            prevRow.base = g.base;
          } else rows.push({ cells: row, base: g.base });
        }
        const widths = cols.map(([a, b], k) => Math.max(20, (k === cols.length - 1 ? R : Math.min(b, R)) - (k === 0 ? L : Math.max(a, L))));
        blocks.push({ type: "table", border: true, widths, rows: rows.map((r) => r.cells.map((runs) => [{ type: "p", align: "left", first: 0, left: 0, runs: cleanRuns(runs), before: 0 }])) });
      }
      i = j;
    }
    flush();
  });
  return { blocks, page: pages[0] ? { w: pages[0].w, h: pages[0].h } : { w: 595, h: 842 }, L, R, top: pages[0]?.lines[0]?.top || 56 };
}

/* ---------- 4. Bảng cho Excel ---------- */
const VN_NUM = /^[-+]?\(?\d{1,3}(?:\.\d{3})+(?:,\d+)?\)?$|^[-+]?\d+(?:,\d+)?$/;
export function toNumber(s) {
  const t = String(s).trim().replace(/\s/g, "");
  if (!t || /^0\d/.test(t) || t.length > 18) return null;
  if (VN_NUM.test(t)) { const neg = /^\(.*\)$/.test(t) || t.startsWith("-"); const v = Number(t.replace(/[()+-]/g, "").replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? (neg ? -v : v) : null; }
  if (/^[-+]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(t)) { const v = Number(t.replace(/,/g, "")); return Number.isFinite(v) ? v : null; }
  return null;
}
export function toTables(pages, { merge = true } = {}) {
  const sheets = [];
  const fine = (l) => ({ ...l, segs: l.fsegs });
  const one = (pg0) => {
    const pg = { ...pg0, lines: pg0.lines.map(fine) };
    const L = Math.min(...pg.lines.map((l) => l.x0)), R = Math.max(...pg.lines.map((l) => l.x1));
    const tl = pg.lines.filter((l) => l.segs.length >= 2);
    const cols = tl.length >= 2 ? columnsOf(tl, L, R, "segs", 0.15) : [[-Infinity, Infinity]];
    const rows = [];
    for (const l of pg.lines) {
      const row = cols.map(() => "");
      for (const s of l.segs) { const k = colOf(cols, s); row[k] = row[k] ? row[k] + " " + s.text : s.text; }
      // dòng chữ dài vắt qua nhiều cột (tiêu đề, ghi chú): đặt ở cột đầu
      if (l.segs.length === 1 && (l.x1 - l.x0 > (R - L) * 0.5 || !rows.some((r) => r.table))) { row.fill(""); row[0] = l.segs[0].text; }
      const prev = rows[rows.length - 1];
      const filled = row.filter(Boolean).length;
      if (prev && prev.table && filled && filled <= Math.max(1, cols.length / 3) && l.top - prev.base < l.size * 0.7 && !row.some((v) => toNumber(v) != null)) {
        row.forEach((v, k) => { if (v) prev.cells[k] = prev.cells[k] ? prev.cells[k] + " " + v : v; }); prev.base = l.base; continue;
      }
      rows.push({ cells: row, base: l.base, table: l.segs.length >= 2, bold: l.segs.every((s) => s.runs.every((r) => r.bold)) });
    }
    return { cols: cols.length, rows };
  };
  const per = pages.map(one);
  if (!merge) return per.map((p, i) => {
    const h = p.rows.findIndex((r) => r.table && r.cells.filter(Boolean).length >= 2 && r.cells.every((v) => toNumber(v) == null));
    if (h >= 0) p.rows[h].head = true;
    return { name: `Trang ${pages[i].n}`, ...p };
  });
  // gộp các trang: bỏ hàng tiêu đề bảng lặp lại ở đầu trang sau
  const n = Math.max(...per.map((p) => p.cols)), all = [];
  let header = null;
  per.forEach((p, pi) => {
    for (const r of p.rows) {
      const cells = [...r.cells, ...Array(n - r.cells.length).fill("")];
      const key = cells.join("|").toLowerCase();
      if (r.table && !header && cells.filter(Boolean).length >= 2 && cells.every((v) => toNumber(v) == null)) { header = key; all.push({ ...r, cells, head: true }); continue; }
      else if (pi > 0 && header && key === header) continue;
      all.push({ ...r, cells });
    }
  });
  return [{ name: "Dữ liệu", cols: n, rows: all }];
}
