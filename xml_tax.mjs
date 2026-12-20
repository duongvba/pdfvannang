/* =====================================================================
   Hồ sơ thuế điện tử XML (thuedientu / dichvucong): đọc + dựng bản thể hiện
   - Thông báo của cơ quan thuế (TBaoThueDTu): 843 tiếp nhận (01-1/TB-TĐT), 844 chấp nhận (01-2/TB-TĐT), loại khác dạng chung
   - Tờ khai (HSoThueDTu): 01/GTGT (TT80) đủ mẫu; tờ khai khác: bảng chỉ tiêu – giá trị
   ===================================================================== */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const all = (el, name) => (el ? [...el.getElementsByTagNameNS("*", name)] : []);
const one = (el, name) => all(el, name)[0] || null;
const tx = (el, name) => { const e = name ? one(el, name) : el; return e && e.getAttribute("xsi:nil") !== "true" ? e.textContent.trim() : ""; };
const money = (v) => { const n = Number(String(v || "").replace(/,/g, "")); return v === "" || v == null ? "" : Number.isFinite(n) ? n.toLocaleString("vi-VN") : v; };
const D = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(iso || "") || /^(\d{2})\/(\d{2})\/(\d{4})/.exec(iso || ""); if (!m) return null; return m[0].includes("/") ? { y: m[3], m: m[2], d: m[1] } : { y: m[1], m: m[2], d: m[3], h: m[4], mi: m[5], s: m[6] }; };
const longDate = (iso) => { const d = D(iso); return d ? `ngày ${+d.d} tháng ${+d.m} năm ${d.y}` : ""; };
const atTime = (iso, sec = true) => { const d = D(iso); return d && d.h ? `${d.h} giờ ${d.mi} phút${sec && d.s ? " " + d.s + " giây" : ""} ${longDate(iso)}` : longDate(iso); };

function signer(doc) {
  const sg = one(doc, "Signature"); if (!sg) return null;
  const subj = tx(sg, "X509SubjectName"), cn = (/(?:^|,\s*)CN=("?)([^,"]+)\1/.exec(subj) || [])[2] || "";
  const t = tx(doc, "SigningTime"); const d = new Date(t);
  return { cn, time: t && !isNaN(d) ? d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : t };
}
/* "Mẫu số 01/GTGT (TT80/2021)" → "GTGT"; "05/KK-TNCN" → "KK-TNCN" */
export function formCode(name) {
  const m = /(\d{2}[a-z]?)\/([A-ZĐ0-9]+(?:-[A-ZĐ0-9]+)*)(?![\p{L}\d])/iu.exec(name || "");
  return m ? m[2].toUpperCase() : "";
}

/* ---------- đọc ---------- */
export function parseTaxXml(xmlText, fileName) {
  const doc = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ""), "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return null;
  const root = doc.documentElement.localName;
  if (root === "TBaoThueDTu") {
    const ct = one(doc, "CTietHoSoThue");
    const r = {
      kind: "tb", file: fileName, doc, sig: signer(doc),
      maTB: tx(doc, "maTBao"), tenTB: tx(doc, "tenTBao"), soTB: tx(doc, "soTBao"), ngayTB: tx(doc, "ngayTBao"),
      cqt: tx(doc, "tenCQT"), mst: tx(doc, "maNNhan"), ten: tx(doc, "tenNNhan"), diaChi: tx(doc, "diaChiNNhan"),
      tokhai: tx(ct, "tokhai-phuluc"), loaiTK: tx(ct, "loaiToKhai"), ky: tx(ct, "kyTinhThue"), lan: tx(ct, "lanNop"),
      maGD: tx(doc, "maGiaoDichDTu"), ngayHS: tx(doc, "ngayHoSo") || tx(doc, "ngayNopThucTe"), ngayCN: tx(doc, "ngayChapNhan"), ngayHT: tx(doc, "ngayHoanThanh"),
      duongDan: tx(doc, "duongDan"), lyDo: tx(doc, "LyDo"), trangThai: tx(doc, "trangThai"),
      items: all(doc, "CTietHoSoThue").map((c) => ({ tokhai: tx(c, "tokhai-phuluc"), loai: tx(c, "loaiToKhai"), ky: tx(c, "kyTinhThue"), lan: tx(c, "lanNop") })),
    };
    r.form = formCode(r.tokhai);
    r.code = r.maTB === "843" ? "TBTN" : r.maTB === "844" ? "TBCN" : "TB";
    return r;
  }
  if (root === "HSoThueDTu") {
    const tk = one(doc, "TKhaiThue"), nnt = one(doc, "NNT");
    const r = {
      kind: "tk", file: fileName, doc, sig: signer(doc),
      maTK: tx(tk, "maTKhai"), tenTK: tx(tk, "tenTKhai"), moTa: tx(tk, "moTaBMau"), loai: tx(tk, "loaiTKhai"), soLan: tx(tk, "soLan"),
      kieuKy: tx(tk, "kieuKy"), kyRaw: tx(tk, "kyKKhai"), tuNgay: tx(tk, "kyKKhaiTuNgay"), denNgay: tx(tk, "kyKKhaiDenNgay"),
      cqt: tx(tk, "tenCQTNoiNop"), ngayLap: tx(tk, "ngayLapTKhai"), ngayKy: tx(tk, "ngayKy"), nguoiKy: tx(tk, "nguoiKy"),
      mst: tx(nnt, "mst"), ten: tx(nnt, "tenNNT"), diaChi: [tx(nnt, "dchiNNT"), tx(nnt, "phuongXa"), tx(nnt, "tenHuyenNNT"), tx(nnt, "tenTinhNNT")].filter(Boolean).join(", "),
      dthoai: tx(nnt, "dthoaiNNT"), email: tx(nnt, "emailNNT"),
    };
    r.form = formCode(r.tenTK) || formCode(r.moTa);
    r.code = "TK";
    r.ky = (r.kieuKy === "Q" ? "Q" : r.kieuKy === "M" ? "T" : "") + r.kyRaw;   // Q3/2026, T9/2026, 2026
    return r;
  }
  return null;
}

