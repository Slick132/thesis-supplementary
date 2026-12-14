/* Preserve the public operator anchors so a link opens the relevant example. */
(() => {
  const index = document.querySelector('.operator-index');
  const articles = [...document.querySelectorAll('.examples article')];
  const links = [...index.querySelectorAll('.topics a')];
  function select(initial) {
    const match = articles.find(a => '#' + a.id === location.hash);
    if (!match && !initial && location.hash) return;
    const active = match || articles[0];
    articles.forEach(a => { a.hidden = a !== active; });
    links.forEach(a => {
      if (a.hash === '#' + active.id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    index.querySelectorAll('.group').forEach(g => g.classList.toggle('active', !!g.querySelector('[aria-current]')));
    index.classList.add('enhanced');
    if (match) {
      const rect = index.getBoundingClientRect();
      const wide = window.innerWidth > 760;
      const atTop = !initial && wide && rect.top >= 0 && rect.bottom < window.innerHeight / 2;
      if (!atTop) index.scrollIntoView({block:'start',behavior:'instant'});
      if (!initial) {
        const title = active.querySelector('h2');
        title.tabIndex = -1;
        title.focus({preventScroll:true});
      }
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    // Fit large diagrams to compact screens, with an optional full-size view.
    document.querySelectorAll('.demo').forEach(demo => {
      const canvas = demo.querySelector('canvas');
      const frame = demo.querySelector('.operator-scroll');
      const zoom = demo.querySelector('.zoom');
      let expanded = false;
      function fit() {
        const w = frame.clientWidth;
        if (!w) return;
        zoom.hidden = w >= 840;
        zoom.textContent = expanded ? 'Fit' : 'Enlarge';
        canvas.style.zoom = !expanded && w < 840 ? (w / 840).toFixed(5) : '';
        if (!expanded) frame.scrollLeft = 0;
      }
      zoom.addEventListener('click', () => { expanded = !expanded; fit(); });
      new ResizeObserver(fit).observe(frame);
      fit();
    });
    select(true);
    window.addEventListener('hashchange', () => select(false));
    document.querySelector('main').addEventListener('click', event => {
      const a = event.target.closest('a[href^="#"]');
      if (a && a.hash === location.hash && a.hash !== '#operators' && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        select(false);
      }
    });
  });
})();
