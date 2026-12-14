/* =====================================================================
   Đọc thông tin hóa đơn từ chữ của một trang (chữ thật hoặc chữ OCR).
   - Dò nhãn trên bản "bỏ dấu" nên chịu được OCR sai dấu và nhiều mẫu hóa đơn.
   - Lấy giá trị ở cùng vị trí trên chữ gốc để giữ nguyên dấu tiếng Việt.
   ===================================================================== */

const VN = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
const BS = "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";
const FOLD = new Map();
[...VN].forEach((ch, k) => { FOLD.set(ch, BS[k]); FOLD.set(ch.toUpperCase(), BS[k]); });

/** Bỏ dấu + chữ thường, giữ nguyên độ dài chuỗi (để ánh xạ vị trí về chữ gốc). */
export function fold(t) {
  let o = "";
  for (const ch of t) o += FOLD.get(ch) ?? (ch.length === 1 ? ch.toLowerCase() : ch);
  return o;
}

/* Nhãn mặc định (viết không dấu, dạng regex). Thứ tự = ưu tiên. */
export const DEFAULT_LABELS = {
  donvi: [
    "ten don vi(?! ban)",
    "(?<=^|\\n)don vi(?= *\\(| *:)",
    "ten cong ty(?! ban)",
    "don vi mua(?: hang)?",
    "ten (?:cong ty|to chuc) mua",
    "ten khach hang",
    "ben mua",
  ],
  donviban: [
    "(?:ten )?don vi ban(?: hang)?",
    "ten (?:cong ty|to chuc|nguoi) ban(?: hang)?",
    "nguoi ban(?: hang)?",
    "ben ban",
  ],
  nguoimua: ["ho (?:va )?ten nguoi mua(?: hang)?", "nguoi mua hang", "ten nguoi mua"],
  mst: ["ma so thue", "\\bmst\\b"],
  kyhieu: ["ky hieu(?: hoa don)?"],
  tienhang: [
    "cong tien hang(?: hoa)?(?:,? dich vu)?",
    "tong (?:cong )?tien (?:hang|chua (?:co )?thue)(?: hoa)?(?:,? dich vu)?",
    "thanh tien truoc thue",
    "tien hang",
  ],
  thue: ["tien thue gtgt", "tong (?:cong )?tien thue(?: gtgt)?", "tien thue", "thue gtgt(?! *\\()"],
  tong: [
    "tong (?:cong )?tien thanh toan",
    "tong (?:cong )?thanh toan",
    "tong tien thanh toan",
    "tong cong tien",
    "tong cong",
  ],
};

