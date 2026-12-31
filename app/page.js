// The page: what is open, the filters, and what each click does. It starts at the end of this file.

let view, day, id;                 // from the address: #matches/2026-12-27/943266043736, or `upcoming` for the day
let date = localDay(Date.now());   // the last day that was open, to come back to from all upcoming matches

// The filters as they are at first, and as they were left in each view: those are kept in the browser.
// The bookmakers are one choice for every view, in `platform` (at footballoddsapi.com the site's lists keep theirs there too).
const API_FILTERS = { bookmakers: [], markets: [], min_value: '', min_payout: '', max_odds: '' };
const FILTERS = { ...API_FILTERS, state: [], market: ['1x2'], settled: '', stake: 100, sort: 'best', once: false };
const kept = JSON.parse(localStorage['platform-filters'] ?? '{}');
const shared = () => JSON.parse(localStorage.platform ?? '{}');
const ownBookmakers = () => locked() ? [] : shared().bookmakers ?? [];
const leagues = new Set(kept.matches?.leagues);   // the chosen ones, none meaning all
// The API filters the bets of a paid key: the demo key gets them all. The matches are filtered here, with either key.
const locked = () => !paid && view !== 'matches';

const STATES = [['live', 'Live'], ['prematch', 'Upcoming'], ['finished', 'Finished']];
const LATE = '<b>On the demo key every price is 15 minutes late.</b>';
const plans = text => `<a href="${$('get').href}" target="_blank">${text}</a>`;
const PAGES = {   // the title, the line under it, and what the demo key leaves out
  matches: { title: 'Matches', about: 'The best odds of every match.', demo: LATE },
  value: { title: 'Value bets', about: "Odds higher than the sharp bookmakers' fair odds and our model's estimate.",
    demo: `${LATE} Value bets up to 2%, no filters.` },
  arb: { title: 'Arbitrages', about: 'Odds that return more than the stake, whatever the result.',
    demo: `${LATE} Payouts up to 102%, no filters.` },
  early: { title: 'Early value', about: 'Odds higher than our estimate, well before kickoff.',
    demo: '<b>The upcoming bets and their odds are for paid plans.</b> The settled ones are all here.' },
};

// A filter with checkboxes. Nothing chosen means everything.
function choices(id, list) {
  const on = list.filter(([value]) => chosen(id).includes(value));
  const summary = locked() ? 'Paid plan' : on.length > 1 ? `${on.length} of ${list.length}` : on[0]?.[1] ?? 'All';
  const label = ([value, name]) => `<label data-id="${esc(value)}"><input type="checkbox" name="${id}" value="${esc(value)}">
    ${id === 'bookmakers' ? bookmakerLogo(value) : ''}${name}</label>`;
  const search = id === 'bookmakers' ? '<input type="search" placeholder="Bookmaker" aria-label="Search bookmakers">' : '';
  show(id, `<summary>${summary}</summary><div><p>${search}<button>All</button></p>${list.map(label).join('')}
    ${search && '<small>No bookmaker by that name.</small>'}</div>`);
}
// The search in the bookmakers' menu. The others are only hidden: a chosen one stays chosen.
function searchBookmakers() {
  const bare = text => plain(text).replace(/[^a-z0-9]/g, '');   // "bcgame" finds BC.GAME
  const wanted = bare($('bookmakers').querySelector('[type=search]').value);
  $('bookmakers').querySelectorAll('label').forEach(el => { el.hidden = !bare(el.dataset.id).includes(wanted); });
}
const chosen = id => [...$(id).querySelectorAll('input:checked')].map(box => box.value);

function keepBookmakers(names) {
  // A chosen one that this view does not list stays for the others, unless none is chosen here
  const listed = [...$('bookmakers').querySelectorAll('[type=checkbox]')].map(box => box.value);
  const others = names.length ? ownBookmakers().filter(name => !listed.includes(name)) : [];
  localStorage.platform = JSON.stringify({ ...shared(), bookmakers: [...others, ...names] });
}
function keep(name, value) {
  if (name === 'bookmakers') return keepBookmakers(value);
  kept[view] = { ...kept[view], [name]: value };
  localStorage['platform-filters'] = JSON.stringify(kept);
}
function setFilter(name, value) {
  const el = $(name);
  if (el.type === 'checkbox') el.checked = value;
  else if ('value' in el) el.value = value;
  else el.querySelectorAll('input').forEach(box => { box.checked = value.includes(box.value); });
}

