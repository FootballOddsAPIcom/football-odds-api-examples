// What the app asks from the API and when: https://footballoddsapi.com/docs
// poll() runs all the time and asks for what is on the screen. The answers are kept in the variables below.

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

// Odds, value bets and arbitrages can change every second, with the demo key once a minute.
// With a paid key a WebSocket brings the odds even sooner: openStream() below.
// Everything else, such as the day's matches with their scores, is asked once a minute with both.
const INTERVAL = paid ? 1000 : MINUTE;
const DELAY = paid ? 0 : 15 * MINUTE;   // the demo key's odds are this late, and its history ends this long before kickoff

let feeds = [];           // the answer of /feeds
let bookmakers = [];      // every bookmaker of the feeds, the biggest first
let odds = new Map();     // fixture id -> the match with every feed's odds
let ts = null;            // the time of those odds, of every feed: the next request asks what changed since
let refused = 0;          // until when the API gives no full /odds: it does so once a minute for a key
const history = new Map();  // fixture id -> { kambi: { '1x2': [{ t, odds }] } }
const days = {};          // '2026-12-27' -> the day's matches, 'upcoming' -> every coming match that has odds
const bets = {};          // the name from betsKey(), such as 'value?feed=kambi' -> the list
const stats = {};         // fixture id -> a played match's statistics
const asked = {};         // the same names as in `days` and `bets` -> when the list was last asked
let requests = [];        // the newest one to each endpoint, the last of them first, for "Show raw JSON"
let saved = 0;            // when the odds were last kept in the browser

async function api(path, params = {}) {
  const url = path + (Object.keys(params).length ? `?${new URLSearchParams(params)}` : '');
  const started = performance.now();
  const response = await fetch(API + url, { headers, cache: 'no-store' });
  const text = await response.text(), ms = performance.now() - started;
  const data = text.startsWith('{') ? JSON.parse(text) : {};   // a 502 is a web page
  if (!response.ok) {
    const wait = response.headers.get('Retry-After');
    if (response.status === 429 && wait === '1') {   // too many requests in this second: the same one again in the next
      await new Promise(resolve => setTimeout(resolve, 1000));
      return api(path, params);
    }
    throw Object.assign(new Error(data.error ?? `HTTP ${response.status}`), { status: response.status, wait });
  }
  keepRequest(path, `GET ${API}${url}`, `${num(text.length / 1024, 1)} kB, ${num(ms, 0)} ms`, data);
  showStatus();
  return data;
}

function keepRequest(path, url, size, data) {
  requests = [{ path, url: decodeURIComponent(url), size, data }, ...requests.filter(old => old.path !== path)].slice(0, 5)
    .sort((a, b) => (a.path === '/feeds') - (b.path === '/feeds'));   // only the menus come from it
}

function showStatus() {
  const [{ url, size }] = requests;
  $('json').hidden = false;
  $('status').className = '';
  $('status').innerHTML = `${!paid || isSettled() ? 'Updated every minute' : view === 'matches' && Date.now() > streamAfter ? 'Real time, over a WebSocket' : 'Real time, updated every second'}<span><br>
    ${esc(url.replace(/https?:..[^/]+/, ''))} <br>${size}</span>`;
}

function failed(error) {
  $('status').className = 'down';
  $('status').textContent = error.message;
}

// Every match's odds at first, then only what changed since
async function loadOdds() {
  if (Date.now() < refused) return;
  const full = !ts;
  let data;
  try {
    data = await api('/odds', ts ? { since: ts } : {});
  } catch (error) {
    if (error.status === 400 && ts) {   // `since` was too old: everything again
      ts = null;
      odds.clear();
      return loadOdds();
    }
    if (error.status !== 429 || ts) throw error;
    refused = Date.now() + (error.wait || 5) * 1000;   // the rest of the page goes on meanwhile
    return;
  }
  if (full) history.clear();
  takeOdds(data);
  if (full) save();   // at once: a page opened again before that would have to wait for the next full one
}

