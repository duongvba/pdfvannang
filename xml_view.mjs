/* =====================================================================
   Xem hóa đơn XML như tờ hóa đơn (không cần iTaxViewer) + in / lưu PDF.
   Mẫu chung theo các trường của TT78; không giống hệt mẫu riêng từng nhà cung cấp.
   ===================================================================== */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (v, dec = 0) => (v == null || v === "" ? "" : Number(v).toLocaleString("vi-VN", { maximumFractionDigits: dec }));
const dmy = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? { d: m[3], m: m[2], y: m[1] } : null; };
const TCHAT = { "2": "Khuyến mại", "3": "Chiết khấu thương mại", "4": "Ghi chú" };
const sigTime = (t) => { const d = new Date(t); return t && !isNaN(d) ? d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : String(t || ""); };

export function invoiceHtml(r, raster = false) {
  const d = dmy(r.ngay), foreign = r.tien_te && r.tien_te !== "VND";
  const line = (lbl, v, cls = "") => v ? `<div class="ln ${cls}"><span class="lb">${lbl}:</span> <span class="v">${esc(v)}</span></div>` : "";
  const sigBox = (role, title, sub) => {
    const s = (r.sigs || []).find((x) => x.role === role);
    return `<div class="sg"><b>${title}</b><small>${sub}</small>${s ? `<div class="stamp"><span>Ký bởi: ${esc(s.cn || "—")}</span>${s.time ? `<span>Ngày ký: ${esc(sigTime(s.time))}</span>` : ""}</div>` : ""}</div>`;
  };
  const multi = (r.rates || []).length > 1;
  const rows = (r.items || []).map((it, i) => {
    const note = TCHAT[it.tchat];
    return `<tr${it.tchat === "4" ? ' class="note"' : ""}><td class="c">${esc(it.stt || i + 1)}</td><td>${esc(it.ten)}${note && it.tchat !== "4" ? ` <i>(${note})</i>` : ""}</td><td class="c">${esc(it.dvt)}</td>
      <td class="r">${fmt(it.sl, 4)}</td><td class="r">${fmt(it.dg, 4)}</td><td class="r">${it.tchat === "3" && it.tt ? "-" : ""}${fmt(it.tt, foreign ? 2 : 0)}</td>${multi ? `<td class="c">${esc(it.ts)}</td>` : ""}</tr>`;
  }).join("");
  const pad = Math.max(0, 6 - (r.items || []).length);
  const empty = Array.from({ length: pad }, () => `<tr class="e"><td></td><td></td><td></td><td></td><td></td><td></td>${multi ? "<td></td>" : ""}</tr>`).join("");
  const rateTbl = multi ? `<table class="rt"><tr><th>Thuế suất</th><th>Tiền chưa thuế</th><th>Tiền thuế</th></tr>${r.rates.map((x) => `<tr><td class="c">${esc(x.ts)}</td><td class="r">${fmt(x.tien)}</td><td class="r">${fmt(x.thue)}</td></tr>`).join("")}</table>` : "";
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${esc((r.mau || "") + (r.kh || ""))}_${esc(r.so)}</title><style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #e5e7eb; font: 12.5px/1.45 "Times New Roman", Times, serif; color: #111; }
  .pg { width: 210mm; min-height: 297mm; margin: 12px auto; background: #fff; padding: 12mm 12mm 14mm; box-shadow: 0 4px 18px rgba(0,0,0,.15); position: relative; }
  .frame { border: 1.5px solid #1e3a8a; padding: 8mm 7mm; min-height: 270mm; display: flex; flex-direction: column; gap: 8px; }
  .hd { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: start; }
  .tt { text-align: center; } .tt h1 { margin: 0; font-size: 21px; color: #b91c1c; letter-spacing: .5px; text-transform: uppercase; }
  .tt .en { font-style: italic; color: #444; } .tt .dt { margin-top: 4px; }
  .kh { font-size: 12px; text-align: left; white-space: nowrap; } .kh b { color: #b91c1c; font-size: 14px; }
  .cqt { text-align: center; font-size: 12px; }
  .blk { border-top: 1px dashed #94a3b8; padding-top: 6px; display: grid; gap: 1px; }
  .ln .lb { color: #333; } .ln.big .v { font-weight: 700; text-transform: uppercase; } .ln .v { font-weight: 600; }
  table { border-collapse: collapse; width: 100%; }
  .it th, .it td { border: 1px solid #475569; padding: 4px 5px; vertical-align: top; }
  .it th { background: #eef2ff; font-weight: 700; text-align: center; font-size: 12px; }
  .it tr.e td { height: 22px; } .it tr.note td { font-style: italic; color: #444; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  .tot td { border: 1px solid #475569; padding: 4px 6px; } .tot td:first-child { text-align: right; } .tot .r { font-weight: 700; width: 32%; }
  .rt { width: auto; margin-left: auto; font-size: 12px; } .rt th, .rt td { border: 1px solid #94a3b8; padding: 2px 8px; }
  .chu { font-style: italic; } .chu b { font-style: normal; }
  .sgs { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: auto; padding-top: 10px; text-align: center; }
  .sg { display: grid; gap: 2px; justify-items: center; } .sg small { font-style: italic; color: #555; }
  .stamp { margin-top: 8px; border: 1.5px solid #16a34a; color: #15803d; padding: 6px 10px; display: grid; gap: 1px; font-size: 11.5px; text-align: left; max-width: 90%; background: #f0fdf4; }
  .ft { border-top: 1px dashed #94a3b8; padding-top: 6px; font-size: 11.5px; color: #333; display: grid; gap: 1px; }
  .ft a { color: #1d4ed8; }
  .wm { position: absolute; right: 12mm; bottom: 5mm; font: 10px Arial, sans-serif; color: #9ca3af; }
  body.raster { background: #fff; } body.raster .pg { margin: 0; box-shadow: none; width: 794px; min-height: 1123px; padding: 40px 42px; } body.raster .frame { min-height: 1040px; } body.raster .wm { display: none; }
  @media print { body { background: #fff; } .pg { margin: 0; box-shadow: none; width: auto; min-height: 0; padding: 0; } .frame { min-height: 272mm; } }
  </style></head><body class="${raster ? "raster" : ""}"><div class="pg"><div class="frame">
  <div class="hd"><div class="tt"><h1>${esc(r.loai || "Hóa đơn giá trị gia tăng")}</h1>${/gia tri gia tang|gtgt/i.test((r.loai || "giá trị gia tăng").normalize("NFD").replace(/[\u0300-\u036f]/g, "")) ? '<div class="en">(VAT INVOICE)</div>' : ""}
    <div class="dt">${d ? `Ngày ${d.d} tháng ${d.m} năm ${d.y}` : esc(r.ngay)}</div></div>
    <div class="kh">Ký hiệu: <b>${esc((r.mau || "") + (r.kh || ""))}</b><br>Số: <b>${esc(r.so)}</b></div></div>
  ${r.cqt ? `<div class="cqt">Mã của cơ quan thuế: <b>${esc(r.cqt)}</b></div>` : ""}
  <div class="blk">${line("Đơn vị bán hàng", r.banTen, "big")}${line("Mã số thuế", r.banMst)}${line("Địa chỉ", r.banDc)}${line("Điện thoại", r.banDt)}${line("Email", r.banEmail)}${line("Số tài khoản", r.banStk)}</div>
  <div class="blk">${r.muaNguoi && r.muaNguoi !== r.muaTen ? line("Họ tên người mua hàng", r.muaNguoi) : ""}${line("Tên đơn vị", r.muaTen, "big")}${line("Mã số thuế", r.muaMst)}${line("Địa chỉ", r.muaDc)}${line("Mã khách hàng", r.muaMa)}${line("Email", r.muaEmail)}${line("Số tài khoản", r.muaStk)}
    <div class="ln"><span class="lb">Hình thức thanh toán:</span> <span class="v">${esc(r.httt)}</span>${foreign ? ` &nbsp; <span class="lb">Đồng tiền:</span> <span class="v">${esc(r.tien_te)}${r.ty_gia ? " (tỷ giá " + fmt(r.ty_gia, 2) + ")" : ""}</span>` : ""}</div></div>
  <table class="it"><thead><tr><th style="width:6%">STT</th><th>Tên hàng hóa, dịch vụ</th><th style="width:9%">Đơn vị tính</th><th style="width:9%">Số lượng</th><th style="width:13%">Đơn giá</th><th style="width:16%">Thành tiền</th>${multi ? '<th style="width:8%">Thuế suất</th>' : ""}</tr>
    <tr><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6 = 4 x 5</th>${multi ? "<th>7</th>" : ""}</tr></thead><tbody>${rows}${empty}</tbody></table>
  <table class="tot">
    <tr><td>Cộng tiền hàng:</td><td class="r">${fmt(r.tienHang, foreign ? 2 : 0)}</td></tr>
    ${r.ttckm ? `<tr><td>Chiết khấu thương mại:</td><td class="r">${fmt(r.ttckm)}</td></tr>` : ""}
    <tr><td>Thuế suất GTGT: <b>${esc(r.ts || "")}</b> &nbsp;&nbsp; Tiền thuế GTGT:</td><td class="r">${fmt(r.thue, foreign ? 2 : 0)}</td></tr>
    <tr><td><b>Tổng tiền thanh toán:</b></td><td class="r">${fmt(r.tong, foreign ? 2 : 0)}</td></tr></table>
  ${rateTbl}
  <div class="chu">Số tiền viết bằng chữ: <b>${esc(r.chu)}</b></div>
  <div class="sgs">${sigBox("mua", "Người mua hàng", "(Ký, ghi rõ họ tên)")}${sigBox("ban", "Người bán hàng", "(Ký, đóng dấu, ghi rõ họ tên)")}</div>
  <div class="ft">${r.code ? `<div>Mã tra cứu: <b>${esc(r.code)}</b>${r.provName ? ` · Đơn vị phát hành: ${esc(r.provName)}` : ""}</div>` : ""}
    ${r.link ? `<div>Tra cứu tại: <a href="${esc(r.link)}">${esc(r.link)}</a></div>` : `<div>Tra cứu tại: <a href="https://hoadondientu.gdt.gov.vn/">hoadondientu.gdt.gov.vn</a></div>`}
    <div>(Bản thể hiện của hóa đơn điện tử, dựng từ file XML: ${esc(r.file)})</div></div>
  </div><div class="wm">PDF Vạn Năng</div></div></body></html>`;
}

/* cửa sổ xem: chuyển qua lại các hóa đơn, in / lưu PDF, tải XML gốc */
export function openInvoiceViewer(D, rows, start = 0) {
  if (!rows.length) return;
  let i = Math.max(0, Math.min(start, rows.length - 1));
  document.getElementById("xvBox")?.remove();
  if (!document.getElementById("xvCss")) {
    const s = document.createElement("style"); s.id = "xvCss";
    s.textContent = `#xvBox{position:fixed;inset:0;z-index:950;background:rgba(15,23,42,.55);display:grid;grid-template-rows:auto 1fr}
#xvBox .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:var(--sheet);border-bottom:1px solid var(--line)}
#xvBox .bar b{font:600 14px var(--font-body);margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50vw}
#xvBox .bar button{font:600 13px var(--font-body);padding:7px 12px;border-radius:8px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer}
#xvBox .bar button.pri{background:var(--stamp);border-color:var(--stamp);color:#fff}#xvBox .bar button:disabled{opacity:.45;cursor:default}
#xvBox .bar span{font-size:13px;color:var(--muted)}#xvBox iframe{border:0;width:100%;height:100%;background:#e5e7eb}`;
    document.head.appendChild(s);
  }
  const box = document.createElement("div"); box.id = "xvBox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Xem hóa đơn");
  box.innerHTML = `<div class="bar"><b id="xvT"></b><button type="button" id="xvP" title="Hóa đơn trước (←)">‹ Trước</button><span id="xvN"></span><button type="button" id="xvX" title="Hóa đơn sau (→)">Sau ›</button>
    <button type="button" id="xvXml">Tải XML gốc</button><button type="button" class="pri" id="xvPrint">🖨 In / Lưu PDF</button><button type="button" id="xvC" aria-label="Đóng">✕ Đóng</button></div><iframe id="xvF" title="Hóa đơn"></iframe>`;
  document.body.appendChild(box);
  const $ = (k) => box.querySelector("#" + k);
  const show = () => {
    const r = rows[i];
    $("xvF").srcdoc = invoiceHtml(r);
    $("xvT").textContent = `${(r.mau || "") + r.kh} · Số ${r.so} · ${r.banTen}`;
    $("xvN").textContent = `${i + 1}/${rows.length}`; $("xvP").disabled = i === 0; $("xvX").disabled = i === rows.length - 1;
  };
  const close = () => { box.remove(); document.removeEventListener("keydown", key); };
  const key = (e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft" && i > 0) { i--; show(); } else if (e.key === "ArrowRight" && i < rows.length - 1) { i++; show(); } };
  document.addEventListener("keydown", key);
  $("xvP").addEventListener("click", () => { if (i > 0) { i--; show(); } });
  $("xvX").addEventListener("click", () => { if (i < rows.length - 1) { i++; show(); } });
  $("xvC").addEventListener("click", close);
  $("xvPrint").addEventListener("click", () => { const w = $("xvF").contentWindow; w.focus(); w.print(); });
  $("xvXml").addEventListener("click", () => { const r = rows[i]; if (r.raw) D.offerSave(String(r.file).split(/[\\/›]/).pop().trim() || "hoadon.xml", new Blob([r.raw], { type: "application/xml" })); });
  show();
}
