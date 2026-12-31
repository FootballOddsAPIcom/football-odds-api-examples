// Small helpers: numbers, times and logos as HTML, and show(), which puts HTML on the page.
// It changes only what differs, so that the numbers that moved can be animated.

const SITE = 'https://footballoddsapi.com', LOGOS = `${SITE}/logos`;

const $ = id => document.getElementById(id);
const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();   // Türkiye -> turkiye

const num = (v, digits = 2) => v == null ? '–' : v.toFixed(digits);
const plus = (v, digits) => (v > 0 ? '+' : v < 0 ? '−' : '') + (digits == null ? Math.abs(v) : Math.abs(v).toFixed(digits));
const move = v => v > 0 ? 'up' : v < 0 ? 'down' : '';

// The API's odds are decimal. As the visitor has chosen, 2.50 is also 3/2 or +150, and 1.50 is 1/2 or −200.
function oddsText(v) {
  const format = $('format').value, win = v - 1;
  if (v == null || format === 'decimal') return num(v);
  if (format === 'american') return v >= 2 ? `+${Math.round(win * 100)}` : `−${Math.round(100 / win)}`;
  if (win < 0.0051) return `1/${Math.round(1 / win)}`;   // 1.003 is 1/333: the nearest of the familiar would be 0/1
  const under = DENOMINATORS.find(n => Math.abs(Math.round(win * n) / n - win) < 0.0051);
  return `${Math.round(win * under)}/${under}`;
}
// The familiar ones first: the odds take the first that is within half a cent, so 1.91 is 10/11
const DENOMINATORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 20, 25, 50, 100];

// A number that show() animates when its value changes. On another line the price is another one, not a changed one.
const moving = (v, text = v ?? '', type = '', line = '') => `<b class="${type}" data-value="${v}" data-line="${line}">${text}</b>`;
const price = (v, best, line) => moving(v, oddsText(v), best ? 'price best' : 'price', line);

// Making a format is slow and using it fast, so each is made once
const format = (options, locale = 'en-GB') => new Intl.DateTimeFormat(locale, options).format;
const clock = format({ hour: '2-digit', minute: '2-digit' });
const shortDate = format({ day: 'numeric', month: 'short' });
const dateTime = format({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const localDay = format({}, 'sv');   // YYYY-MM-DD
const when = t => localDay(t) === localDay(Date.now()) ? clock(t) : dateTime(t);

const system = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (document.documentElement.style.colorScheme || (system.matches ? 'dark' : 'light')) === 'dark';
const logo = (kind, id) => `<img src="${LOGOS}/${kind}/${id}" alt="" loading="lazy">`;
const leagueName = (match, country) => logo('leagues', match.league_id + (isDark() ? '-dark' : ''))
  + (country && match.country !== 'World' ? `<small>${esc(match.country)}</small> ` : '') + esc(match.league);
const byLeague = (a, b) => `${a.country} ${a.league}`.localeCompare(`${b.country} ${b.league}`);   // a country's leagues together

// Many bookmakers have the same odds, and the API gives them once, as one feed. The page speaks of bookmakers:
// the chosen ones that have the feed's odds, and with none chosen the biggest one and a button that lists the others.
let picked = [];   // the names chosen in the filter
const namesOf = feed => feeds.find(f => f.id === feed)?.bookmakers ?? [feed];
const pickedAt = feed => namesOf(feed).filter(name => picked.includes(name));
const shownNames = feed => pickedAt(feed).length ? pickedAt(feed) : namesOf(feed).slice(0, 1);
const bySize = rows => rows.sort(([, a], [, b]) => bookmakers.indexOf(a) - bookmakers.indexOf(b));   // [feed, name]s, the biggest bookmaker first
const feedText = feed => esc(shownNames(feed).join(', '));
const feedName = feed => feedText(feed) + (pickedAt(feed).length || !namesOf(feed)[1] ? ''
  : ` <button class="others" popovertarget="others" data-names="${esc(namesOf(feed).slice(1).join(', '))}">+${namesOf(feed).length - 1}</button>`);
const bookmakerLogo = name => `<img src="${SITE}/bookmakers/${esc(name.toLowerCase().replaceAll(' ', ''))}.png" alt="" loading="lazy">`;

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const animate = (el, from, duration) => calm || el.animate([from, {}], { duration, easing: 'ease-out' });

function show(target, html) {
  const el = $(target);
  if (el.html === html) return;
  el.html = html;
  const next = document.createElement('template');
  next.innerHTML = html;
  morph(el, next.content);
  // A fading colour is slow to draw, so only the numbers on the screen get one
  const seen = moved.filter(number => {
    const { top, bottom } = number.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  });
  moved = [];
  seen.forEach(number => animate(number, { backgroundColor: `color-mix(in srgb, var(--${number.dataset.move}) 40%, transparent)` }, 1500));
}

// Makes the children of `old` those of `next`. An element with a data-id is the same one wherever it moves.
function morph(old, next) {
  const known = new Map([...old.children].filter(el => el.dataset.id).map(el => [el.dataset.id, el]));
  const staying = new Set([...next.children].map(el => el.dataset.id));
  known.forEach((el, id) => staying.has(id) || el.remove());

  const added = [];
  let at = old.firstChild;
  for (const node of [...next.childNodes]) {
    const id = node.dataset?.id;
    const same = id ? known.get(id) : at?.nodeName === node.nodeName && !at.dataset?.id && at;
    if (!same) {
      old.insertBefore(node, at);
      if (id) added.push(node);
      continue;
    }
    if (same === at) at = at.nextSibling; else old.insertBefore(same, at);
    if (same.isEqualNode(node)) continue;   // most of a list, and the browser compares it fast
    if (node.nodeType === Node.TEXT_NODE) {
      if (same.data !== node.data) same.data = node.data;
    } else {
      const change = node.dataset.line === same.dataset.line && move(node.dataset.value - same.dataset.value);
      for (const { name, value } of node.attributes) if (same.getAttribute(name) !== value) same.setAttribute(name, value);
      if (!('own' in node.dataset)) morph(same, node);   // data-own: what is in it is put there by other code
      if (change) flash(same, change);
    }
  }
  while (at) {
    const gone = at;
    at = at.nextSibling;
    gone.remove();
  }
  // A few new rows among the old ones slide in, a whole new list does not
  if (known.size && added.length < 20) added.forEach(el => animate(el, { opacity: 0, transform: 'translateX(-16px)' }, 500));
}

// Green or red for a moment, which show() does, and for 20 seconds style.css draws an arrow beside a price
let moved = [];
function flash(el, change) {
  el.dataset.move = change;
  clearTimeout(el.arrow);
  el.arrow = setTimeout(() => { delete el.dataset.move; }, 20_000);
  moved.push(el);
}

// The options of a <select>. It keeps the choice when that is still in the list.
function options(select, list, first) {
  const before = $(select).value;
  show(select, list.map(([value, name]) => `<option value="${value}">${name}</option>`).join(''));
  $(select).value = list.some(([value]) => String(value) === before) ? before : first ?? list[0]?.[0] ?? '';
}