// `only`: the feeds that were asked, none meaning all. The odds of the others stay as they were at `ts`,
// but not when the match has started: then all of them have changed, and the next request brings them.
function takeOdds(data, only = []) {
  if (data.ts < ts) return;   // it was overtaken on its way
  if (!only.length) ts = data.ts;
  const others = (old, status = old?.status) => Object.fromEntries(
    Object.entries((only.length && old?.status === status && old?.odds) || {}).filter(([feed]) => !only.includes(feed)));
  for (const gone of data.removed) {
    const old = odds.get(gone), rest = others(old);
    if (Object.keys(rest).length) odds.set(gone, { ...old, odds: rest }); else odds.delete(gone);
  }
  for (const match of data.fixtures) {
    const { fixture_id: fixture, status } = match;
    odds.set(fixture, { ...match, odds: { ...others(odds.get(fixture), status), ...match.odds } });
    record(match);
  }
}

// The changes as they happen: each message is what /odds would answer with `since`.
// With bookmakers chosen it brings only theirs. Another choice opens a new one from `ts`, whose first message is what
// its feeds have changed since then. For that poll() asks the changes of all the feeds every 30 seconds.
// Whenever there is no stream, poll() asks with loadOdds() every second.
let stream = null;
let streamAfter = 0;   // not opened before this
const streaming = () => view === 'matches' && stream?.readyState === WebSocket.OPEN;

function openStream() {
  if (!paid || !ts || stream || Date.now() < streamAfter) return;
  const only = pickedFeeds();
  const url = `${API.replace('http', 'ws')}/stream?since=${ts}${only.length ? `&feed=${only}` : ''}`;
  // A browser sends no headers with a WebSocket: the key goes in as ['X-Api-Key', key]
  const socket = stream = new WebSocket(url, Object.entries(headers).flat());
  socket.only = String(only);
  socket.heard = Date.now();
  socket.onmessage = ({ data: text }) => {
    if (!socket.only) socket.heard = Date.now();
    const data = JSON.parse(text);
    takeOdds(data, only);
    keepRequest('/stream', url, `${num(text.length / 1024, 1)} kB`, data);
    drawSoon();
  };
  socket.onclose = () => {   // refused, as a key has two at a time, or cut
    if (stream !== socket) return;
    stream = null;
    streamAfter = Date.now() + 30_000;
  };
}
function closeStream() {
  stream?.close();
  stream = null;
}

// Tens of changes can come in a second. The matches are drawn at most four times in it, on a slow phone less often.
let drawing, drawn = 0, took = 0;
function drawSoon() {
  drawing ??= setTimeout(() => {
    const start = performance.now();
    drawing = null;
    if (view !== 'matches') return;
    if (streaming()) showStatus();
    render();
    drawn = performance.now();
    took = drawn - start;
  }, drawn + Math.max(250, 4 * took) - performance.now());
}

// Continues the odds history that /history has given of a match with the match's new prices, until kickoff
function record({ fixture_id: fixture, status, odds: now }) {
  const own = history.get(fixture);
  if (!own || status === 'live') return;
  for (const feed in now) {
    if (!own[feed]) continue;
    for (const market in MARKETS) {
      const list = own[feed][market] ??= [], prices = now[feed][market] ?? null;
      if (JSON.stringify(prices) !== JSON.stringify(list.at(-1)?.odds ?? null)) list.push({ t: now[feed].updated, odds: prices });
    }
  }
}

// The API's days are UTC, so a local day can be in two of them
async function matchesOf(local) {
  if (local === 'upcoming') return (await api('/fixtures', { status: 'prematch' })).fixtures;
  const start = new Date(`${local}T00:00`), end = new Date(start);
  end.setDate(end.getDate() + 1);
  const utcDays = new Set([start, new Date(end - 1)].map(t => t.toISOString().slice(0, 10)));
  const answers = await Promise.all([...utcDays].map(date => api('/fixtures', { date })));
  return answers.flatMap(answer => answer.fixtures).filter(match => match.kickoff >= start && match.kickoff < end);
}

// A day's matches are listed by league, all the upcoming ones by kickoff
async function loadDay(local) {
  const byKickoff = (a, b) => a.kickoff - b.kickoff;
  days[local] = (await matchesOf(local)).sort((a, b) => local === 'upcoming' ? byKickoff(a, b) || byLeague(a, b) : byLeague(a, b) || byKickoff(a, b));
}

// The feeds that have the chosen bookmakers' odds
const pickedFeeds = () => feeds.filter(f => f.bookmakers.some(name => picked.includes(name))).map(f => f.id);

