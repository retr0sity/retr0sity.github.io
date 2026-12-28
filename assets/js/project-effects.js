// Each picture under "Selected work" shows what its project is about. They play when they come into view, and again
// when the mouse or a finger touches them. If someone prefers less motion, all of them stay still.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

  // Calls play once, as soon as most of the element can be seen
  function whenSeen(element, play) {
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      if (!calm.matches) play();
    }, { threshold: 0.6 });
    watch.observe(element);
  }

  // Speak2Sheet: someone speaks, and the grades appear in the sheet
  function speak2sheet(box) {
    const rows = [...box.querySelectorAll('.demo-row')];
    const words = box.querySelector('.words'), count = box.querySelector('.count'), student = box.querySelector('.student');
    const spoken = ['“Eight”', '“Williams, nine and a half”', '“Nielsen, seven”'];
    let playing = false;

    async function play() {
      if (playing || calm.matches) return;
      playing = true;
      const choose = (row) => {
        for (const other of rows) other.classList.toggle('now', other === row);
        student.textContent = row.dataset.name;
      };
      for (const row of rows) row.classList.remove('graded');
      count.textContent = '4 of 18 graded';
      choose(rows[0]);
      box.classList.add('playing');
      for (const [i, row] of rows.entries()) {
        words.textContent = spoken[i];
        box.classList.add('speaking');
        await wait(1000);
        choose(row);
        row.classList.add('graded');
        count.textContent = `${5 + i} of 18 graded`;
        box.classList.remove('speaking');
        await wait(550);
      }
      await wait(700);
      box.classList.add('done');
      await wait(400);
      box.classList.remove('done', 'speaking');
      words.textContent = '';
      playing = false;
    }

    whenSeen(box, play);
    box.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') play(); });
    box.addEventListener('click', play);
  }

  // Manjo: the phones lean towards the mouse, and the one under it comes forward
  function phones(box) {
    const all = [...box.children];
    let timer = 0;
    const lean = (near, x, y) => {
      box.classList.add('lively');
      box.style.setProperty('--x', x.toFixed(3));
      box.style.setProperty('--y', y.toFixed(3));
      all.forEach((phone, i) => phone.classList.toggle('near', i === near));
    };
    const rest = () => {
      box.classList.remove('lively');
      for (const phone of all) phone.classList.remove('near');
    };
    const follow = (event) => {
      const { left, top, width, height } = box.getBoundingClientRect();
      const x = Math.min(0.999, Math.max(0, (event.clientX - left) / width)), y = Math.min(1, Math.max(0, (event.clientY - top) / height));
      lean(Math.floor(x * all.length), x * 2 - 1, y * 2 - 1);
    };
    box.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || calm.matches) return;
      clearTimeout(timer);
      follow(event);
    });
    box.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') { clearTimeout(timer); rest(); } });
    box.addEventListener('click', (event) => {
      if (calm.matches || event.pointerType === 'mouse') return;
      clearTimeout(timer);
      follow(event);
      timer = setTimeout(rest, 2500);
    });
    whenSeen(box, () => {
      const step = (i) => {
        if (i === all.length) return rest();
        lean(i, i - 1, 0);
        timer = setTimeout(step, 480, i + 1);
      };
      if (!box.matches(':hover')) step(0);
    });
  }

  // A Feather's Weight: the opening of the game, in which day breaks and START is written, and then a drawing with
  // depth. The mouse is the wind in the feather.
  function feather(img) {
    const SHIFT = 0.016, OPENING = 4200;
    const vertex = '#version 300 es\nout vec2 at;void main(){at=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(at.x*4.-1.,1.-at.y*4.,0,1);at*=2.;}';
    const fragment = `#version 300 es
      precision highp float;
      in vec2 at; out vec4 color;
      uniform sampler2D picture, night, blank, map;
      uniform vec2 look, gust;
      uniform float time, breeze, day, written;
      void main() {
        vec4 m = texture(map, at);                      // red: how near, green: how easily it bends
        vec2 rim = smoothstep(0., .07, at) * smoothstep(0., .07, 1. - at);
        vec2 from = at + look * (m.r - .3) * rim.x * rim.y;
        float near = exp(-pow((at.x - gust.x) / .13, 2.));
        float sway = sin(time * 2.1 + at.x * 9.) * .6 + sin(time * 3.7 + at.x * 23.) * .4;
        float bend = m.g * (breeze * sway * .007 + gust.y * near * (.028 + .006 * sin(time * 11. + at.x * 60.)));
        from += vec2(-bend, abs(bend) * .35);
        float moment = texture(map, from).b;            // blue: when START is written here
        vec3 light = texture(picture, from).rgb;
        light = mix(light, texture(blank, from).rgb, step(.1, moment) * smoothstep(written - .01, written + .01, moment));
        color = vec4(mix(texture(night, from).rgb, light, day), 1);
      }`;
    let scene = null, loading = null, opened = -1e9, frame = 0, last = 0, wind = 0;
    const look = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, gust = { x: 0.5, y: 0 };
    let over = false;

    async function build() {
      const files = [img.currentSrc, img.dataset.night, img.dataset.blank, img.dataset.map];
      const pictures = await Promise.all(files.map(async (src) => {
        const picture = new Image();
        picture.src = src;
        await picture.decode();
        return picture;
      }));
      const canvas = document.createElement('canvas');
      canvas.className = 'feather-effect';
      canvas.setAttribute('aria-hidden', 'true');
      const gl = canvas.getContext('webgl2', { antialias: false });
      if (!gl) return null;
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
      gl.useProgram(program);
      const place = Object.fromEntries(['picture', 'night', 'blank', 'map', 'look', 'gust', 'time', 'breeze', 'day', 'written']
        .map((name) => [name, gl.getUniformLocation(program, name)]));
      pictures.forEach((picture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform1i(place[['picture', 'night', 'blank', 'map'][i]], i);
      });
      canvas.addEventListener('webglcontextlost', () => { stop(); scene = loading = null; });
      return { canvas, gl, place };
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      scene?.canvas.remove();
    }

    function draw(now) {
      const { canvas, gl, place } = scene, passed = Math.min(50, now - last), t = now - opened;
      last = now;
      const ease = 1 - Math.exp(-passed / 140);
      look.x += (goal.x - look.x) * ease;
      look.y += (goal.y - look.y) * ease;
      gust.y *= Math.exp(-passed / 420);
      const blowing = over || t < OPENING + 1500 ? 1 : 0;
      wind += (blowing - wind) * (1 - Math.exp(-passed / 600));
      const part = (from, to) => { const p = Math.min(1, Math.max(0, (t - from) / (to - from))); return p * p * (3 - 2 * p); };
      if (!blowing && wind < 0.01 && Math.abs(look.x) + Math.abs(look.y) < 0.0002 && Math.abs(gust.y) < 0.01) return stop();

      const density = window.devicePixelRatio || 1;
      const width = Math.round(img.clientWidth * density), height = Math.round(img.clientHeight * density);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; gl.viewport(0, 0, width, height); }
      gl.uniform2f(place.look, look.x, look.y);
      gl.uniform2f(place.gust, gust.x, gust.y);
      gl.uniform1f(place.time, now / 1000 % 1000);
      gl.uniform1f(place.breeze, wind);
      gl.uniform1f(place.day, t < 600 ? 1 - part(0, 500) : part(600, 2200));
      gl.uniform1f(place.written, t < 600 ? 1.1 : 0.12 + 0.98 * Math.min(1, Math.max(0, (t - 2100) / (OPENING - 2100))));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!canvas.isConnected) img.after(canvas);
      frame = requestAnimationFrame(draw);
    }

    async function run(open) {
      if (calm.matches) return;
      loading ??= build().catch(() => null);
      scene = await loading;
      if (!scene || calm.matches) return;
      if (open && performance.now() - opened > OPENING) opened = performance.now();
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
    }

    let before = null;
    img.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const { left, top, width, height } = img.getBoundingClientRect();
      const x = (event.clientX - left) / width, y = (event.clientY - top) / height;
      over = true;
      goal.x = (x * 2 - 1) * SHIFT * 2;
      goal.y = (y * 2 - 1) * SHIFT;
      if (before !== null) gust.y = Math.max(-1, Math.min(1, gust.y + (x - before) * 6));
      before = gust.x = x;
      run(false);
    });
    img.addEventListener('pointerleave', () => { over = false; before = null; goal.x = goal.y = 0; });
    img.addEventListener('click', () => run(true));
    calm.addEventListener('change', () => { if (calm.matches) stop(); });
    whenSeen(img, () => run(true));
  }

  speak2sheet(document.querySelector('.screens'));
  feather(document.querySelector('.opening img'));
  phones(document.querySelector('.phones'));
})();