/** Chuyển chuỗi tiền kiểu VN (54.741.268 / 54,741,268 / 1.234,5) thành số. */
export function parseMoney(s) {
  s = String(s).replace(/\s/g, "");
  if (!/\d/.test(s)) return null;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  if (dots && commas) {                         // cả hai: dấu cuối cùng là phần thập phân
    const dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    s = s.split(dec === "." ? "," : ".").join("").replace(dec, ".");
  } else if (dots || commas) {
    const sep = dots ? "." : ",";
    const parts = s.split(sep);
    const thousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3);
    s = thousands ? parts.join("") : parts.join(".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/* phần tiếng Anh trong ngoặc của hóa đơn song ngữ: "(Date)", "(Tax code)", "(Company's name)"… */
const PAREN = "(?:[ \\t]*(?:\\([^()\\r\\n]{1,40}\\)|/[a-z][a-z .']{1,25}(?=[ \\t]*:)))?";
/* dòng ghi chú của nhà cung cấp phần mềm hóa đơn (thường in dọc lề, có MST của họ) */
const VENDOR_LINE = /phat hanh boi|phan mem hoa don|giai phap hoa don|cung cap (?:giai phap|dich vu|phan mem)|khoi tao tu phan mem|www\.|https?:|\bmisa\b|meinvoice|vnpt|viettel|easyinvoice|bkav|fast e-?invoice/;
const MONEY_RE = "(-?\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|-?\\d+(?:[.,]\\d{1,2})?)";

function compile(list) { return list.map((l) => new RegExp(l, "g")); }

/** Tìm nhãn (bản bỏ dấu), trả giá trị trên cùng dòng lấy từ chữ gốc. */
function findField(t, ft, regs, from = 0, opts = {}) {
  let best = null;
  for (const re of regs) {
    const full = new RegExp("(?:" + re.source + ")" + PAREN + "[ \\t]*[:;.]?[ \\t]*([^\\r\\n]*)", "g");
    full.lastIndex = from;
    let m;
    while ((m = full.exec(ft))) {
      const st = m.index + m[0].length - m[1].length;
      let v = t.slice(st, st + m[1].length);
      const p = v.indexOf("   "); if (p >= 0) v = v.slice(0, p);
      v = v.trim().replace(/^[:;.\-|_ ]+|[:;.\-|_ ]+$/g, "");
      if (opts.need && !opts.need.test(v)) continue;
      if (opts.reject && opts.reject.test(fold(v))) continue;
      if (opts.skipLine) { const ls = ft.lastIndexOf("\n", m.index) + 1, le = ft.indexOf("\n", m.index); if (opts.skipLine.test(ft.slice(ls, le < 0 ? undefined : le))) continue; }
      const hit = { v, end: m.index + m[0].length, at: m.index };
      if (opts.last) { if (!best || hit.at > best.at) best = hit; }
      else { if (!best || hit.at < best.at) best = hit; break; }
    }
    if (best && !opts.last) return best;
  }
  return best || { v: "", end: from, at: -1 };
}

function compileLabels(extra = {}) {
  const out = {};
  for (const k of Object.keys(DEFAULT_LABELS)) {
    const ex = (extra[k] || []).map((s) => fold(s.trim()).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).filter(Boolean);
    out[k] = compile([...ex, ...DEFAULT_LABELS[k]]);
  }
  return out;
}
let cache = { key: "", labels: null };
function labelsFor(extra) {
  const key = JSON.stringify(extra || {});
  if (cache.key !== key) cache = { key, labels: compileLabels(extra) };
  return cache.labels;
}

/**
 * Đọc thông tin một trang.
 * @returns {so, kyhieu, ngay, donvi, mst, tienhang, thue, tong, thuesuat, coNguoiMua}
 */
export function parseInvoice(text, extra) {
  const L = labelsFor(extra);
  // một số phần mềm (ACCONLINE…) in số giãn từng chữ: "Số: 0 0 0 0 0 0 4 8" → "00000048"
  const t = String(text).normalize("NFC").replace(/(?<![\d.,])\d(?: \d){4,}(?![\d.,])/g, (x) => x.replace(/ /g, ""));
  const ft = fold(t);

  // Số hóa đơn: "Số:", "Số HĐ:", "Số hóa đơn:" theo sau là >= 5 chữ số
  // hóa đơn máy tính tiền / số ngắn ("Số: 6", "Số (No.): 102") thì bắt buộc có dấu ":" để không nhầm "Số 123 Nguyễn…"
  const mSo = ft.match(new RegExp("\\bso(?: (?:hd|hoa don))?" + PAREN + "[ \\t]*[:;.]?[ \\t]*([0-9o]{5,})\\b"))
    || ft.match(new RegExp("\\bso(?: (?:hd|hoa don))?" + PAREN + "[ \\t]*:[ \\t]*(\\d{1,4})(?![\\d./,-])"));
  const so = mSo ? mSo[1].replace(/o/g, "0") : "";

  // Ngày: "Ngày 30 tháng 09 năm 2022" hoặc "Ngày lập: 30/09/2022"
  let ngay = "";
  const P = PAREN + "\\s*:?\\s*";
  const d1 = ft.match(new RegExp("ngay" + P + "(\\d{1,2})\\s+thang" + P + "(\\d{1,2})\\s+nam" + P + "(\\d{4})"));
  const d2 = ft.match(new RegExp("ngay(?: lap| hoa don| xuat|/thang/nam)?" + PAREN + "[ \\t]*[:;.]?[ \\t]*(\\d{1,2}) ?[/.-] ?(\\d{1,2}) ?[/.-] ?(\\d{4})"));
  const d = d1 || d2;
  if (d) ngay = `${d[1].padStart(2, "0")}-${d[2].padStart(2, "0")}-${d[3]}`;

  const kh = findField(t, ft, L.kyhieu);
  let dv = findField(t, ft, L.donvi, 0, { need: /\S{2,}/ });
  const nm = findField(t, ft, L.nguoimua, 0, { need: /^[^(\[]\S/, reject: /^nguoi (?:ban|mua)|^\(?ky/ });
  // mẫu ghi "Tên đơn vị" cho cả người bán lẫn người mua: lấy lần xuất hiện sau nhãn "người mua"
  let sellerDv = null;
  const nmLbl = ft.search(/ho (?:va )?ten nguoi mua|nguoi mua hang|ten nguoi mua|\bnguoi mua\b/);
  if (dv.at >= 0 && nmLbl > dv.at) {
    const dv2 = findField(t, ft, L.donvi, nmLbl, { need: /\S{2,}/ });
    if (dv2.at >= 0 && !/\bstt\b|ten hang/.test(ft.slice(nmLbl, dv2.at))) { sellerDv = dv; dv = dv2; }
  }
  let donvi = dv.v, mst = "";
  const fromBuyer = dv.v ? dv.end : nm.v ? nm.end : -1;
  if (fromBuyer >= 0) {
    const ms = findField(t, ft, L.mst, fromBuyer, { need: /^[\doO][\doO\s-]{8,}/, skipLine: VENDOR_LINE });
    // người mua nước ngoài thường không có MST: chỉ nhận MST nằm gần phần người mua (trước bảng hàng hóa)
    const gap = ms.at >= 0 ? ft.slice(fromBuyer, ms.at) : "";
    if (ms.at >= 0 && !/\bstt\b|ten hang|thanh tien|cong tien/.test(gap))
      mst = ms.v.replace(/[oO]/g, "0").replace(/[^\d-]/g, "").replace(/^-+|-+$/g, "");
  }
  if (!donvi) donvi = nm.v;

  // Tiền: lấy lần xuất hiện CUỐI có số (dòng tổng nằm cuối hóa đơn)
  const money = (regs) => {
    const f = findField(t, ft, regs, 0, { last: true, need: new RegExp(MONEY_RE) });
    if (!f.v) return null;
    const m = f.v.match(new RegExp(MONEY_RE + "(?![\\d%])"));
    return m ? parseMoney(m[1]) : null;
  };
  let tienhang = money(L.tienhang), thue = money(L.thue), tong = money(L.tong);
  // dòng tổng dạng bảng "Tổng cộng tiền thanh toán:  1.851.852   148.148   2.000.000" → chưa thuế · thuế · tổng
  const tl = [...ft.matchAll(/^.*tong cong(?: tien thanh toan| thanh toan)?\b.*$/gm)].pop();
  if (tl) {
    const raw = t.slice(tl.index, tl.index + tl[0].length);
    const nums = [...raw.matchAll(new RegExp(MONEY_RE + "(?![\\d%])", "g"))].map((m) => parseMoney(m[1])).filter((n) => n !== null);
    if (nums.length >= 3) {
      const [a, b, c] = nums.slice(-3);
      if (Math.abs(a + b - c) <= Math.max(2, c * 0.001)) { tienhang = a; thue = b; tong = c; }
    }
  }
  // thuế suất: ưu tiên dòng tổng hợp theo thuế suất có tiền khác 0 ("…thuế suất 8%   8%   1.851.852 …")
  let ts = null;
  for (const m of ft.matchAll(/thue suat (\d{1,2})%[^\n]*/g)) {
    if (/[1-9]/.test(m[0].replace(/thue suat \d{1,2}%\s*\d{1,2}%/, ""))) { ts = [m[0], m[1]]; break; }
  }
  if (!ts) ts = ft.match(/thue suat(?: gtgt)?[ \t]*[:;.]?[ \t]*(\d{1,2}|kct|kkknt)[ \t]*%?/);

  // Người bán: nhãn "Đơn vị bán hàng…" phía trên phần người mua; mẫu không có nhãn thì lấy dòng tên công ty đầu trang
  const buyerAt = [sellerDv ? nmLbl : dv.at, nm.at].filter((x) => x >= 0).reduce((a, b) => Math.min(a, b), Infinity);
  let donviban = "", mstban = "";
  const sb = findField(t, ft, L.donviban, 0, { need: /\S{2,}/, reject: /^\(?(?:ky|seller|nguoi)/ });
  let sellerEnd = -1;
  if (sb.at >= 0 && sb.at < buyerAt) { donviban = sb.v; sellerEnd = sb.end; }
  else if (sellerDv) { donviban = sellerDv.v; sellerEnd = sellerDv.end; }
  else {
    const head = ft.slice(0, buyerAt === Infinity ? 1500 : buyerAt);
    const m = head.match(/(?:^|\n)[ \t]*((?:cong ?ty|tong cong ty|(?:doanh nghiep|ho kinh doanh|chi nhanh|ngan hang|truong|benh vien|hop tac xa|cua hang|nha thuoc)\b)[^\n]*)/);
    if (m) { const st = m.index + m[0].length - m[1].length; donviban = t.slice(st, st + m[1].length).split("   ")[0].trim(); sellerEnd = st + m[1].length; }
  }
  if (sellerEnd >= 0) {
    const ms = findField(t, ft, L.mst, sellerEnd, { need: /^[\doO][\doO\s-]{8,}/, skipLine: VENDOR_LINE });
    if (ms.at >= 0 && ms.at < buyerAt) mstban = ms.v.replace(/[oO]/g, "0").replace(/[^\d-]/g, "").replace(/^-+|-+$/g, "");
  }

  return {
    donviban, mstban,
    so, kyhieu: kh.v.split(/\s+/)[0] || "", ngay, donvi, mst,
    tienhang, thue, tong, thuesuat: ts ? (/\d/.test(ts[1]) ? ts[1] + "%" : ts[1].toUpperCase()) : "",
    coNguoiMua: !!(dv.v || nm.v),
  };
}
