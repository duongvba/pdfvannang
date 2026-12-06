/* =====================================================================
   Kính lúp đồng bộ: rê chuột (hoặc chạm giữ trên điện thoại) vào một ảnh,
   các ảnh cùng nhóm đều phóng to đúng chỗ đó. Lăn chuột để đổi mức phóng.
   getHi(): trả về các canvas độ phân giải cao (cùng thứ tự với canvases), có thể null khi chưa sẵn.
   ===================================================================== */
const CSS = `
.lpwrap{position:relative}
.lp{position:absolute;width:230px;height:230px;border-radius:14px;border:2px solid #fff;box-shadow:0 6px 22px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.25);pointer-events:none;z-index:5;overflow:hidden;background:#fff;display:none}
.lp canvas{width:100%;height:100%;display:block}
.lp .z{position:absolute;right:6px;bottom:5px;font:700 11px system-ui,sans-serif;background:rgba(0,0,0,.6);color:#fff;border-radius:6px;padding:1px 6px}
.lp .w{position:absolute;inset:auto 0 0 0;top:auto;text-align:center;font:600 11px system-ui,sans-serif;color:#555;background:rgba(255,255,255,.85);padding:2px}
`;
let cssDone = false;
export function attachLoupe({ canvases, getHi, enabled = () => true, size = 230 }) {
  if (!cssDone) { const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); cssDone = true; }
  let zoom = 2.5, active = false, hi = null, pending = false;
  const lps = canvases.map((cv) => {
    const box = cv.parentElement; box.classList.add("lpwrap");
    const lp = document.createElement("div"); lp.className = "lp"; lp.style.width = lp.style.height = size + "px";
    lp.innerHTML = `<canvas></canvas><span class="z"></span>`; box.appendChild(lp);
    return { cv, box, lp, c: lp.querySelector("canvas") };
  });
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  async function ensureHi() {
    if (hi || pending) return; pending = true;
    try { hi = await getHi(); } catch (e) { console.warn(e); }
    pending = false;
  }
  function draw(fx, fy) {
    for (const L of lps) {
      const r = L.cv.getBoundingClientRect(); if (!r.width) continue;
      const src = (hi && hi[lps.indexOf(L)]) || L.cv;               // chưa có ảnh nét: tạm dùng ảnh đang hiện
      const k = src.width / r.width, sw = (size / zoom) * k, sh = sw;
      const sx = fx * src.width - sw / 2, sy = fy * src.height - sh / 2;
      const D = dpr(); L.c.width = L.c.height = Math.round(size * D);
      const x = L.c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, L.c.width, L.c.height);
      x.imageSmoothingQuality = "high";
      x.drawImage(src, sx, sy, sw, sh, 0, 0, L.c.width, L.c.height);
      // đặt kính lúp tại vị trí tương ứng trong khung (có tính phần đã cuộn)
      const br = L.box.getBoundingClientRect();
      let left = r.left - br.left + L.box.scrollLeft + fx * r.width - size / 2, top = r.top - br.top + L.box.scrollTop + fy * r.height - size / 2;
      left = Math.max(L.box.scrollLeft, Math.min(L.box.scrollLeft + L.box.clientWidth - size, left));
      top = Math.max(L.box.scrollTop, Math.min(L.box.scrollTop + L.box.clientHeight - size, top));
      L.lp.style.left = left + "px"; L.lp.style.top = top + "px"; L.lp.style.display = "block";
      L.lp.querySelector(".z").textContent = `${zoom.toFixed(1).replace(".0", "")}×${hi ? "" : " …"}`;
    }
  }
  const hide = () => { active = false; lps.forEach((L) => (L.lp.style.display = "none")); };
  let last = null;
  const at = (L, e) => { const r = L.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const inside = ([fx, fy]) => fx >= 0 && fy >= 0 && fx <= 1 && fy <= 1;
  lps.forEach((L) => {
    L.cv.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" && !active) return;
      if (!enabled()) { hide(); return; }
      const p = at(L, e); if (!inside(p)) { hide(); return; }
      active = true; last = p; draw(...p);
      if (!hi) ensureHi().then(() => { if (active && last) draw(...last); });
    });
    L.cv.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") hide(); });
    L.cv.addEventListener("wheel", (e) => {
      if (!active || !enabled()) return;
      e.preventDefault(); zoom = Math.max(1.5, Math.min(6, zoom * (e.deltaY < 0 ? 1.15 : 0.87))); if (last) draw(...last);
    }, { passive: false });
    // điện thoại: chạm giữ 0,3 giây rồi kéo
    let tmr = null;
    L.cv.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || !enabled()) return;
      const p = at(L, e); clearTimeout(tmr);
      tmr = setTimeout(() => { active = true; last = p; draw(...p); ensureHi().then(() => { if (active && last) draw(...last); }); }, 300);
    });
    L.cv.addEventListener("touchmove", (e) => {
      if (!active) { clearTimeout(tmr); return; }
      e.preventDefault(); const t = e.touches[0]; const p = at(L, t); if (inside(p)) { last = p; draw(...p); }
    }, { passive: false });
    ["pointerup", "pointercancel", "touchend"].forEach((ev) => L.cv.addEventListener(ev, (e) => { clearTimeout(tmr); if (e.pointerType === "touch" || ev === "touchend") hide(); }));
  });
  return { reset() { hi = null; hide(); }, hide };
}
