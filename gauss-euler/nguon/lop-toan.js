/* Gauss vs Euler · trang dựng: ?mode=plate&id=P1 → một lớp hiệu ứng trên nền đen; ?mode=guide → bản dựng thô. */
import { makeVFX, PLATES, buildGlyphs, GLYPH_LIST } from './vfx.js';
const Q = new URLSearchParams(location.search);
const MODE = Q.get('mode') || 'plate', ID = Q.get('id') || 'P1';
const W = +(Q.get('w') || 1920), H = +(Q.get('h') || 1080);
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
(async () => {
  await document.fonts.ready;
  await buildGlyphs(GLYPH_LIST);
  const vfx = makeVFX(W, H);
  if (MODE === 'plate') {
    const plate = new PLATES[ID]();
    window.render = t => { ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(vfx.draw(plate, t), 0, 0); };
  } else {
    const { makeGuide } = await import('./previz.js');
    window.render = makeGuide(ctx, vfx, W, H, window.TL);
  }
  window.READY = true;
})();
