/* =====================================================================
   Đọc hóa đơn điện tử XML (chuẩn TT78 / NĐ123 – HDon/DLHDon) -> bảng kê Excel.
   Nhận nhiều file .xml hoặc file .zip chứa xml. Chính xác tuyệt đối vì lấy từ dữ liệu gốc.
   ===================================================================== */
import { PROVIDERS, PROVIDER_BY_MST } from "./providers.mjs";

const HTML = `
<section class="panel" aria-label="Đọc hóa đơn XML">
  <div class="drop" id="xmDrop" tabindex="0" role="button" aria-describedby="xmHint">
    <strong>Kéo thả file XML, file ZIP hoặc cả thư mục hóa đơn vào đây, hoặc bấm để chọn</strong>
    <small id="xmHint">Đọc hàng loạt: lập bảng kê, tìm <b>mã tra cứu</b>, link tra cứu, và <b>xem từng hóa đơn</b> như bản in (in / lưu PDF được, không cần iTaxViewer). Xử lý ngay trên máy bạn, không gửi file đi đâu.</small>
    <span class="file" id="xmFileName"></span>
    <input type="file" id="xmInput" accept=".xml,.zip,text/xml,application/xml,application/zip" multiple hidden>
    <input type="file" id="xmDir" webkitdirectory directory multiple hidden>
  </div>
  <div class="actions">
    <button class="btn" id="xmPickDir" type="button">📁 Chọn cả thư mục</button>
    <button class="btn primary" id="xmRun" type="button" disabled>Lập bảng kê</button>
    <button class="btn" id="xmSave" type="button" disabled>Tải Excel</button>
  </div>
  <div class="progress" aria-hidden="true"><div id="xmBar"></div></div>
  <div class="status" id="xmStatus" role="status">Chưa chọn file.</div>
</section>
<section aria-label="Kết quả" style="display:grid;gap:10px">
  <div class="summary" id="xmSummary"></div>
  <div class="tablewrap" id="xmWrap"><table>
    <thead><tr><th>#</th><th>Ký hiệu</th><th>Số HĐ</th><th>Ngày</th><th>Người bán</th><th class="num">Tiền hàng</th><th class="num">Thuế</th><th class="num">Tổng cộng</th><th>Mã tra cứu</th><th>Kiểm tra</th></tr></thead>
    <tbody id="xmBody"><tr class="example"><td class="num">1</td><td>1C26TAA</td><td class="mono">00000123</td><td>15/11/2026</td><td>CÔNG TY TNHH MẪU THỬ A</td><td class="num">12.500.000</td><td class="num">1.000.000</td><td class="num">13.500.000</td><td class="mono">A1B2C3D4E5<br><small>MISA meInvoice</small></td><td>Ví dụ</td></tr></tbody>
  </table></div>
</section>`;

import { openInvoiceViewer } from "./xml_view.mjs";
/* ---------- đọc XML ---------- */
const kids = (el, name) => (el ? [...el.children].filter((c) => c.localName === name) : []);
const kid = (el, name) => kids(el, name)[0] || null;
function find(el, name) { if (!el) return null; const all = el.getElementsByTagNameNS("*", name); return all.length ? all[0] : null; }
const txt = (el) => (el ? el.textContent.trim() : "");
const num = (s) => { s = String(s || "").trim(); if (!s) return null; const v = Number(s.replace(/,/g, "")); return Number.isFinite(v) ? v : null; };
const fmt = (v) => (v == null ? "" : Math.round(v).toLocaleString("vi-VN"));
const ymd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : s || ""; };

