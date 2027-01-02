// The portrait on the home page is alive: the eyes follow the mouse, and the game on the screen turns into its code.
// Only what moves is drawn, on a canvas on top of the picture. Without JavaScript, or if someone prefers less motion, it is a still.
(() => {
  const img = document.querySelector('.portrait img');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FIRST = 4, CODE = 5.6; // seconds until the code comes by itself, which it does only once, and how long it stays
  const BORED = 6; // seconds without a movement of the mouse, after which he looks at the visitor again
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const mix = (a, b, t) => a + (b - a) * t;

  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.className = 'portrait-life';
  canvas.setAttribute('aria-hidden', 'true');

  // All places are measured on a drawing of 1000 by 1000. The edges of the screen are not parallel
  const LEFT = 615, WIDTH = 385;
  const top = (x) => mix(305, 229, (x - LEFT) / WIDTH), bottom = (x) => mix(643, 653, (x - LEFT) / WIDTH);
  function screenOnly() {
    c.beginPath();
    c.moveTo(616, 306); c.lineTo(1000, 229); c.lineTo(1000, 653); c.lineTo(616, 642);
    c.clip();
  }

  // The code, written on a flat page that is then bent into the screen
  const W = 420, H = 400, page = document.createElement('canvas'), p = page.getContext('2d');
  if (!c || !p) return; // a browser without canvas keeps the still
  page.width = W * 2; page.height = H * 2;
  const code = ['; who wrote this?', 'game_loop:', '  push  rbp', '  mov   rbp, rsp', '  call  read_input', '  cmp   eax, 0x1B', '  je    quit',
    '  call  move_dragon', '  mov   ecx, [lives]', '  test  ecx, ecx', '  jz    game_over', '  dec   dword [lives]', '  call  draw_frame',
    '  jmp   game_loop', '', 'game_over:', '  lea   rcx, [msg]', '  call  puts', '  xor   eax, eax', '  ret'];
  const PATCHED = 11;
  // The bent page is kept, and only made again when its text changes
  const bent = document.createElement('canvas'), q = bent.getContext('2d');
  const LENGTH = code.join('\n').length;
  const typed = (t) => Math.min(LENGTH + 1, Math.floor(t * 20) * 5), patchedAt = (t) => t > 3.8;
  let written = '';
  function bend(t) {
    const text = `${typed(t)} ${patchedAt(t)} ${canvas.width}`;
    if (text === written) return;
    written = text;
    write(typed(t), patchedAt(t));
    const scale = canvas.width / 1000;
    bent.width = Math.ceil(400 * scale); bent.height = Math.ceil(440 * scale);
    q.fillStyle = '#120c22';
    q.fillRect(0, 0, bent.width, bent.height);
    q.setTransform(scale, 0, 0, scale, -600 * scale, -220 * scale);
    q.imageSmoothingQuality = 'high';
    const step = Math.max(1, 1 / scale);
    for (let x = LEFT; x < 1000; x += step) q.drawImage(page, (x - LEFT) / WIDTH * W * 2, 0, step * W * 2 / WIDTH, H * 2, x, top(x), step * 1.6, bottom(x) - top(x));
  }
  function write(left, patched) {
    p.setTransform(2, 0, 0, 2, 0, 0);
    p.fillStyle = '#120c22';
    p.fillRect(0, 0, W, H);
    p.font = '600 17px Consolas, Menlo, "DejaVu Sans Mono", monospace';
    for (const [i, line] of code.entries()) {
      if (left <= 0) break;
      const hot = patched && i === PATCHED, y = 27 + i * 19, text = hot ? '  nop   ; infinite lives' : line.slice(0, left);
      left -= line.length + 1;
      if (hot) { p.fillStyle = '#ff8a6540'; p.fillRect(0, y - 15, W, 20); }
      p.fillStyle = '#7d6da6';
      p.fillText((0x401000 + i * 4).toString(16), 12, y);
      p.fillStyle = hot ? '#ffd2bd' : line[0] === ';' ? '#9a8cc0' : line[0] === ' ' ? '#45e0d2' : '#ffb08a';
      p.fillText(text, 92, y);
      if (left <= 0) p.fillRect(94 + p.measureText(text).width, y - 14, 9, 17);
    }
  }
  function screen(t) {
    if (t < 0 || t > CODE) return;
    c.save();
    screenOnly();
    const shown = t > 0.25 && t < CODE - 0.25;
    if (shown) {
      bend(t - 0.25);
      c.drawImage(bent, 600, 220, bent.width * 1000 / canvas.width, bent.height * 1000 / canvas.height);
    }
    // Strips of the picture slip sideways when it changes, a few times each second and never the whole screen at once
    const change = Math.min(Math.abs(t - 0.25), Math.abs(t - CODE + 0.25)), loose = 1 - change / 0.25;
    if (loose > 0) {
      const natural = img.naturalWidth / 1000;
      for (let n = 0; n < 8; n++) {
        const chance = (k) => { const v = Math.sin((Math.floor(t * 12) * 31 + n * 7 + k) * 12.9898) * 43758.5453; return v - Math.floor(v); };
        const y = 235 + chance(1) * 380, h = 6 + chance(2) * 30;
        c.drawImage(img, LEFT * natural, y * natural, WIDTH * natural, h * natural, LEFT + (chance(3) - 0.5) * 90 * loose, y, WIDTH, h);
      }
    }
    c.restore();
    if (shown) {
      // The light of the screen in the room is colder while it shows the code
      const light = c.createRadialGradient(520, 500, 0, 520, 500, 300);
      light.addColorStop(0, 'rgb(31 184 168 / 0.13)');
      light.addColorStop(1, 'rgb(31 184 168 / 0)');
      c.fillStyle = light;
      c.fillRect(220, 200, 395, 600);
    }
  }

  // white: what is painted over, lid: the whole eye, x and y: where the iris is when he looks straight ahead, left and right: how far it can go
  const eyes = [
    { white: new Path2D('M305 281Q316 272 330 269Q350 268 356 278L358 290Q346 294.5 334 293.5Q317 290 305 281Z'), x: 330, y: 281, r: 14, left: 9, right: 14,
      lid: new Path2D('M301 279.5Q315 267 335 265.5Q357 266 360 289Q356 296 340 296Q317 294 301 279.5Z'), from: 264, height: 33, skin: '#9d6379', lash: [301, 280, 330, 300, 360, 289] },
    { white: new Path2D('M409 300Q413 290 424 288Q436 287.5 441 298L443.5 305Q435 310.5 421 309.5Q414 306 409 300Z'), x: 420, y: 299, r: 12.3, left: 3, right: 12,
      lid: new Path2D('M405.5 300Q410 286 424 284.5Q441 284 445.5 304Q438 313 428 313Q413 311 405.5 300Z'), from: 283, height: 31, skin: '#b87684', lash: [405, 300, 424, 316, 446, 304] },
  ];
  function look(dx, dy, closed) {
    // Looking straight ahead, the eyes of the picture itself are shown
    const own = clamp(Math.hypot(dx, dy) / 0.12, 0, 1);
    for (const eye of eyes) {
      const disc = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      if (own > 0.01) {
        const x = eye.x + dx * (dx < 0 ? eye.left : eye.right), y = eye.y + dy * 4;
        c.save();
        c.globalAlpha = own;
        c.clip(eye.white);
        c.fillStyle = '#f5f3f7';
        c.fillRect(290, 260, 170, 60);
        c.fillStyle = '#b9b2c8';
        c.beginPath(); c.ellipse(eye.x + 2, eye.y - 12, 34, 10, 0.12, 0, 7); c.fill();
        disc(x, y, eye.r, '#16131c');
        disc(x, y - 1, eye.r * 0.78, '#2e2838');
        disc(x, y, eye.r * 0.48, '#050408');
        disc(x + eye.r * 0.4, y + eye.r * 0.1, eye.r * 0.27, '#fff');
        c.restore();
      }
      if (!closed) continue;
      c.save();
      c.clip(eye.lid);
      c.fillStyle = eye.skin;
      c.fillRect(290, eye.from, 170, eye.height * closed);
      c.restore();
      if (closed < 0.5) continue;
      c.strokeStyle = '#0a070c'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(eye.lash[0], eye.lash[1]); c.quadraticCurveTo(...eye.lash.slice(2)); c.stroke();
    }
  }

  let frame = 0, last = 0, time = 0, visible = false, drawn = '';
  let code0 = FIRST;                       // when the code comes
  let blink = 2.5, dx = 0, dy = 0;
  let mouse = null;                        // where the mouse or a finger was last, and until when he looks there

  function place() {
    canvas.style.cssText = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px`;
    const size = Math.round(img.offsetWidth * (window.devicePixelRatio || 1));
    if (canvas.width !== size) { canvas.width = canvas.height = size; drawn = ''; }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const passed = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += passed;

    let t = time - code0;
    if (t > CODE) {
      code0 = Infinity; // until someone presses the button
      t = -1;
    }

    // First the code, then the mouse, and otherwise the visitor
    let x = 0, y = 0;
    if ((t > 0.3 && t < 2) || (t > 3.5 && t < 4.6)) { x = 0.95; y = t > 3 ? 0.6 : 0.35; }
    else if (mouse && time < mouse.until) {
      const box = canvas.getBoundingClientRect();
      const ax = mouse.x - box.left - box.width * 0.375, ay = mouse.y - box.top - box.height * 0.29, far = Math.hypot(ax, ay) || 1;
      const much = Math.min(1, far / (box.width * 0.25));
      x = ax / far * much; y = ay / far * much;
    }
    const speed = 1 - 0.0001 ** passed;
    dx += (x - dx) * speed; dy += (y - dy) * speed;
    if (Math.hypot(x - dx, y - dy) < 0.004) { dx = x; dy = y; }

    if (time > blink + 0.17) blink = time + 2.5 + Math.random() * 4;
    const closed = time > blink ? Math.sin((time - blink) / 0.17 * Math.PI) : 0;

    // Nothing is painted again while nothing changes
    const changing = t > 0 && (t < 0.5 || t > CODE - 0.5) ? t.toFixed(2) : t > 0 ? `${typed(t - 0.25)} ${patchedAt(t - 0.25)}` : '';
    const state = `${changing} ${dx.toFixed(3)} ${dy.toFixed(3)} ${closed}`;
    if (state === drawn) return;
    drawn = state;
    c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 1000, 0, 0);
    c.clearRect(0, 0, 1000, 1000);
    c.imageSmoothingQuality = 'high';
    screen(t);
    look(dx, dy, closed);
  }

  function update() {
    cancelAnimationFrame(frame);
    if (calm.matches) { canvas.remove(); delete img.life; return; }
    if (!canvas.isConnected) { img.after(canvas); place(); }
    img.life = canvas; // the effect that takes the picture apart needs it too
    if (!visible) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY, until: time + BORED }; }, { passive: true });
  window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') mouse = { x: e.clientX, y: e.clientY, until: time + 2 }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  img.parentElement.querySelector('button').addEventListener('click', () => { if (time < code0) code0 = time + 1.2; });
  calm.addEventListener('change', update);
  img.decode().then(() => {
    new ResizeObserver(() => { if (canvas.isConnected) place(); }).observe(img);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(img);
  }, () => { /* the picture did not load */ });
})();
