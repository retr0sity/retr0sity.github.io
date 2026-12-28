// Where the mouse moves over a photo, the photo falls apart into small pieces, which come back together
// once the mouse is still. Without a mouse, or if someone prefers less motion, photos stay as they are.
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

    // The photo as it is on the page now: cropped and with its round corners
    function build() {
      const width = img.clientWidth, height = img.clientHeight;
      if (!img.complete || !img.naturalWidth || !width || !height) return null;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = document.createElement('canvas'), photo = document.createElement('canvas');
      for (const c of [canvas, photo]) { c.width = Math.round(width * density); c.height = Math.round(height * density); }

      const style = getComputedStyle(img);
      const radius = style.borderTopLeftRadius.endsWith('%')
        ? parseFloat(style.borderTopLeftRadius) / 100 * Math.min(width, height)
        : parseFloat(style.borderTopLeftRadius) || 0;
      const paint = photo.getContext('2d');
      paint.scale(density, density);
      paint.beginPath();
      paint.roundRect(0, 0, width, height, radius);
      paint.clip();
      const cover = style.objectFit === 'cover';
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const w = cover ? img.naturalWidth * scale : width, h = cover ? img.naturalHeight * scale : height;
      paint.imageSmoothingQuality = 'high';
      paint.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);

      const columns = Math.ceil(width / PIECE), count = columns * Math.ceil(height / PIECE);
      const [x, y, vx, vy, loose] = Array.from({ length: 5 }, () => new Float32Array(count));

      // The canvas lies on top of the photo, but lets the mouse through to it
      if (getComputedStyle(img.parentElement).position === 'static') img.parentElement.style.position = 'relative';
      canvas.className = 'photo-effect';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = `position:absolute;left:${img.offsetLeft + img.clientLeft}px;top:${img.offsetTop + img.clientTop}px;` +
        `width:${width}px;height:${height}px;max-width:none;margin:0;pointer-events:none`;
      return { width, height, density, canvas, photo, context: canvas.getContext('2d'), columns, count, x, y, vx, vy, loose, frame: 0, time: 0 };
    }

    // Loosens the pieces around the line from the last place of the mouse to the new one
    function loosen(s, from, to) {
      const dx = to.x - from.x, dy = to.y - from.y, length = dx * dx + dy * dy;
      const force = Math.min(1, Math.sqrt(length) / 12);
      for (let i = 0; i < s.count; i++) {
        const px = (i % s.columns + 0.5) * PIECE, py = (Math.floor(i / s.columns) + 0.5) * PIECE;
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
      c.setTransform(s.density, 0, 0, s.density, 0, 0);
      c.clearRect(0, 0, s.width, s.height);
      c.drawImage(s.photo, 0, 0, s.width, s.height);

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
        c.clearRect((i % s.columns) * PIECE, Math.floor(i / s.columns) * PIECE, PIECE, PIECE);
      }
      for (const i of moving) {
        const left = (i % s.columns) * PIECE, top = Math.floor(i / s.columns) * PIECE;
        const size = PIECE * (1 - 0.65 * s.loose[i]), gap = (PIECE - size) / 2;
        c.drawImage(s.photo, left * s.density, top * s.density, PIECE * s.density, PIECE * s.density,
          left + s.x[i] + gap, top + s.y[i] + gap, size, size);
      }
      if (moving.length) s.frame = requestAnimationFrame(draw);
      else stop();
    }

    // Shows the real photo again
    function stop() {
      if (!scene) return;
      cancelAnimationFrame(scene.frame);
      scene.canvas.remove();
      img.style.opacity = '';
      scene = null;
    }

    let last = null;
    img.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || calm.matches) return;
      const box = img.getBoundingClientRect();
      const place = { x: event.clientX - box.left - img.clientLeft, y: event.clientY - box.top - img.clientTop };
      const from = last;
      last = place;
      if (!from) return;
      if (!scene) {
        scene = build();
        if (!scene) return;
        img.after(scene.canvas);
        img.style.opacity = '0';
        scene.time = performance.now();
        scene.frame = requestAnimationFrame(draw);
      }
      loosen(scene, from, place);
    });
    img.addEventListener('pointerleave', () => { last = null; });
    window.addEventListener('resize', stop);
  }

  document.querySelectorAll('.post-content img, .profile img').forEach(attach);
})();
