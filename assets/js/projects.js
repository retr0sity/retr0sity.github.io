// Filters and sorts the project cards. Without JavaScript all of them are shown, newest first.
(() => {
  const filters = document.querySelector('.filters');
  const list = document.querySelector('.cards');
  const cards = [...list.children];
  const buttons = filters.querySelectorAll('button');
  const order = {
    date: (a, b) => b.dataset.date.localeCompare(a.dataset.date),
    stars: (a, b) => b.dataset.stars - a.dataset.stars || order.date(a, b),
    name: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
  };
  for (const button of buttons)
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', other === button);
      for (const card of cards) card.hidden = !!button.dataset.language && card.dataset.language !== button.dataset.language;
    });
  filters.querySelector('select').addEventListener('change', (event) => list.append(...cards.sort(order[event.target.value])));
  filters.hidden = false;
})();
