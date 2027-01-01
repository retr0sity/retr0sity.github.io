// Counts visits and button presses on my websites, without cookies. All of them load this one file.
// What is sent, and how to switch it off: https://retr0sity.github.io/privacy/
//
// A page says what to count: <button data-stat="Play the example">. On a group, it counts every button inside,
// and {name} is replaced by the data-name of the button that was pressed. Typed text is never sent.
(() => {
  const website = 'fc07d34c-a685-4fbb-a63a-4a2ec1cb73e3', server = 'https://gateway.umami.is/api/send';

  let off = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || navigator.webdriver || location.hostname !== 'retr0sity.github.io';
  try { off ||= localStorage.getItem('umami.disabled'); } catch { /* storage is blocked, so there is no choice to respect */ }
  if (off) return;

  // Only the address of the other page, without what comes after "?" or "#"
  const plain = (address) => { try { const u = new URL(address); return u.origin === location.origin ? u.pathname : u.origin + u.pathname; } catch { return ''; } };
  let visit, shown = performance.now(), seen = 0;

  async function send(name, data) {
    const payload = { website, hostname: location.hostname, url: location.pathname, referrer: plain(document.referrer), language: navigator.language, screen: `${screen.width}x${screen.height}` };
    if (name) Object.assign(payload, { name, data });
    try {
      const answer = await fetch(server, {
        method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json', ...(visit && { 'x-umami-cache': visit }) },
        body: JSON.stringify({ type: 'event', payload }),
      });
      visit = (await answer.json()).cache;
    } catch { /* blocked or offline: the page works the same */ }
  }

  const named = (control) => control.closest('[data-stat]')?.dataset.stat.replace(/\{(\w+)\}/g, (_, key) => control.dataset[key] ?? '');

  // Before the page reacts, because that can replace the button
  addEventListener('click', (event) => {
    const control = event.target.closest?.('button, summary, a[href]');
    if (!control) return;
    const name = named(control);
    if (name) return send(name);
    if (control.protocol === 'mailto:') return send('Write an email');
    if (!/^https?:$/.test(control.protocol)) return;
    if (control.origin !== location.origin) send('Open a link', { to: plain(control.href) });
    else if (control.pathname === location.pathname && control.hash) send('Jump to a section', { to: control.hash });
  }, true);
  addEventListener('change', (event) => { if (event.target.matches?.('select, input[type=range], input[type=checkbox]')) { const name = named(event.target); if (name) send(name); } }, true);

  // How long the page was really in view
  document.addEventListener('visibilitychange', () => { if (document.hidden) seen += performance.now() - shown; else shown = performance.now(); });
  addEventListener('pagehide', () => { send('Leave the page', { seconds: Math.round((seen + (document.hidden ? 0 : performance.now() - shown)) / 1000) }); });
  addEventListener('pageshow', (event) => { if (event.persisted) { seen = 0; shown = performance.now(); send(); } });

  send();
})();
