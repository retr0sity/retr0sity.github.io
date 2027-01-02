// Where the mouse moves over the portrait or the photo of a page, it falls apart into small pieces, which come back together
// once the mouse is still. Without a mouse, or if someone prefers less motion, it stays as it is.
(() => {
  const PIECE = 5;       // width of a piece, in pixels
  const RADIUS = 110;    // how far from the mouse the photo falls apart
  const PUSH = 5;        // how hard the pieces are thrown
  const SPRING = 0.05;   // how hard they are pulled back
  const FRICTION = 0.84; // how much speed is left after each step
  const FADE = 0.94;     // how slowly a piece grows back to its full size
  const STEP = 1000 / 60;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function attach(img) {
    let scene = null;

    // Everything is measured in the pixels of the screen, so that loose pieces are as sharp as the photo.
    // The photo itself is never replaced: a hole is painted where a piece is missing.
    function build() {
      const box = img.getBoundingClientRect(), density = window.devicePixelRatio || 1;
      const width = Math.round(box.right * density) - Math.round(box.left * density);
      const height = Math.round(box.bottom * density) - Math.round(box.top * density);
      if (!img.complete || !img.naturalWidth || width < 1 || height < 1) return null;
      const canvas = document.createElement('canvas'), photo = document.createElement('canvas');
      for (const c of [canvas, photo]) { c.width = width; c.height = height; }

      const style = getComputedStyle(img);
      const radius = style.borderTopLeftRadius.endsWith('%')
        ? parseFloat(style.borderTopLeftRadius) / 100 * Math.min(width, height)
        : (parseFloat(style.borderTopLeftRadius) || 0) * density;
      const paint = photo.getContext('2d');
      paint.beginPath();
      paint.roundRect(0, 0, width, height, radius);
      paint.clip();
      const cover = style.objectFit === 'cover';
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const w = cover ? img.naturalWidth * scale : width, h = cover ? img.naturalHeight * scale : height;
      paint.imageSmoothingQuality = 'high';
      paint.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);

      // What shows through the holes: the background of the page
      let behind = img.parentElement, color = 'rgba(0, 0, 0, 0)';
      while (behind && /^(transparent|rgba\(.*, 0\))$/.test(color)) {
        color = getComputedStyle(behind).backgroundColor;
        behind = behind.parentElement;
      }

      const piece = Math.max(1, Math.round(PIECE * density));
      const columns = Math.ceil(width / piece), count = columns * Math.ceil(height / piece);
      const [x, y, vx, vy, loose] = Array.from({ length: 5 }, () => new Float32Array(count));

      // The canvas lies on top of the photo, but lets the mouse through to it
      const parent = img.parentElement;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const around = parent.getBoundingClientRect();
      canvas.className = 'photo-effect';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = `position:absolute;left:${box.left - around.left - parent.clientLeft}px;top:${box.top - around.top - parent.clientTop}px;` +
        `width:${box.width}px;height:${box.height}px;max-width:none;margin:0;border-radius:0;pointer-events:none`;
      // What moves on the portrait is part of the photo, so that the loose pieces move too
      const whole = img.life ? document.createElement('canvas') : null;
      if (whole) { whole.width = width; whole.height = height; whole.getContext('2d').drawImage(photo, 0, 0); photo.width = width; }
      const refresh = () => {
        if (!whole) return;
        paint.globalCompositeOperation = 'copy';
        paint.drawImage(whole, 0, 0);
        paint.globalCompositeOperation = 'source-atop';
        if (img.life) paint.drawImage(img.life, 0, 0, width, height);
      };
      return { width, height, density, piece, color, canvas, photo, refresh, context: canvas.getContext('2d'), columns, count, x, y, vx, vy, loose, frame: 0, time: 0 };
    }

    // Loosens the pieces around the line from the last place of the mouse to the new one
    function loosen(s, from, to) {
      const dx = to.x - from.x, dy = to.y - from.y, length = dx * dx + dy * dy;
      const force = Math.min(1, Math.sqrt(length) / 12);
      for (let i = 0; i < s.count; i++) {
        const px = (i % s.columns + 0.5) * s.piece / s.density, py = (Math.floor(i / s.columns) + 0.5) * s.piece / s.density;
        const along = length ? Math.max(0, Math.min(1, ((px - from.x) * dx + (py - from.y) * dy) / length)) : 1;
        const ax = px - from.x - along * dx, ay = py - from.y - along * dy;
        const distance = Math.hypot(ax, ay);
        if (distance >= RADIUS) continue;
        const near = (1 - distance / RADIUS) * force;
        const angle = Math.atan2(ay, ax) + (Math.random() - 0.5) * 2.5;
        const push = near * PUSH * Math.random();
        s.vx[i] += Math.cos(angle) * push;
        s.vy[i] += Math.sin(angle) * push;
        s.loose[i] = Math.min(1, Math.max(s.loose[i], near * 1.3));
      }
    }

    function draw(now) {
      const s = scene, c = s.context;
      const steps = Math.min(4, Math.max(1, Math.round((now - s.time) / STEP)));
      s.time = now;
      s.refresh();
      c.clearRect(0, 0, s.width, s.height);
      c.fillStyle = s.color;

      const moving = [];
      for (let i = 0; i < s.count; i++) {
        if (!s.loose[i]) continue;
        for (let n = 0; n < steps; n++) {
          s.vx[i] = (s.vx[i] - s.x[i] * SPRING) * FRICTION;
          s.vy[i] = (s.vy[i] - s.y[i] * SPRING) * FRICTION;
          s.x[i] += s.vx[i];
          s.y[i] += s.vy[i];
          s.loose[i] *= FADE;
        }
        if (s.loose[i] < 0.02 && Math.abs(s.x[i]) + Math.abs(s.y[i]) < 0.3) {
          s.x[i] = s.y[i] = s.vx[i] = s.vy[i] = s.loose[i] = 0;
          continue;
        }
        moving.push(i);
        c.fillRect((i % s.columns) * s.piece, Math.floor(i / s.columns) * s.piece, s.piece, s.piece);
      }
      for (const i of moving) {
        const left = (i % s.columns) * s.piece, top = Math.floor(i / s.columns) * s.piece;
        const size = s.piece * (1 - 0.65 * s.loose[i]), gap = (s.piece - size) / 2;
        c.drawImage(s.photo, left, top, s.piece, s.piece,
          left + s.x[i] * s.density + gap, top + s.y[i] * s.density + gap, size, size);
      }
      if (moving.length) s.frame = requestAnimationFrame(draw);
      else stop();
    }

    function stop() {
      if (!scene) return;
      cancelAnimationFrame(scene.frame);
      scene.canvas.remove();
      scene = null;
    }

    function start() {
      if (scene) return true;
      scene = build();
      if (!scene) return false;
      img.after(scene.canvas);
      scene.time = performance.now();
      scene.frame = requestAnimationFrame(draw);
      return true;
    }

    // Throws all pieces: away from the middle, or to places from where they come together
    function scatter(assemble) {
      if (calm.matches || !start()) return;
      const s = scene, reach = Math.min(s.width, s.height) / s.density;
      for (let i = 0; i < s.count; i++) {
        const dx = (i % s.columns + 0.5) * s.piece - s.width / 2, dy = (Math.floor(i / s.columns) + 0.5) * s.piece - s.height / 2;
        const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 2, far = Math.random() * reach;
        if (assemble) { s.x[i] = Math.cos(angle) * far * 0.6; s.y[i] = Math.sin(angle) * far * 0.6; }
        else { s.vx[i] += Math.cos(angle) * far * 0.12; s.vy[i] += Math.sin(angle) * far * 0.12; }
        s.loose[i] = 1;
      }
    }

    let last = null;
    img.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || calm.matches) return;
      const box = img.getBoundingClientRect();
      const place = { x: event.clientX - box.left - img.clientLeft, y: event.clientY - box.top - img.clientTop };
      const from = last;
      last = place;
      if (!from) return;
      if (start()) loosen(scene, from, place);
    });
    img.addEventListener('pointerleave', () => { last = null; });
    window.addEventListener('resize', stop);

    // The portrait on the home page comes together on the first visit, and has a button to take it apart
    if (!('assemble' in img.dataset)) return;
    const button = img.parentElement.querySelector('button');
    if (button) {
      button.hidden = calm.matches;
      calm.addEventListener('change', () => { button.hidden = calm.matches; });
      button.addEventListener('click', () => scatter(false));
    }
    let seen = true;
    try { seen = sessionStorage.assembled; sessionStorage.assembled = 'yes'; } catch { /* storage is blocked */ }
    if (!seen) img.decode().then(() => scatter(true), () => {});
  }

  document.querySelectorAll('.portrait img, .post-content img, .focus-intro img').forEach(attach);
})();