/* ---------- mã tra cứu & đơn vị phát hành ---------- */
const foldv = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
// tên trường (TTruong / tên thẻ) mà các nhà cung cấp dùng cho mã tra cứu
const KEY_RX = /ma\s*tra\s*cuu|matracuu|ma\s*nhan\s*hoa\s*don|ma\s*(?:so\s*)?bi\s*mat|transaction\s*_?id|\bfkey\b|keysearch|key\s*search|search\s*key|lookup\s*_?code|ma\s*kiem\s*tra|secret\s*_?code|reservation\s*_?code|invoice\s*_?key|ma\s*xac\s*thuc\s*tra\s*cuu|^ma\s*tc$/;
const NOT_KEY = /link|url|website|trang\s*web|ngay|date|email|dien\s*thoai/;
const LINK_RX = /link|url|website|trang\s*tra\s*cuu|dia\s*chi\s*tra\s*cuu|tra\s*cuu\s*tai|^dc\s*tc$/;
const TAG_KEYS = ["MaTraCuu", "MTCuu", "TransactionID", "TransactionId", "Fkey", "FKey", "KeySearch", "SearchKey", "LookupCode", "MaBiMat", "SecretCode"];
// nhận diện nhà cung cấp theo tên miền khi XML không có MSTTCGP
const HOST_HINTS = [
  [/meinvoice|misa/, "0101243150"], [/vnpt-invoice|vnpt/, "0100684378"], [/sinvoice|vinvoice\.viettel|viettel/, "0100109106"],
  [/ehoadon\.vn|bkav/, "0101360697"], [/einvoice\.fpt|hoadon\.ftg|fpt/, "0104128565"], [/easyinvoice|softdreams/, "0105987432"],
  [/mobifoneinvoice|mobifone/, "0100686209"], [/einvoice\.vn|thaison/, "0101300842"], [/ihoadon\.vn|efy/, "0102519041"],
  [/einvoice\.fast|fast\.com\.vn/, "0100727825"], [/minvoice/, "0106026495"], [/cyberbill/, "0105232093"],
];
export const GDT_LOOKUP = "https://hoadondientu.gdt.gov.vn/";
const cleanMst = (s) => String(s || "").replace(/[^\d-]/g, "").replace(/-+$/, "");