// The menus of the view. Until /feeds has answered, the bookmakers are only the ones that were chosen.
function menus() {
  choices('state', STATES);
  const listed = feeds.filter(f => f.endpoints.includes(view === 'matches' ? 'odds' : view)).flatMap(f => f.bookmakers);
  const names = feeds.length ? bookmakers.filter(name => listed.includes(name)) : ownBookmakers();
  choices('bookmakers', names.map(name => [name, esc(name)]));
  searchBookmakers();
  picked = chosen('bookmakers');
}

function render() {
  Object.keys(API_FILTERS).forEach(name => { $(name).parentNode.inert = locked(); });
  $('order').hidden = view === 'matches' || isSettled();
  const used = [...$('filters').querySelectorAll('input:not(details [type=search])')].filter(box => !box.closest('[data-in][hidden], #day')
    && (/radio|checkbox/.test(box.type) ? box.checked !== box.defaultChecked : box.value !== box.defaultValue));
  $('filter').textContent = `Filters ${new Set(used.map(box => box.name || box.closest('[id]').id)).size || ''}`;
  $('hidden').hidden = !hiddenHere().size;
  $('hidden').textContent = `Show ${hiddenHere().size} hidden`;
  showSound();
  menus();
  if (view !== 'matches') return renderBets();
  renderList();
  renderMatch();
}

// Opens what the address says
function route() {
  const [newView, newDay, newId] = location.hash.slice(1).split('/');
  const changed = view !== (view = newView in PAGES ? newView : 'matches');
  document.querySelectorAll('nav a').forEach(a => { a.ariaCurrent = a.classList.toggle('on', a.hash === `#${view}`) ? 'page' : null; });
  document.querySelectorAll('[data-in]').forEach(el => { el.hidden = !el.dataset.in.split(' ').includes(view); });
  if (view === 'matches') {
    day = /^(\d{4}-\d\d-\d\d|upcoming)$/.test(newDay) ? newDay : localDay(Date.now());
    if (id !== (+newId || null)) {   // another match has another main line, and no bookmaker of it is open
      $('mLine').value = '';
      opened = null;
    }
    id = +newId || null;
    const all = day === 'upcoming';
    if (!all) date = day;
    $('date').value = all ? '' : day;
    $('upcoming').classList.toggle('on', all);
    $('upcoming').href = `#matches/${all ? date : 'upcoming'}`;   // pressed again it brings the day back
    $('back').href = `#matches/${day}`;
    $('state').parentNode.hidden = all;
  }
  document.querySelector('main').classList.toggle('open', view === 'matches' && !!id);

  if (changed) {
    const { title, about, demo } = PAGES[view];
    $('title').textContent = title;
    show('about', about);
    $('demo').innerHTML = `${demo} ${plans('See the paid plans')}`;
    $('sort').options[0].text = view === 'arb' ? 'Payout' : 'Value';
    menus();
    const left = { ...FILTERS, ...kept[view], ...(locked() && API_FILTERS), bookmakers: ownBookmakers() };
    Object.keys(FILTERS).forEach(name => setFilter(name, left[name]));
    show('betTable', '<tr><td class="empty">Loading…</td></tr>');
    $('profit').hidden = $('more').hidden = true;
  }
  refresh();
}
function refresh() {
  render();
  update().catch(failed);
}

// ---------- The filters ----------

$('filters').oninput = ({ target }) => {
  if (target.matches('details [type=search]')) return searchBookmakers();
  const el = target.closest('details, .tabs') ?? target;
  if (el.id in FILTERS) keep(el.id, el.type === 'checkbox' ? el.checked : el.value ?? chosen(el.id));
  if (el.id !== 'date') refresh();
};
$('filters').onclick = event => {
  if (!event.target.matches('details button')) return;   // "All"
  setFilter(event.target.closest('details').id, []);
  $('filters').oninput(event);
};
$('filter').onclick = () => { $('filter').ariaExpanded = $('filters').classList.toggle('open'); };   // on a phone
document.onclick = event => document.querySelectorAll('details[open]').forEach(el => { el.open = el.contains(event.target); });

$('date').onchange = () => { if ($('date').checkValidity()) location.hash = `matches/${$('date').value || 'upcoming'}`; };
function step(way) {
  if ($('date').value) $('date')[way](); else $('date').value = date;
  $('date').onchange();
}
$('prev').onclick = () => step('stepDown');
$('next').onclick = () => step('stepUp');