/* kỳ "Q3/2026" | "3/2026" | "T09/2026" | "2026" → { q|m, y } */
export function parseKy(ky) {
  const s = String(ky || "").trim();
  let m;
  if ((m = /^Q\s*(\d)\s*\/\s*(\d{4})$/i.exec(s))) return { q: +m[1], y: m[2] };
  if ((m = /^(?:T|th[aá]ng\s*)?(\d{1,2})\s*\/\s*(\d{4})$/i.exec(s))) return { m: +m[1], y: m[2], bare: !/^T/i.test(s) };
  if ((m = /^(\d{4})$/.exec(s))) return { y: m[1] };
  return null;
}

/* ---------- dựng HTML ---------- */
const BASE_CSS = `
* { box-sizing: border-box; }
body { margin: 0; background: #e5e7eb; font: 14px/1.45 "Times New Roman", Times, serif; color: #000; }
.pg { width: 794px; min-height: 1123px; margin: 12px auto; background: #fff; padding: 40px 48px; box-shadow: 0 4px 18px rgba(0,0,0,.15); }
body.raster { background: #fff; } body.raster .pg { margin: 0; box-shadow: none; }
.hdr { display: grid; grid-template-columns: 38% 62%; text-align: center; font-size: 13.5px; }
.hdr b { display: block; } .hdr .ul::after { content: ""; display: block; width: 90px; margin: 2px auto 0; border-top: 1px solid #000; }
.mau { float: right; border: 1px solid #000; padding: 3px 8px; font-size: 12px; text-align: center; max-width: 260px; margin: -10px -6px 6px 10px; }
.mau i { display: block; font-size: 10.5px; }
h2 { text-align: center; margin: 22px 0 2px; font-size: 16px; } .vv { text-align: center; font-weight: 700; margin-bottom: 14px; }
p { margin: 4px 0; text-align: justify; text-indent: 28px; } p.l { text-indent: 28px; } p.ni { text-indent: 0; }
.sig { margin-top: 24px; display: inline-grid; grid-template-columns: auto 1fr; gap: 0 8px; align-items: center; border-top: 1px solid #999; padding-top: 8px; color: #b91c1c; font: 13px Arial, sans-serif; }
.sig .ck { width: 26px; height: 26px; border-radius: 50%; background: #16a34a; color: #fff; display: grid; place-items: center; font-weight: 700; grid-row: span 2; }
.sig span { color: #1f6b2b; } .sig em { color: #b91c1c; font-style: italic; }
table { border-collapse: collapse; width: 100%; }
.tk td, .tk th { border: 1px solid #000; padding: 3px 5px; vertical-align: middle; font-size: 13px; }
.tk th { font-weight: 700; text-align: center; } .tk .c { text-align: center; } .tk .r { text-align: right; white-space: nowrap; }
.tk tr.h td { font-weight: 700; } .tk td.code { width: 52px; text-align: center; white-space: nowrap; }
.tk tr.pb td { border: none !important; padding: 0 !important; }
.meta div { margin: 2px 0; } .small { font-size: 12.5px; }
.foot { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 16px; font-size: 13.5px; }
.foot .rt { text-align: center; }
`;
const wrap = (title, body, raster) => `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${BASE_CSS}</style></head><body class="${raster ? "raster" : ""}"><div class="pg doc">${body}</div></body></html>`;
const sigBox = (s, def) => s ? `<div class="sig"><div class="ck">✓</div><span>Ký điện tử bởi: <em>${esc(s.cn || def)}</em></span><span>Ngày ký: ${esc(s.time)}.</span></div>` : "";
const header = (r, mau) => `<div class="mau">Mẫu số: <b>${mau}</b><i>(Ban hành kèm theo Thông tư số 19/2021/TT-BTC ngày 18/3/2021 của Bộ trưởng Bộ Tài chính)</i></div>
  <div class="hdr" style="clear:both"><div>BỘ TÀI CHÍNH<b class="ul">CỤC THUẾ</b><div style="margin-top:8px">Số: ${esc(r.soTB)}</div></div>
  <div><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><b class="ul">Độc lập - Tự do - Hạnh phúc</b><div style="margin-top:8px"><i>Hà Nội, ${longDate(r.ngayTB)}</i></div></div></div>`;