export function findLookup(doc, raw) {
  const pairs = [];
  for (const t of doc.getElementsByTagNameNS("*", "TTin")) {
    const k = txt(kid(t, "TTruong")), v = txt(kid(t, "DLieu"));
    if (k && v) pairs.push([k, v]);
  }
  let code = "", codeField = "", link = "";
  for (const [k, v] of pairs) {
    const f = foldv(k);
    if (!code && KEY_RX.test(f) && !NOT_KEY.test(f) && v.length <= 80 && !/^https?:/i.test(v)) { code = v; codeField = k; }
    if (!link && (LINK_RX.test(f) || /^https?:\/\//i.test(v)) && /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}/i.test(v) && !/@/.test(v)) link = /^https?:/i.test(v) ? v : "https://" + v;
  }
  if (!code) for (const tag of TAG_KEYS) {
    const el = doc.getElementsByTagNameNS("*", tag)[0];
    const v = txt(el);
    if (v && v.length <= 80) { code = v; codeField = tag; break; }
  }
  // nhà cung cấp
  let pmst = cleanMst(txt(find(doc, "MSTTCGP")));
  let prov = PROVIDER_BY_MST.get(pmst) || PROVIDER_BY_MST.get(pmst.slice(0, 10));
  let how = prov ? "MSTTCGP" : "";
  if (!prov) {
    const hay = foldv((link || "") + " " + raw.slice(0, 200000));
    for (const [rx, m] of HOST_HINTS) if (rx.test(hay)) { prov = PROVIDER_BY_MST.get(m); how = "tên miền"; break; }
  }
  const provName = prov ? prov.ten : pmst ? `Chưa có trong danh bạ (MST ${pmst})` : "";
  const url = link || (prov && prov.url) || "";
  return { code, codeField, provName, provMst: prov ? prov.mst : pmst, how, link: url, linkFromXml: !!link };
}

/* chữ ký số trong XML: ai ký, lúc nào (chỉ đọc thông tin, chưa kiểm tra tính hợp lệ) */
function sigsOf(doc) {
  const out = [];
  for (const sg of doc.getElementsByTagNameNS("*", "Signature")) {
    const who = sg.parentElement ? sg.parentElement.localName : "";
    const subj = txt(find(sg, "X509SubjectName")), cn = (/(?:^|,\s*)CN=("?)([^,"]+)\1/.exec(subj) || [])[2] || "";
    const tm = txt(find(sg, "SigningTime")) || txt(find(doc.querySelector(`[Id="Object-${sg.getAttribute("Id")}"]`) || sg, "SigningTime"));
    out.push({ role: who === "NBan" ? "ban" : who === "NMua" ? "mua" : who === "CQT" ? "cqt" : who, cn, time: tm });
  }
  return out;
}
export function parseInvoiceXml(xmlText, fileName) {
  const doc = new DOMParser().parseFromString(xmlText.replace(/^﻿/, ""), "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return { ok: false, file: fileName, msg: "File XML hỏng hoặc không đúng định dạng" };
  const dl = find(doc, "DLHDon");
  if (!dl) return { ok: false, file: fileName, msg: "Không phải hóa đơn điện tử theo TT78 (không có DLHDon)" };
  const tt = kid(dl, "TTChung"), nd = kid(dl, "NDHDon"), nb = kid(nd, "NBan"), nm = kid(nd, "NMua"), toan = kid(nd, "TToan");
  const items = kids(kid(nd, "DSHHDVu"), "HHDVu").map((h) => ({
    stt: txt(kid(h, "STT")), tchat: txt(kid(h, "TChat")), ma: txt(kid(h, "MHHDVu")), ten: txt(kid(h, "THHDVu")), dvt: txt(kid(h, "DVTinh")),
    sl: num(txt(kid(h, "SLuong"))), dg: num(txt(kid(h, "DGia"))), ck: num(txt(kid(h, "STCKhau"))), tt: num(txt(kid(h, "ThTien"))), ts: txt(kid(h, "TSuat")),
  }));
  const rates = kids(kid(toan, "THTTLTSuat"), "LTSuat").map((l) => ({ ts: txt(kid(l, "TSuat")), tien: num(txt(kid(l, "ThTien"))), thue: num(txt(kid(l, "TThue"))) }));
  const tienHang = num(txt(kid(toan, "TgTCThue"))), thue = num(txt(kid(toan, "TgTThue"))), tong = num(txt(kid(toan, "TgTTTBSo")));
  const ts = [...new Set(rates.map((r) => r.ts).filter(Boolean).concat(rates.length ? [] : items.map((i) => i.ts).filter(Boolean)))].join(", ");
  const r = {
    ok: true, file: fileName,
    mau: txt(kid(tt, "KHMSHDon")), kh: txt(kid(tt, "KHHDon")), so: txt(kid(tt, "SHDon")), ngay: txt(kid(tt, "NLap")),
    tien_te: txt(kid(tt, "DVTTe")) || "VND", ty_gia: num(txt(kid(tt, "TGia"))), httt: txt(kid(tt, "HTTToan")),
    banTen: txt(kid(nb, "Ten")), banMst: txt(kid(nb, "MST")), banDc: txt(kid(nb, "DChi")),
    muaTen: txt(kid(nm, "Ten")) || txt(kid(nm, "HVTNMHang")), muaMst: txt(kid(nm, "MST")), muaDc: txt(kid(nm, "DChi")), muaNguoi: txt(kid(nm, "HVTNMHang")),
    tienHang, thue, tong, ts, chu: txt(kid(toan, "TgTTTBChu")), cqt: txt(find(doc, "MCCQT")), items, rates, notes: [],
    // thêm cho phần xem hóa đơn
    loai: txt(kid(tt, "THDon")), banDt: txt(kid(nb, "SDThoai")), banEmail: txt(kid(nb, "DCTDTu")), banStk: [txt(kid(nb, "STKNHang")), txt(kid(nb, "TNHang"))].filter(Boolean).join(" – "),
    muaEmail: txt(kid(nm, "DCTDTu")), muaStk: [txt(kid(nm, "STKNHang")), txt(kid(nm, "TNHang"))].filter(Boolean).join(" – "), muaMa: txt(kid(nm, "MKHang")),
    ttckm: num(txt(kid(toan, "TTCKTMai"))), sigs: sigsOf(doc),
  };
  Object.assign(r, findLookup(doc, xmlText));
  r.coMa = !!r.cqt;
  // kiểm tra số liệu
  const sumItems = items.filter((i) => i.tt != null && !/^(3|4)$/.test(i.tchat)).reduce((a, i) => a + i.tt, 0)
    - items.filter((i) => i.tt != null && i.tchat === "3").reduce((a, i) => a + i.tt, 0);
  if (tienHang != null && items.length && Math.abs(sumItems - tienHang) > 1) r.notes.push(`Tổng dòng hàng ${fmt(sumItems)} ≠ tiền hàng ${fmt(tienHang)}`);
  if (tienHang != null && thue != null && tong != null && Math.abs(tienHang + thue - tong) > 1) {
    const ttckm = num(txt(kid(toan, "TTCKTMai"))) || 0;
    if (Math.abs(tienHang + thue - ttckm - tong) > 1) r.notes.push("Tiền hàng + thuế ≠ tổng thanh toán");
  }
  if (!r.cqt) r.notes.push("HĐ không có mã CQT – tra cứu trên cổng thuế");
  if (!r.code) r.notes.push("Không tìm thấy mã tra cứu trong XML");
  if (!r.so) r.notes.push("Thiếu số hóa đơn");
  return r;
}

export function initXml(D) {
  const { $, esc } = D;
  const style = document.createElement("style");
  style.textContent = "#xmWrap tr.xmrow { cursor: pointer; } #xmWrap tr.xmrow:hover td { background: color-mix(in srgb, var(--stamp) 5%, transparent); } .xmview { margin-top: 3px; font: 600 11.5px var(--font-body); padding: 2px 7px; border-radius: 6px; border: 1px solid color-mix(in srgb, var(--stamp) 45%, var(--line)); background: var(--sheet); color: var(--stamp); cursor: pointer; } #xmWrap { max-height: 72vh; overflow: auto; } #xmWrap thead th { position: sticky; top: 0; z-index: 1; background: var(--sheet); box-shadow: inset 0 -1px var(--line); } #viewXml table { min-width: 940px; } #viewXml td:nth-child(5) { min-width: 230px; } #viewXml td.num, #viewXml td:nth-child(4) { white-space: nowrap; } #viewXml td:last-child { min-width: 150px; } #viewXml td:nth-child(9) { min-width: 140px; } #viewXml td:nth-child(9) .mono { white-space: nowrap; }";
  document.head.appendChild(style);
  $("viewXml").innerHTML = HTML;
  const st = { files: [], rows: [], xlsx: null, busy: false };
  const status = (t, err) => { $("xmStatus").textContent = t; $("xmStatus").className = "status" + (err ? " err" : ""); };
  const lock = (on) => { st.busy = on; $("xmRun").disabled = on || !st.files.length; $("xmSave").disabled = on || !st.xlsx; };

  async function pick(list) {
    const fs = [...(list || [])].filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (!fs.length) { status("Hãy chọn file .xml hoặc .zip.", true); return; }
    st.files = fs; st.xlsx = null; st.rows = [];
    const dir = fs[0].webkitRelativePath ? fs[0].webkitRelativePath.split("/")[0] : "";
    $("xmFileName").innerHTML = (fs.length === 1 ? esc(fs[0].name) : `${dir ? "📁 " + esc(dir) + " · " : ""}${fs.length} file`) + ` <span class="sz">· ${D.fmtMB(fs.reduce((a, f) => a + f.size, 0))}</span>`;
    status('Đã chọn file. Bấm "Lập bảng kê".'); lock(false);
  }
  const drop = $("xmDrop");
  drop.addEventListener("click", () => $("xmInput").click());
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("xmInput").click(); } });
  $("xmInput").addEventListener("change", (e) => pick(e.target.files));
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  $("xmPickDir").addEventListener("click", () => $("xmDir").click());
  $("xmDir").addEventListener("change", (e) => pick(e.target.files));
  // kéo thả cả thư mục: duyệt đệ quy
  async function walk(entry, out) {
    if (entry.isFile) { const f = await new Promise((res, rej) => entry.file(res, rej)); try { Object.defineProperty(f, "relPath", { value: entry.fullPath.replace(/^\//, "") }); } catch {} out.push(f); return; }
    if (entry.isDirectory) {
      const rd = entry.createReader();
      for (;;) { const batch = await new Promise((res, rej) => rd.readEntries(res, rej)); if (!batch.length) break; for (const e of batch) await walk(e, out); }
    }
  }
  drop.addEventListener("drop", async (e) => {
    const items = [...(e.dataTransfer.items || [])].map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (items.some((x) => x.isDirectory)) {
      status("Đang quét thư mục…"); const out = [];
      try { for (const en of items) await walk(en, out); } catch (err) { console.error(err); }
      pick(out);
    } else pick(e.dataTransfer.files);
  });

  async function readAll() {
    const out = [];
    for (const f of st.files) {
      if (/\.zip$/i.test(f.name)) {
        const z = await JSZip.loadAsync(await f.arrayBuffer());
        const names = Object.keys(z.files).filter((n) => /\.xml$/i.test(n) && !z.files[n].dir).sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
        for (const n of names) out.push({ name: f.name + " › " + n.split("/").pop(), text: await z.files[n].async("string") });
      } else out.push({ name: f.relPath || f.webkitRelativePath || f.name, text: await f.text() });
    }
    return out;
  }

  $("xmRun").addEventListener("click", async () => {
    if (st.busy || !st.files.length) return;
    lock(true); $("xmBar").style.width = "0%";
    try {
      const all = await readAll();
      if (!all.length) { status("Không tìm thấy file XML nào (kể cả trong file ZIP).", true); lock(false); return; }
      if (!(await D.trialAllow("xml", status))) { lock(false); return; }
      let rows = [], cut = 0; const bad = [];
      all.forEach((x, i) => { const r = parseInvoiceXml(x.text, x.name); if (r.ok) r.raw = x.text; (r.ok ? rows : bad).push(r); if (i % 20 === 0) $("xmBar").style.width = Math.round(((i + 1) / all.length) * 90) + "%"; });
      // trùng hóa đơn
      const seen = new Map();
      for (const r of rows) {
        const k = [r.banMst, r.mau, r.kh, r.so].join("|");
        if (seen.has(k)) { r.notes.push(`Trùng với file ${seen.get(k)}`); r.dup = true; } else seen.set(k, r.file);
      }
      const left = D.trialLeft("xml");
      if (rows.length > left) { cut = rows.length - left; rows = rows.slice(0, left); }
      rows.sort((a, b) => (a.ngay || "").localeCompare(b.ngay || "") || a.kh.localeCompare(b.kh) || a.so.localeCompare(b.so, undefined, { numeric: true }));
      st.rows = rows;
      // Excel
      const sumTien = rows.filter((r) => !r.dup).reduce((a, r) => a + (r.tienHang || 0), 0), sumThue = rows.filter((r) => !r.dup).reduce((a, r) => a + (r.thue || 0), 0), sumTong = rows.filter((r) => !r.dup).reduce((a, r) => a + (r.tong || 0), 0);
      const sheets = [
        { name: "Bảng kê", cols: [
          { header: "STT", width: 6, type: "int" }, { header: "Mẫu số", width: 8, type: "text" }, { header: "Ký hiệu", width: 11, type: "text" }, { header: "Số HĐ", width: 11, type: "text" },
          { header: "Ngày lập", width: 11 }, { header: "MST người bán", width: 15, type: "text" }, { header: "Tên người bán", width: 36 }, { header: "MST người mua", width: 15, type: "text" },
          { header: "Tên người mua", width: 36 }, { header: "Tiền hàng", width: 15, type: "money" }, { header: "Thuế suất", width: 10 }, { header: "Tiền thuế", width: 14, type: "money" },
          { header: "Tổng thanh toán", width: 16, type: "money" }, { header: "Tiền tệ", width: 7 },
          { header: "Mã tra cứu", width: 22, type: "text" }, { header: "Đơn vị phát hành HĐ", width: 26 }, { header: "Link tra cứu", width: 40, type: "link" },
          { header: "Loại HĐ", width: 12 }, { header: "Mã CQT", width: 36, type: "text" }, { header: "Tên file", width: 30 }, { header: "Ghi chú", width: 34 }],
          rows: rows.map((r, i) => [i + 1, r.mau, r.kh, r.so, ymd(r.ngay), r.banMst, r.banTen, r.muaMst, r.muaTen, r.tienHang, r.ts, r.thue, r.tong, r.tien_te,
            r.code, r.provName, r.link || "", r.coMa ? "Có mã CQT" : "Không mã", r.cqt, r.file, r.notes.join("; ")]),
          totals: [9, 11, 12] },
        { name: "Chi tiết hàng hóa", cols: [
          { header: "Số HĐ", width: 11, type: "text" }, { header: "Ký hiệu", width: 11, type: "text" }, { header: "Ngày", width: 11 }, { header: "Người bán", width: 30 }, { header: "STT", width: 5 },
          { header: "Mã hàng", width: 12, type: "text" }, { header: "Tên hàng hóa, dịch vụ", width: 44 }, { header: "ĐVT", width: 8 }, { header: "Số lượng", width: 10, type: "money" },
          { header: "Đơn giá", width: 14, type: "money" }, { header: "Thành tiền", width: 15, type: "money" }, { header: "Thuế suất", width: 9 }],
          rows: rows.flatMap((r) => r.items.map((it) => [r.so, r.kh, ymd(r.ngay), r.banTen, it.stt, it.ma, it.ten, it.dvt, it.sl, it.dg, it.tt, it.ts])) },
      ];
      const noCode = rows.filter((r) => !r.code);
      if (noCode.length) sheets.push({ name: "Thiếu mã tra cứu", cols: [
        { header: "Số HĐ", width: 11, type: "text" }, { header: "Ký hiệu", width: 11, type: "text" }, { header: "Ngày", width: 11 }, { header: "MST người bán", width: 15, type: "text" },
        { header: "Tên người bán", width: 36 }, { header: "Tổng thanh toán", width: 16, type: "money" }, { header: "Đơn vị phát hành HĐ", width: 26 }, { header: "Cách tra cứu", width: 60 }, { header: "Link", width: 36, type: "link" }],
        rows: noCode.map((r) => [r.so, r.kh, ymd(r.ngay), r.banMst, r.banTen, r.tong, r.provName,
          r.coMa ? "XML không kèm mã tra cứu. Tra trên cổng thuế bằng MST người bán + ký hiệu + số HĐ, hoặc hỏi người bán mã tra cứu." : "HĐ không mã CQT: tra trên cổng thuế bằng MST người bán + ký hiệu + số HĐ (+ tổng tiền thuế), hoặc hỏi người bán mã tra cứu.",
          { url: GDT_LOOKUP, text: "hoadondientu.gdt.gov.vn" }]) });
      if (bad.length) sheets.push({ name: "File lỗi", cols: [{ header: "Tên file", width: 40 }, { header: "Lý do", width: 60 }], rows: bad.map((b) => [b.file, b.msg]) });
      sheets.push({ name: "Danh bạ tra cứu", cols: [{ header: "MST đơn vị", width: 13, type: "text" }, { header: "Tên gọi", width: 26 }, { header: "Tên đầy đủ", width: 52 }, { header: "Trang tra cứu", width: 50, type: "link" }],
        rows: [["", "Cổng HĐĐT Tổng cục Thuế", "Tra cứu mọi hóa đơn (kể cả không mã) theo MST + ký hiệu + số", GDT_LOOKUP]].concat(PROVIDERS.map(([mst, ten, full, url]) => [mst, ten, full, url || ""])) });
      st.xlsx = await D.buildXlsx(sheets);
      // bảng trên trang
      $("xmBody").innerHTML = rows.map((r, i) => `<tr class="${r.dup ? "bad" : r.notes.length ? "check" : ""} xmrow" data-i="${i}" title="Bấm để xem hóa đơn">
        <td class="num">${i + 1}<br><button class="xmview" type="button" data-i="${i}">Xem</button></td><td class="mono">${esc(r.kh)}</td><td class="mono">${esc(r.so)}</td><td>${esc(ymd(r.ngay))}</td>
        <td>${esc(r.banTen)}<br><small class="mono">${esc(r.banMst)}</small></td>
        <td class="num">${fmt(r.tienHang)}</td><td class="num">${fmt(r.thue)}</td><td class="num"><b>${fmt(r.tong)}</b></td>
        <td>${r.code ? `<span class="mono">${esc(r.code)}</span>` : '<span class="tag warn">Không có</span>'}<br><small>${r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.provName || "Trang tra cứu")}</a>` : esc(r.provName)}</small></td>
        <td>${r.notes.length ? `<span class="tag ${r.dup ? "bad" : "warn"}">${esc(r.notes.join("; "))}</span>` : '<span class="tag ok">OK</span>'}</td></tr>`).join("")
        + bad.map((b) => `<tr class="bad"><td></td><td colspan="8">${esc(b.file)}</td><td><span class="tag bad">${esc(b.msg)}</span></td></tr>`).join("");
      const dups = rows.filter((r) => r.dup).length, warn = rows.filter((r) => !r.dup && r.notes.length).length;
      $("xmSummary").innerHTML = `<span class="pill">${rows.length} hóa đơn</span><span class="pill">Tiền hàng ${fmt(sumTien)}</span><span class="pill">Thuế ${fmt(sumThue)}</span><span class="pill ok">Tổng ${fmt(sumTong)}</span>`
        + `<span class="pill ${noCode.length ? "warn" : "ok"}">${rows.length - noCode.length} có mã tra cứu${noCode.length ? ` · ${noCode.length} thiếu` : ""}</span>`
        + (dups ? `<span class="pill warn">${dups} trùng</span>` : "") + (warn ? `<span class="pill warn">${warn} cần xem</span>` : "") + (bad.length ? `<span class="pill warn">${bad.length} file lỗi</span>` : "");
      $("xmBar").style.width = "100%";
      D.trialUse("xml", rows.length);
      status(`Xong ${rows.length} hóa đơn${bad.length ? `, ${bad.length} file không đọc được` : ""}. Bấm vào một dòng để xem hóa đơn (in hoặc lưu PDF được). Bấm "Tải Excel" để lưu bảng kê (kèm mã tra cứu, link tra cứu, chi tiết hàng hóa và danh bạ tra cứu).` + (cut ? ` Bản dùng thử chỉ còn đủ lượt cho ${rows.length} hóa đơn, ${cut} hóa đơn còn lại chưa xử lý – kích hoạt bản quyền để xử lý hết.` : ""), !!cut);
    } catch (e) { console.error(e); status("Lỗi khi đọc: " + (e.message || e), true); }
    lock(false);
  });
  // xem hóa đơn như tờ giấy (không cần iTaxViewer)
  $("xmBody").addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const tr = e.target.closest("tr[data-i]"); if (!tr || !st.rows.length) return;
    openInvoiceViewer(D, st.rows, +tr.dataset.i);
  });
  $("xmSave").addEventListener("click", () => {
    if (!st.xlsx) return;
    const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    D.offerSave(`BangKe_HoaDonXML_${stamp}.xlsx`, st.xlsx);
  });
}