$('leagues').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const league = +button.dataset.id, add = league && !leagues.has(league);
  if (league) leagues.delete(league); else leagues.clear();
  if (add) leagues.add(league);
  keep('leagues', [...leagues]);
  renderList();
};

// Back from another page: the browser may show this one as it was left
addEventListener('pageshow', ({ persisted }) => {
  if (!persisted) return;
  setFilter('bookmakers', ownBookmakers());
  refresh();
});

// ---------- Matches whose bets are hidden: until when each one's are, by its id ----------

const HIDE_FOR = { 'Hide for 15 min': 15 * MINUTE, 'Hide for 1 h': HOUR, 'Hide for 24 h': DAY, Remove: 365 * DAY };
const hides = JSON.parse(localStorage['platform-hidden'] ?? '{}');
const isHidden = match => hides[match.fixture_id] > Date.now();
const hiddenHere = () => new Set(isSettled() ? [] : bets[betsKey()]?.filter(isHidden).map(match => match.fixture_id));

const hideMenu = match => `<select class="hide" data-match="${match.fixture_id}" title="Hide this match's bets" aria-label="Hide this match's bets">
  <option hidden>×</option>${Object.keys(HIDE_FOR).map(name => `<option>${name}</option>`).join('')}</select>`;

document.querySelector('main').addEventListener('change', ({ target }) => {
  if (!target.matches('.hide')) return;
  hides[target.dataset.match] = Date.now() + HIDE_FOR[target.value];
  saveHides();
});
$('hidden').onclick = () => {
  hiddenHere().forEach(id => { delete hides[id]; });
  heard = {};   // their bets are not new
  saveHides();
};
function saveHides() {
  localStorage['platform-hidden'] = JSON.stringify(hides);
  render();
}

// ---------- The open match, the bets and the raw JSON ----------

document.addEventListener('click', ({ target }) => {   // "+9": the list opens under the button
  if (!target.matches('.others')) return;
  const { left, bottom } = target.getBoundingClientRect();
  $('others').textContent = target.dataset.names;
  $('others').style = `left: ${Math.max(8, Math.min(left, innerWidth - 276)) + scrollX}px; top: ${bottom + scrollY + 4}px`;
}, true);

$('books').oninput = refresh;
$('bookTable').onclick = event => {
  const { feed, name } = event.target.closest('tr')?.dataset ?? {};
  if (!feed || event.target.matches('.others')) return;
  opened = opened?.name === name ? null : { feed, name };
  refresh();
};
$('more').onclick = () => { rows = Infinity; render(); };
$('json').onclick = () => {
  const list = requests;   // as they are now: the page goes on asking
  $('requests').innerHTML = list.map(({ path }, i) =>
    `<label><input type="radio" name="request" value="${i}" ${i ? '' : 'checked'}>${path}</label>`).join('');
  $('requests').onchange = () => {
    const { url, size, data } = list[chosen('requests')[0]], text = JSON.stringify(data, null, 2);
    $('rawUrl').textContent = url;
    $('rawSize').textContent = size;
    $('rawText').textContent = text.slice(0, 200_000) + (text.length > 200_000 ? '\n… and the rest' : '');
    $('rawText').scrollTop = 0;
  };
  $('requests').onchange();
  $('raw').showModal();
};

$('sound').onclick = () => {
  localStorage.oddsSound = soundOn() ? 'off' : 'on';
  if (soundOn()) audio.resume().then(chime);
  showSound();
};
// Not at pointerdown: #blocked would go away under the press, and the click would miss what was pressed
for (const name of ['click', 'keydown']) addEventListener(name, () => { if (soundOn()) audio.resume(); });
audio.onstatechange = showSound;

// ---------- The odds format and the theme ----------

$('format').value = localStorage.odds ?? 'decimal';
$('format').onchange = () => {
  localStorage.odds = $('format').value;
  render();
};
$('theme').onclick = () => {   // the system's theme until the first click
  localStorage.theme = document.documentElement.style.colorScheme = isDark() ? 'light' : 'dark';
  render();
};

$('demo').hidden = $('note').hidden = paid;
$('note').innerHTML = `The demo key has the odds of every 15 minutes, until 15 minutes before kickoff. Every minute until kickoff ${plans('with a paid plan')}.`;

// ---------- Start ----------

addEventListener('error', ({ target }) => {   // no such logo
  if (target.tagName === 'IMG') target.style.visibility = 'hidden';
}, true);
restore().then(() => {
  route();
  addEventListener('hashchange', route);
  addEventListener('resize', render);
  system.onchange = render;
  poll();
});