function noticeHtml(r, raster) {
  const ct = (r.items.length ? r.items : [{ tokhai: r.tokhai, loai: r.loaiTK, ky: r.ky, lan: r.lan }]);
  const list = ct.map((c) => `<p class="l">- Tên tờ khai/Phụ lục: ${esc(c.tokhai)}</p><p class="l">- Loại tờ khai: ${esc(c.loai)}</p><p class="l">- Kỳ tính thuế: ${esc(c.ky)}</p><p class="l">- Lần nộp hoặc lần bổ sung: ${esc(c.lan)}</p>`).join("");
  const can = `<p>Căn cứ quy định tại Luật Quản lý thuế ngày 13/6/2019;</p><p>Căn cứ quy định tại Thông tư số 19/2021/TT-BTC ngày 18/3/2021 của Bộ trưởng Bộ Tài chính hướng dẫn giao dịch điện tử trong lĩnh vực thuế.</p>`;
  let body;
  if (r.maTB === "843") {
    body = header(r, "01-1/TB-TĐT") + `<h2>THÔNG BÁO</h2><div class="vv">V/v: Tiếp nhận hồ sơ khai thuế điện tử</div>${can}
      <p>Căn cứ hồ sơ khai thuế/BCTC/BCAC của ${esc(r.ten)} gửi tới cơ quan thuế lúc ${atTime(r.ngayHS)}, cụ thể như sau:</p>${list}
      ${r.maGD ? `<p class="l">- Mã giao dịch điện tử: ${esc(r.maGD)}</p>` : ""}
      <p>Hồ sơ khai thuế của người nộp thuế đã được cơ quan thuế tiếp nhận vào lúc ${atTime(r.ngayHS)}</p>
      <p>Nếu có vướng mắc, xin vui lòng truy cập theo đường dẫn https://thuedientu.gdt.gov.vn hoặc liên hệ với cơ quan thuế nơi nộp hồ sơ để được hỗ trợ.</p>
      <p>Cơ quan thuế thông báo để ${esc(r.ten)} biết và thực hiện./.</p>`;
  } else if (r.maTB === "844") {
    body = header(r, "01-2/TB-TĐT") + `<h2>THÔNG BÁO</h2><div class="vv">V/v: Chấp nhận việc nộp hồ sơ khai thuế điện tử</div>${can}
      <p>Căn cứ hồ sơ khai thuế/BCTC/BCAC của ${esc(r.ten)} gửi tới cơ quan thuế ${esc(r.cqt)} đã được cổng thông tin điện tử của CỤC THUẾ thông báo tiếp nhận vào lúc ${atTime(r.ngayHS, false)} mã giao dịch điện tử ${esc(r.maGD)}. Cơ quan thuế thông báo về việc chấp nhận hồ sơ khai thuế/BCTC/BCAC của ${esc(r.ten)} gửi tới cơ quan thuế ${esc(r.cqt)}, cụ thể như sau:</p>${list}
      <p>Hồ sơ khai thuế (HSKT) của người nộp thuế được cơ quan thuế chấp nhận vào lúc ${atTime(r.ngayHT || r.ngayCN, false)}. Ngày hoàn thành việc nộp HSKT điện tử của NNT là ${longDate(r.ngayHT || r.ngayCN)}.</p>
      <p>Trường hợp hồ sơ cần giải trình, bổ sung thông tin, tài liệu, cơ quan thuế sẽ có thông báo gửi người nộp thuế. Cơ quan thuế sẽ thực hiện trả kết quả giải quyết hồ sơ cho người nộp thuế qua ${esc(r.duongDan || "https://thuedientu.gdt.gov.vn")}</p>
      <p>Trường hợp cần biết thêm thông tin chi tiết, NNT vui lòng liên hệ với Cơ quan thuế quản lý trực tiếp để được hỗ trợ.</p>
      <p>Cơ quan thuế thông báo để NNT biết và thực hiện./.</p>`;
  } else {
    body = header(r, "TB-TĐT") + `<h2>THÔNG BÁO</h2><div class="vv">${esc(r.tenTB)}</div>
      <p class="ni">Kính gửi: ${esc(r.ten)} — Mã số thuế: ${esc(r.mst)}</p><p class="ni">Địa chỉ: ${esc(r.diaChi)}</p>${list}
      ${r.maGD ? `<p class="l">- Mã giao dịch điện tử: ${esc(r.maGD)}</p>` : ""}${r.lyDo ? `<p class="l">- Lý do: ${esc(r.lyDo)}</p>` : ""}
      ${r.ngayHS ? `<p class="l">- Thời gian nộp: ${atTime(r.ngayHS)}</p>` : ""}<p class="ni small" style="margin-top:10px;color:#555">(Bản thể hiện dạng chung của thông báo, dựng từ file XML)</p>`;
  }
  return wrap(`${r.code}_${r.form}_${r.ky}`, body + sigBox(r.sig, "CỤC THUẾ"), raster);
}

