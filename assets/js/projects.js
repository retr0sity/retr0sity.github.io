// Filters and sorts the project cards. Without JavaScript all of them are shown, the highlights first.
(() => {
  const filters = document.querySelector('.filters');
  const list = document.querySelector('.cards');
  const cards = [...list.children];
  const buttons = filters.querySelectorAll('button');
  const order = {
    pin: (a, b) => (a.dataset.pin || 99) - (b.dataset.pin || 99) || order.date(a, b),
    date: (a, b) => b.dataset.date.localeCompare(a.dataset.date) || a.dataset.name.localeCompare(b.dataset.name),
    stars: (a, b) => b.dataset.stars - a.dataset.stars || order.date(a, b),
    name: (a, b) => a.dataset.title.localeCompare(b.dataset.title),
  };
  for (const button of buttons)
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', other === button);
      for (const card of cards) card.hidden = !!button.dataset.language && card.dataset.language !== button.dataset.language;
    });
  filters.querySelector('select').addEventListener('change', (event) => list.append(...cards.sort(order[event.target.value])));
  filters.hidden = false;
})();

// Opens a project in a pop-up with an address of its own, so that it can be shared, and that the back button closes it
(() => {
  const find = () => { try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return null; } };
  let added = false; // whether the address of the open pop-up is an extra step in the history

  function show() {
    const wanted = find();
    for (const other of document.querySelectorAll('.details[open]')) if (other !== wanted) other.close();
    if (wanted?.matches('.details') && !wanted.open) {
      wanted.showModal();
      wanted.focus(); // the browser chooses Close, which then gets a ring that nobody asked for
      wanted.querySelector('.page').scrollTop = 0;
    }
  }
  document.querySelector('.cards').addEventListener('click', (event) => {
    const link = event.target.closest('a.open');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return; // in a new tab, as with any link
    event.preventDefault();
    history.pushState(null, '', link.hash);
    added = true;
    show();
  });
  for (const details of document.querySelectorAll('.details')) {
    details.addEventListener('close', () => {
      if (find() !== details) return; // the back button already changed the address
      if (added) history.back();
      else history.replaceState(null, '', location.pathname);
      added = false;
    });
    // Browsers that don't know closedby
    if (!('closedBy' in details)) details.addEventListener('click', (event) => { if (event.target === details) details.close(); });
  }
  window.addEventListener('popstate', () => { added = false; show(); });
  show();
})();
