/* =====================================================================
   HTML (1 trang .pg rộng 794px = A4 @96dpi) → PDF nhiều trang A4, ngay trên trình duyệt.
   Cách làm: dựng trong iframe ẩn → chèn ngắt trang trước dòng bảng/đoạn bị cắt ngang
   → vẽ từng trang qua SVG foreignObject lên canvas → JPEG → pdf-lib.
   PDF dạng ảnh (in/xem tốt, không chép chữ được).
   ===================================================================== */
const PW = 794, PH = 1123, SCALE = 2;

function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("Trình duyệt không vẽ được trang")); im.src = src; });
}

/* dựng iframe, chèn ngắt trang; trả về { doc, height, frame } */
async function layout(html) {
  const fr = document.createElement("iframe");
  fr.setAttribute("aria-hidden", "true");
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${PW}px;height:${PH}px;border:0;visibility:hidden`;
  document.body.appendChild(fr);
  const doc = fr.contentDocument; doc.open(); doc.write(html); doc.close();
  await new Promise((r) => setTimeout(r, 30));
  try { await doc.fonts?.ready; } catch {}
  const pg = doc.querySelector(".pg"); pg.style.minHeight = PH + "px";
  // đẩy các khối bị cắt ngang qua trang sau (lặp vì mỗi lần chèn làm dịch phần dưới)
  const blocks = () => [...pg.querySelectorAll("tr, p, .meta > div, .foot, .sig, .blk, .ln, .sgs, .tot, .rt, .chu, .ft, h2, .vv")];
  const top = (el) => el.getBoundingClientRect().top - pg.getBoundingClientRect().top;
  const MARGIN = 40;
  for (let guard = 0; guard < 400; guard++) {
    let moved = false;
    for (const el of blocks()) {
      if (el.closest("tr.pb")) continue;
      const t = top(el), h = el.getBoundingClientRect().height;
      if (h > PH - 2 * MARGIN) continue;
      const page = Math.floor(t / PH), endLimit = (page + 1) * PH - MARGIN;
      if (t + h > endLimit && t > page * PH + MARGIN) {
        const gap = (page + 1) * PH + MARGIN - t;
        if (el.tagName === "TR") {
          const sp = doc.createElement("tr"); sp.className = "pb";
          sp.innerHTML = `<td colspan="20" style="height:${gap}px"></td>`; el.parentNode.insertBefore(sp, el);
          // nhắc lại đầu bảng ở trang mới
          const th = el.closest("table")?.querySelector("thead tr");
          if (th && !el.closest("thead")) { const c = th.cloneNode(true); c.classList.add("rep"); el.parentNode.insertBefore(c, el); }
        } else {
          const sp = doc.createElement("div"); sp.style.height = gap + "px"; sp.className = "pbreak"; el.parentNode.insertBefore(sp, el);
        }
        moved = true; break;
      }
    }
    if (!moved) break;
  }
  const height = Math.ceil(Math.max(pg.scrollHeight, PH) / PH) * PH;
  pg.style.minHeight = height + "px";
  return { doc, height, frame: fr };
}

/* trả về mảng canvas, mỗi canvas 1 trang A4 */
export async function htmlToCanvases(html) {
  const { doc, height, frame } = await layout(html);
  try {
    const css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    const body = new XMLSerializer().serializeToString(doc.querySelector(".pg"));
    const pages = Math.round(height / PH), out = [];
    for (let i = 0; i < pages; i++) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW * SCALE}" height="${PH * SCALE}" viewBox="0 ${i * PH} ${PW} ${PH}">
        <foreignObject x="0" y="0" width="${PW}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" class="__b ${doc.body.className}" style="margin:0;background:#fff">
        <style>${css.replace(/\bbody\b/g, ".__b")}</style>${body}</div></foreignObject></svg>`;
      const im = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
      const cv = document.createElement("canvas"); cv.width = PW * SCALE; cv.height = PH * SCALE;
      const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      if (pages > 1) { ctx.fillStyle = "#333"; ctx.font = `${12 * SCALE}px "Times New Roman", serif`; ctx.textAlign = "center"; ctx.fillText(`${i + 1}/${pages}`, cv.width / 2, cv.height - 14 * SCALE); }
      out.push(cv);
    }
    return out;
  } finally { frame.remove(); }
}

/* HTML → PDF (Uint8Array) */
export async function htmlToPdf(html, title = "") {
  const cvs = await htmlToCanvases(html);
  const pdf = await PDFLib.PDFDocument.create();
  if (title) pdf.setTitle(title);
  pdf.setProducer("PDF Vạn Năng"); pdf.setCreator("PDF Vạn Năng");
  for (const cv of cvs) {
    let data;
    try { data = cv.toDataURL("image/jpeg", 0.9); }
    catch { throw new Error("Trình duyệt này chưa cho phép tạo PDF hàng loạt (thường gặp trên Safari/iPhone). Hãy dùng Chrome hoặc Edge, hoặc dùng nút In / Lưu PDF cho từng file."); }
    const img = await pdf.embedJpg(data);
    const page = pdf.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  return pdf.save();
}