/* ---------- tờ khai 01/GTGT (TT80/2021) ---------- */
const GTGT_ROWS = [
  ["A", "Không phát sinh hoạt động mua, bán trong kỳ (đánh dấu \"X\")", "21", null, "h", "x"],
  ["B", "Thuế giá trị gia tăng còn được khấu trừ kỳ trước chuyển sang", null, "22", "h"],
  ["C", "Kê khai thuế giá trị gia tăng phải nộp ngân sách nhà nước", null, null, "h"],
  ["I", "Hàng hoá, dịch vụ mua vào trong kỳ", null, null, "h"],
  ["1", "Giá trị và thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào", "23", "24"],
  ["", "Trong đó: hàng hóa, dịch vụ nhập khẩu", "23a", "24a"],
  ["2", "Thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào được khấu trừ kỳ này", null, "25"],
  ["II", "Hàng hoá, dịch vụ bán ra trong kỳ", null, null, "h"],
  ["1", "Hàng hóa, dịch vụ bán ra không chịu thuế giá trị gia tăng", "26", null],
  ["2", "Hàng hóa, dịch vụ bán ra chịu thuế giá trị gia tăng<br>([27]=[29]+[30]+[32]+[32a]; [28]=[31]+[33])", "27", "28"],
  ["a", "Hàng hoá, dịch vụ bán ra chịu thuế suất 0%", "29", null],
  ["b", "Hàng hoá, dịch vụ bán ra chịu thuế suất 5%", "30", "31"],
  ["c", "Hàng hoá, dịch vụ bán ra chịu thuế suất 10%", "32", "33"],
  ["d", "Hàng hoá, dịch vụ bán ra không tính thuế", "32a", null],
  ["3", "Tổng doanh thu và thuế giá trị gia tăng của hàng hóa, dịch vụ bán ra<br>([34]=[26]+[27]; [35]=[28])", "34", "35"],
  ["III", "Thuế giá trị gia tăng phát sinh trong kỳ ([36]=[35]-[25])", null, "36", "h"],
  ["IV", "Điều chỉnh tăng, giảm thuế giá trị gia tăng còn được khấu trừ của các kỳ trước", null, null, "h"],
  ["1", "Điều chỉnh giảm", null, "37"],
  ["2", "Điều chỉnh tăng", null, "38"],
  ["V", "Thuế giá trị gia tăng nhận bàn giao được khấu trừ trong kỳ", null, "39a", "h"],
  ["VI", "Xác định nghĩa vụ thuế giá trị gia tăng phải nộp trong kỳ:", null, null, "h"],
  ["1", "Thuế giá trị gia tăng phải nộp của hoạt động sản xuất kinh doanh trong kỳ<br>{[40a]=([36]-[22]+[37]-[38]-[39a]) ≥ 0}", null, "40a"],
  ["2", "Thuế giá trị gia tăng mua vào của dự án đầu tư được bù trừ với thuế GTGT còn phải nộp của hoạt động sản xuất kinh doanh cùng kỳ tính thuế ([40b]≤[40a])", null, "40b"],
  ["3", "Thuế giá trị gia tăng còn phải nộp trong kỳ ([40]=[40a]-[40b])", null, "40"],
  ["4", "Thuế giá trị gia tăng chưa khấu trừ hết kỳ này<br>{[41]=([36]-[22]+[37]-[38]-[39a]) ≤ 0}", null, "41"],
  ["4.1", "Thuế giá trị gia tăng đề nghị hoàn ([42] ≤ [41])", null, "42"],
  ["4.2", "Thuế giá trị gia tăng còn được khấu trừ chuyển kỳ sau ([43]=[41]-[42])", null, "43"],
];
function kyText(r) {
  const k = parseKy(r.ky);
  if (!k) return esc(r.kyRaw);
  return k.q ? `Quý ${k.q} năm ${k.y}` : k.m ? `Tháng ${k.m} năm ${k.y}` : `Năm ${k.y}`;
}
function tkGtgtHtml(r, raster) {
  const d = r.doc, v = (c) => tx(d, "ct" + c);
  const cell = (c, x) => c ? `<td class="code">[${c}]</td><td class="r">${x ? (v(c) === "true" || v(c) === "1" ? "[X]" : "[ ]") : money(v(c))}</td>` : `<td class="code"></td><td></td>`;
  const rows = GTGT_ROWS.map(([stt, lb, l, rr, h, x]) => `<tr class="${h || ""}"><td class="c">${stt}</td><td>${lb}</td>${cell(l, x)}${cell(rr)}</tr>`).join("");
  const lan = r.loai === "B" ? `[02] Lần đầu: [ ] [03] Bổ sung lần thứ: [${esc(r.soLan)}]` : "[02] Lần đầu: [X] [03] Bổ sung lần thứ: [ ]";
  const nd = D(r.ngayKy) || D(r.ngayLap);
  const body = `<div class="mau">Mẫu số: <b>01/GTGT</b><i>(Ban hành kèm theo Thông tư số 80/2021/TT-BTC ngày 29 tháng 9 năm 2021 của Bộ trưởng Bộ Tài chính)</i></div>
    <div style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><br>-------------------------</div>
    <h2 style="margin-top:10px">${esc(r.tenTK).toUpperCase()}</h2>
    <div style="text-align:center;font-style:italic">(Áp dụng đối với người nộp thuế tính thuế theo phương pháp khấu trừ có hoạt động sản xuất kinh doanh)</div>
    <div style="text-align:center;margin-top:6px">[01a] Tên hoạt động sản xuất kinh doanh: ${esc(tx(d, "ten_NganhNghe"))}<br>[01b] Kỳ tính thuế: ${kyText(r)}<br>${lan}</div>
    <div class="meta" style="margin-top:6px"><div>[04] Tên người nộp thuế: <b>${esc(r.ten)}</b></div><div>[05] Mã số thuế: <b>${esc(r.mst)}</b></div>
      <div>[06] Tên đại lý thuế (nếu có): ${esc(tx(d, "tenDLyThue"))}</div><div>[07] Mã số thuế: ${esc(tx(d, "mstDLyThue"))}</div>
      <div>[08] Hợp đồng đại lý thuế: Số ${esc(tx(d, "soHDongDLyThue"))} &nbsp;&nbsp;&nbsp; Ngày: ${esc(tx(d, "ngayKyHDDLyThue"))}</div>
      <div>[09] Tên đơn vị phụ thuộc/địa điểm kinh doanh của hoạt động sản xuất kinh doanh khác tỉnh nơi đóng trụ sở chính: ${esc(v("09"))}</div>
      <div>[10] Mã số thuế đơn vị phụ thuộc/Mã số địa điểm kinh doanh: ${esc(v("10"))}</div>
      <div>[11] Địa chỉ nơi có hoạt động sản xuất kinh doanh khác tỉnh nơi đóng trụ sở chính: ${esc([tx(d, "ct11a_phuongXa_ten"), tx(d, "ct11b_quanHuyen_ten"), tx(d, "ct11c_tinhTP_ten")].filter(Boolean).join(", "))}</div></div>
    <div style="text-align:right;font-style:italic;margin:4px 0">Đơn vị tiền: đồng Việt Nam</div>
    <table class="tk"><thead><tr><th style="width:44px">STT</th><th>Chỉ tiêu</th><th colspan="2" style="width:170px">Giá trị hàng hóa, dịch vụ (chưa có thuế giá trị gia tăng)</th><th colspan="2" style="width:150px">Thuế giá trị gia tăng</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="ni" style="margin-top:10px">Tôi cam đoan số liệu khai trên là đúng và chịu trách nhiệm trước pháp luật về những số liệu đã khai./.</p>
    <div class="foot"><div><b>NHÂN VIÊN ĐẠI LÝ THUẾ</b><br>Họ và tên: ${esc(tx(d, "tenNVienDLyThue"))}<br>Chứng chỉ hành nghề số: ${esc(tx(d, "cchiHNghe"))}</div>
      <div class="rt">${nd ? `<i>Ngày ${+nd.d} tháng ${+nd.m} năm ${nd.y}</i><br>` : ""}<b>NGƯỜI NỘP THUẾ hoặc<br>ĐẠI DIỆN HỢP PHÁP CỦA NGƯỜI NỘP THUẾ</b><br><i>Ký, ghi rõ họ tên, chức vụ và đóng dấu (nếu có)</i><br>${esc(r.nguoiKy)}</div></div>
    ${sigBox(r.sig, r.ten)}`;
  return wrap(`TK_${r.form}_${r.ky}`, body, raster);
}
/* tờ khai chưa có mẫu riêng: thông tin chung + bảng chỉ tiêu – giá trị */
function tkGenericHtml(r, raster) {
  const d = r.doc, rows = [];
  const walk = (el, depth) => {
    for (const c of el.children) {
      if (c.localName === "Signature") continue;
      if (c.children.length) { rows.push(`<tr class="h"><td colspan="2" style="padding-left:${6 + depth * 14}px">${esc(c.localName)}</td></tr>`); walk(c, depth + 1); }
      else if (c.textContent.trim() && c.getAttribute("xsi:nil") !== "true") rows.push(`<tr><td style="padding-left:${6 + depth * 14}px">[${esc(c.localName)}]</td><td class="r">${esc(/^-?\d+(\.\d+)?$/.test(c.textContent.trim()) ? money(c.textContent.trim()) : c.textContent.trim())}</td></tr>`);
    }
  };
  const main = one(d, "CTieuTKhaiChinh"); if (main) walk(main, 0);
  const pl = one(d, "PLuc"); if (pl) { rows.push(`<tr class="h"><td colspan="2">PHỤ LỤC</td></tr>`); walk(pl, 1); }
  const body = `<div style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><br>-------------------------</div>
    <h2>${esc(r.tenTK).toUpperCase()}</h2><div style="text-align:center">Kỳ tính thuế: ${kyText(r)} · ${r.loai === "B" ? "Bổ sung lần " + esc(r.soLan) : "Lần đầu"}</div>
    <div class="meta" style="margin:10px 0"><div>Tên người nộp thuế: <b>${esc(r.ten)}</b></div><div>Mã số thuế: <b>${esc(r.mst)}</b></div><div>Địa chỉ: ${esc(r.diaChi)}</div><div>Cơ quan thuế: ${esc(r.cqt)}</div></div>
    <table class="tk"><thead><tr><th>Chỉ tiêu</th><th style="width:200px">Giá trị</th></tr></thead><tbody>${rows.join("")}</tbody></table>
    <p class="ni small" style="margin-top:8px;color:#555">(Bản thể hiện dạng bảng chỉ tiêu, dựng từ file XML. Tờ khai này chưa có mẫu trình bày riêng.)</p>${sigBox(r.sig, r.ten)}`;
  return wrap(`TK_${r.form}_${r.ky}`, body, raster);
}
export function taxHtml(r, raster) {
  if (r.kind === "tb") return noticeHtml(r, raster);
  if (r.form === "GTGT" && one(r.doc, "ct40a")) return tkGtgtHtml(r, raster);
  return tkGenericHtml(r, raster);
}
