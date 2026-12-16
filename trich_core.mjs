/* =====================================================================
   Lõi trích xuất: tìm giá trị sau nhãn trong chữ của trang PDF.
   Mỗi cột có nhiều "luật" thay thế nhau (nhãn của các mẫu khác nhau),
   gặp luật nào khớp trước thì lấy luật đó.
   Luật nhãn:  { label: "Nội dung", idx: 0 }      (idx = ô thứ mấy sau nhãn cùng dòng)
   Luật vị trí: { pos: { x0, y0, x1, y1 } }        (tỉ lệ 0..1 trên trang, dùng khi thông tin không có nhãn)
   Cột:        { name, rules: [...], more: 0..3 }  (more = lấy thêm mấy dòng phía dưới khi nội dung bị xuống dòng)
   ===================================================================== */

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/* số in giãn từng chữ ("0 3 0 1 9 9 4 7 7 1") → gộp lại */
const squeeze = (x) => x.replace(/(?<![\d.,])\d(?: \d){4,}(?![\d.,])/g, (d) => d.replace(/ /g, ""));
export const tidy = (x) => squeeze(String(x).trim().replace(/^[:;.\-|_ ]+|[:;.\-|_ ]+$/g, "")).replace(/\s{2,}/g, " ").trim();

/* nhãn gọn để khớp nhiều mẫu: bỏ phần tiếng Anh "(Remarks)", "/Tax code", dấu ":" */
export function baseLabel(label) {
  return String(label).replace(/\([^()]*\)/g, " ").replace(/\/[^/]*$/, " ").replace(/[:：]+\s*$/, "").replace(/\s+/g, " ").trim();
}

/* một dòng "trông như nhãn mới" (VD "Địa chỉ (Address): …") → dừng nối dòng */
const looksLabelLine = (ln) => /^[^\d:：]{2,60}[:：]/.test(ln.trim());

/* Trả về { value, at } hoặc null. text = chữ cả trang (các dòng nối bằng \n, ô cách nhau ≥3 khoảng trắng) */
export function findByLabel(text, rule, fold, more = 0) {
  const lb = fold(String(rule.label || "").trim()).replace(/[:：]+$/, "").trim();
  if (lb.length < 2) return null;
  const t = text.normalize("NFC"), ft = fold(t);
  const re = new RegExp("(?:^|[^a-z0-9])" + reEsc(lb).replace(/\s+/g, "\\s*") + "(?![a-z0-9])"
    + "(?:[ \\t]*\\([^()\\n]{0,40}\\))*"                // (Remarks), (Invoice No.)
    + "(?:[ \\t]*/[^:\\n]{1,40}?(?=[ \\t]*:))?"        // /Tax code:
    // nhãn ngắn ("Số", "MST") hoặc nhãn lấy từ ô có dấu ":" → bắt buộc có ":" để khỏi nhầm "Số 9 Phố…"
    + (rule.colon || lb.length <= 3 ? "[ \\t]*[:：][ \\t]*([^\\n]*)" : "[ \\t]*[:;.]?[ \\t]*([^\\n]*)"), "g");
  let m;
  while ((m = re.exec(ft))) {
    const start = m.index + m[0].length - m[1].length;
    let lineEnd = ft.indexOf("\n", start); if (lineEnd < 0) lineEnd = ft.length;
    let cells = t.slice(start, lineEnd).split(/ {3,}/).map(tidy).filter(Boolean);
    let from = lineEnd;
    // nhãn đứng 1 mình cuối dòng → giá trị ở dòng dưới
    if (!cells.length) {
      const ne = ft.indexOf("\n", lineEnd + 1), nl = t.slice(lineEnd + 1, ne < 0 ? ft.length : ne);
      if (!looksLabelLine(nl)) { cells = nl.split(/ {3,}/).map(tidy).filter(Boolean); from = ne < 0 ? ft.length : ne; }
    }
    let v = cells[rule.idx || 0] || "";
    if (!v || /^\(.*\)$/.test(v)) continue;
    // nội dung dài bị xuống dòng: nối thêm vài dòng dưới (chỉ khi lấy ô đầu)
    if (more > 0 && !(rule.idx > 0)) {
      let p = from;
      for (let k = 0; k < more && p < ft.length; k++) {
        const ne = ft.indexOf("\n", p + 1), nl = t.slice(p + 1, ne < 0 ? ft.length : ne).trim();
        if (!nl || looksLabelLine(nl) || / {3,}/.test(nl)) break;   // dòng mới có nhiều ô = phần khác của trang
        v += " " + tidy(nl.split(/ {3,}/)[0]); p = ne < 0 ? ft.length : ne;
      }
    }
    return { value: v.trim(), at: m.index };
  }
  return null;
}

/* luật vị trí: lấy chữ các ô nằm trong khung (cells có x0,x1,y,h theo tọa độ PDF; W,H = cỡ trang) */
export function findByPos(lines, W, H, pos) {
  if (!lines || !pos) return null;
  const out = [];
  for (const ln of lines) for (const c of ln.cells) {
    const cx = (c.x0 + c.x1) / 2 / W, cy = 1 - (c.y + c.h * 0.35) / H;
    if (cx >= pos.x0 && cx <= pos.x1 && cy >= pos.y0 && cy <= pos.y1) out.push(tidy(c.s));
  }
  const v = out.filter(Boolean).join(" ");
  return v ? { value: v, at: 0 } : null;
}

/* lấy giá trị một cột trên 1 trang: thử lần lượt các luật */
export function extractCol(page, col, fold) {
  for (let i = 0; i < col.rules.length; i++) {
    const r = col.rules[i];
    const hit = r.pos ? findByPos(page.lines, page.W, page.H, r.pos) : findByLabel(page.text, r, fold, col.more || 0);
    if (hit) return { value: hit.value, rule: i };
  }
  return null;
}

/* số tiền / số lượng: "3,090,909" "12.500.000" "1.234,5" → number; mã có số 0 đầu ("00000123") giữ là chữ */
export function asNumber(v) {
  const s = String(v).trim().replace(/\s?(đ|vnd|vnđ|%)$/i, "");
  if (!/^-?[\d.,]+$/.test(s) || /^0\d/.test(s)) return null;
  const lastDot = s.lastIndexOf("."), lastCom = s.lastIndexOf(",");
  let n;
  if (lastDot >= 0 && lastCom >= 0) n = lastDot > lastCom ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) n = s.replace(/[.,]/g, "");
  else n = s.replace(",", ".");
  const x = Number(n);
  return Number.isFinite(x) ? x : null;
}