// The filters of the bets as the parameters of the view's endpoint
function betsParams() {
  const number = name => $(name).validity.valid && +$(name).value;
  return Object.fromEntries(Object.entries({
    status: isSettled() && 'settled',
    feed: pickedFeeds().join(),
    market: chosen('markets').join(),
    min_value: number('min_value'),
    min_payout: number('min_payout'),
    max_odds: number('max_odds'),
  }).filter(([, value]) => value));
}
const betsKey = () => `${view}?${new URLSearchParams(betsParams())}`;

async function loadBets(list) {
  const data = await api(`/${view}`, betsParams());
  bets[list] = data.bets ?? data.arbs;
  if (list === betsKey() && !isSettled()) listen(list + $('once').checked);
}

// The day's matches or the view's bets, when it is time to ask them again. Tells whether it asked.
async function load() {
  const list = view === 'matches' ? day : betsKey();
  const every = view === 'matches' || isSettled() ? MINUTE : INTERVAL;
  if (Date.now() - (asked[list] ?? 0) < every) return false;
  asked[list] = Date.now();
  await (view === 'matches' ? loadDay(list) : loadBets(list)).catch(error => {
    asked[list] = 0;   // at the next try again
    throw error;
  });
  return true;
}

// The open match's statistics and the odds history of the bookmaker that was clicked, each once
async function loadMatch() {
  const match = openMatch(), feed = opened?.feed;
  if (!match) return;
  const { fixture_id: fixture } = match;
  const told = error => {   // not with this key: the page shows the API's own words
    if (error.status !== 403) throw error;
    return { told: error.message };
  };
  if (match.stats && !stats[fixture]) {
    await once(`stats ${fixture}`, async () => { stats[fixture] = await api('/stats', { fixture }).catch(told); });
  }
  if (feed && !history.get(fixture)?.[feed]) {
    await once(`history ${fixture} ${feed}`, async () => {
      const data = await api('/history', { fixture, feed }).catch(told);
      history.set(fixture, { ...history.get(fixture), [feed]: data.history ?? data });
      if (odds.has(fixture)) record(odds.get(fixture));
    });
  }
}

// What is on its way already is waited for, not asked again
const coming = {};
const once = (name, ask) => coming[name] ??= ask().finally(() => { delete coming[name]; });

async function update() {
  if (view === 'matches' && stream && stream.only !== String(pickedFeeds())) {   // other bookmakers were chosen
    closeStream();
    openStream();
  }
  if (await load()) render();
  if (view === 'matches') {
    await loadMatch();
    drawSoon();
  }
}

async function poll() {
  let wait = INTERVAL;
  try {
    // A hidden tab asks nothing, but for new bets while the sound is on
    const shown = !document.hidden || (soundOn() && view !== 'matches');
    const oddsShown = shown && view === 'matches';
    // A silent one may be a lost connection. One with only some feeds can be silent for long, and is opened again anyway.
    if (!oddsShown || Date.now() - stream?.heard > (stream?.only ? 30_000 : 10_000)) closeStream();
    await Promise.all([
      feeds.length || api('/feeds').then(answer => {
        ({ feeds, bookmakers } = answer);
        route();
      }),
      oddsShown && !streaming() && loadOdds().then(openStream),
    ]);
    if (shown) {
      await update();
      if (ts && Date.now() - saved > 15_000) save();
      if (Date.now() < refused) wait = 1000;
    } else {
      wait = 1000;   // so that it asks at once when the tab is looked at again
    }
  } catch (error) {
    failed(error);
    if ([401, 402, 403].includes(error.status)) return closeStream();   // the key is wrong or its plan has ended: asking again does not help
    wait = (error.wait || 5) * 1000;
  }
  setTimeout(poll, wait);
}

// The odds are kept in the browser (IndexedDB) over a reload
const store = (mode, action) => new Promise((resolve, reject) => {
  const open = indexedDB.open('football-odds-example', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('kept');
  open.onerror = reject;
  open.onsuccess = () => {
    const request = action(open.result.transaction('kept', mode).objectStore('kept'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = reject;
  };
}).catch(() => {});

function save() {
  saved = Date.now();
  store('readwrite', kept => kept.put({ ts, odds }, paid ? 'paid' : 'demo'));
}

async function restore() {
  const kept = await store('readonly', kept => kept.get(paid ? 'paid' : 'demo'));
  if (kept) ({ ts, odds } = kept);
}
