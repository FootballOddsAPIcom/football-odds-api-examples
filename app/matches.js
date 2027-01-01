// The matches view: the leagues, the list with the best odds, and the open match with its statistics and odds

const MARKETS = {   // the sides as the API names them, and the heads of their columns
  '1x2': { sides: ['home', 'draw', 'away'], heads: ['1', 'X', '2'] },
  ah: { sides: ['home', 'away'], heads: ['Home', 'Away'] },
  ou: { sides: ['over', 'under'], heads: ['Over', 'Under'] },
};
// A match in play by its clock: 67', HT, or Live where the clock is not known
const inPlay = ({ minute, period }) => `<span class="live">${minute == null ? 'Live' : minute === 45 && period === null ? 'HT' : `${minute}'`}</span>`;
const STATS = '<svg viewBox="0 0 16 16" role="img" aria-label="Statistics"><path d="M3 14V9M8 14V2M13 14V6"/></svg>';

// The weather at kickoff: the icon of its WMO code, the temperature and the rain, as the football pages of our own site show them.
const WEATHER_ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  'cloud-sun': '<path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41"/><path d="M15.95 12.65a4 4 0 0 0-5.93-4.13"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  fog: '<path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M16 17H7M17 21H9"/>',
  drizzle: '<path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M8 19v1M8 14v1M16 19v1M16 14v1M12 21v1M12 16v1"/>',
  rain: '<path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M16 14v6M8 14v6M12 16v6"/>',
  snow: '<path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/>',
  lightning: '<path d="M6 16.33A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.97"/><path d="m13 12-3 5h4l-3 5"/>',
};
const WEATHER_KINDS = {
  sun: [0], 'cloud-sun': [1, 2], cloud: [3], fog: [45, 48], drizzle: [51, 53, 55, 56, 57],
  rain: [61, 63, 65, 66, 67, 80, 81, 82], snow: [71, 73, 75, 77, 85, 86], lightning: [95, 96, 99],
};
const weatherKind = code => Object.keys(WEATHER_KINDS).find(kind => WEATHER_KINDS[kind].includes(code)) ?? 'cloud';
function weatherFact(weather) {
  if (!weather || weather.temperature == null) return '';
  const title = weather.condition ? `${weather.condition} (code ${weather.code})` : `Weather code ${weather.code}`;
  const rain = weather.precipitation >= 0.05 ? ` · ${weather.precipitation.toFixed(1)} mm` : '';
  return fact(title, `${weather.temperature.toFixed(1)}°C${rain}`, WEATHER_ICONS[weatherKind(weather.code)]);
}

// The open match's other facts. What is not known is left out with its icon.
const FACT_ICONS = {
  Kickoff: '<path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/><rect width="18" height="18" x="3" y="4" rx="2"/>',
  Stadium: '<path d="M12 13V2l8 4-8 4"/><path d="M20.561 10.222a9 9 0 1 1-12.55-5.29"/><path d="M8.002 9.997a5 5 0 1 0 8.9 2.02"/>',
  Referee: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
  Coach: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
};
const fact = (title, text, icon = FACT_ICONS[title]) => text
  ? `<span title="${esc(title)}"><svg viewBox="0 0 24 24" role="img" aria-label="${esc(title)}">${icon}</svg><span>${text}</span></span>` : '';
const matchFacts = match => `<span>${fact('Stadium', esc(match.stadium))}${weatherFact(match.weather)}</span>`
  + fact('Referee', esc(match.referee));

// The clock of the open match, with the half: First Half 8', Halftime 45'
function half({ minute, period }) {
  const name = period ? ['First Half', 'Second Half'][period - 1] : { 45: 'Halftime', 90: 'Break Time' }[minute] ?? (minute > 90 ? 'Extra Time' : '');
  return `<span class="live">${minute == null ? 'Live' : `${name} ${minute}'`}</span>`;
}

const openMatch = () => days[day]?.find(match => match.fixture_id === id);
let opened = null;   // the bookmaker of it whose odds history is open: { feed, name }
const lineName = (market, line) => line == null ? '' : market === 'ah' ? plus(line) : line;
const headCells = market => MARKETS[market].heads.map(head => `<th>${head}</th>`).join('');

// One bookmaker's prices on a line, in the order of the market's sides
function pricesOf(feedOdds, market, line) {
  const own = feedOdds?.[market];
  if (!own || market === '1x2') return own;
  const i = own.lines.indexOf(line);
  return i < 0 ? null : MARKETS[market].sides.map(side => own[side][i]);
}

// The main line: many bookmakers have it, and its sides are close to even
function mainLine(list, market) {
  const score = {};
  for (const feedOdds of list) for (const line of feedOdds?.[market]?.lines ?? []) {
    const [a, b] = pricesOf(feedOdds, market, line);
    if (a && b) score[line] = (score[line] ?? 0) + 1 - Math.abs(1 / a - 1 / b);
  }
  const [main] = Object.keys(score).sort((a, b) => score[b] - score[a]);
  return main == null ? null : +main;
}

// The best price of each side and who has it
function bestOdds(feedsOdds, market, line) {
  return MARKETS[market].sides.map((_, i) => Object.entries(feedsOdds)
    .map(([feed, own]) => ({ feed, odds: pricesOf(own, market, line)?.[i] }))
    .reduce((top, next) => next.odds > (top.odds ?? 0) ? next : top, {}));
}

// The match's odds from the feeds of the bookmakers chosen in the filter, with none chosen from all of them
function oddsOf(match, only) {
  const all = match?.odds ?? {};
  return only.length ? Object.fromEntries(Object.entries(all).filter(([feed]) => only.includes(feed))) : all;
}

// ---------- The leagues and the list ----------

function renderList() {
  if (!days[day]) return show('list', '<p class="empty">Loading…</p>');
  const [market] = chosen('market'), only = pickedFeeds(), states = day === 'upcoming' ? [] : chosen('state');
  const words = plain($('search').value).split(' ');
  const found = days[day].filter(match => (!states.length || states.includes(match.status))
    && (!only.length || match.feeds.some(feed => only.includes(feed)))
    && words.every(word => plain(`${match.home} ${match.away} ${match.league} ${match.country}`).includes(word)));

  const groups = [...Map.groupBy(found, match => match.league_id)]
    .sort(([, a], [, b]) => byLeague(a[0], b[0]));
  const some = groups.some(([league]) => leagues.has(league));
  show('leagues', [[0, found], ...groups].map(([league, list]) => `
    <button data-id="${league}" class="${(league ? leagues.has(league) : !some) ? 'on' : ''}">
      <span>${league ? leagueName(list[0]) : 'All leagues'}</span><small>${list.length}</small></button>`).join(''));

  const matches = found.filter(match => !some || leagues.has(match.league_id));
  const blocks = [...Map.groupBy(matches, match => day === 'upcoming' ? localDay(match.kickoff) : match.league_id)];
  const heads = [...(market === '1x2' ? [] : ['Line']), ...MARKETS[market].heads].map(head => `<span>${head}</span>`).join('');
  const wait = Math.ceil((refused - Date.now()) / 1000);
  const waiting = wait > 0 ? `All the odds were asked with this key a moment ago, so they come here in ${wait} s.` : 'Loading the odds…';
  show('list', (blocks.length && !odds.size ? `<p class="empty">${waiting}</p>` : '') + (blocks.map(([block, list]) => `
    <h3 class="row" data-id="${block}">
      <span>${day === 'upcoming' ? shortDate(list[0].kickoff) : leagueName(list[0], true)}</span>
      ${list.every(match => match.status === 'finished') ? '' : heads}</h3>
    ${list.map(match => matchRow(match, market, only)).join('')}`).join('')
    || '<p class="empty">No matches with these filters.</p>'));

  // On a wide screen a match is always open: at first the one with the most odds
  const [first] = matches.sort((a, b) => (a.status === 'finished') - (b.status === 'finished') || b.feeds.length - a.feeds.length);
  if (!id && first && innerWidth > 1100) location.replace(`#matches/${day}/${first.fixture_id}`);
}

function matchRow(match, market, only) {
  const league = day === 'upcoming' ? `<small>${leagueName(match, true)}</small>` : '';   // the head has only the day
  return `<div class="row ${match.fixture_id === id ? 'on' : ''}" data-id="${[match.fixture_id, market, only]}">
    <span>${{ live: inPlay(match), finished: 'FT' }[match.status] ?? clock(match.kickoff)}</span>
    <a href="#matches/${day}/${match.fixture_id}">${logo('teams', match.home_id)}${esc(match.home)}<br>${logo('teams', match.away_id)}${esc(match.away)}${league}</a>
    <div class="score">${moving(match.home_score)}<br>${moving(match.away_score)}</div>
    ${match.status === 'finished' ? `<small class="wide">${match.stats ? STATS : ''}</small>`
      : bestCells(match, market, only)}</div>`;
}

function bestCells(match, market, only) {
  const own = oddsOf(odds.get(match.fixture_id), only);
  const line = market === '1x2' ? null : mainLine(Object.values(own), market);
  return (market === '1x2' ? '' : `<span>${lineName(market, line) || '–'}</span>`) + bestOdds(own, market, line).map(best =>
    `<span>${price(best.odds, false, line)}<small>${best.feed && picked.length !== 1 ? feedText(best.feed) : ''}</small></span>`).join('');
}

// ---------- The open match ----------

// Each feed's last odds in each market. A bookmaker whose market closes for a moment, as at a goal, keeps its row
// without prices: if the rows left, the page would get shorter and scroll up. The live odds do not continue the prematch ones.
let lastOdds = {};
function keepLastOdds() {
  const now = odds.get(id);
  if (lastOdds.id !== id || (now && now.status !== lastOdds.status)) lastOdds = { id, status: now?.status, odds: {} };
  for (const feed in now?.odds) lastOdds.odds[feed] = { ...lastOdds.odds[feed], ...now.odds[feed] };
}

function renderMatch() {
  const match = openMatch();
  keepLastOdds();
  for (const part of ['stats', 'books']) $(part).hidden = !match;
  if (!match) return show('info', days[day]?.length ? '<p class="empty">Choose a match.</p>' : '');
  show('info', matchInfo(match));
  $('stats').hidden = !stats[id];
  if (stats[id]) show('stats', matchStats(stats[id]));

  // The market and the line. A played match has only the odds history, whose lines are known once a bookmaker is open.
  const started = match.status !== 'prematch', played = match.status === 'finished', only = pickedFeeds();
  const known = played ? {} : oddsOf(lastOdds, only), own = history.get(id)?.[opened?.feed];
  const [market] = chosen('mMarket'), list = own?.[market] ?? [];
  let line = null;
  if (market !== '1x2') {
    const offers = [...Object.values(known), ...(started ? list.map(change => ({ [market]: change.odds })) : [])];
    const lines = [...new Set(offers.flatMap(offer => offer[market]?.lines ?? []))].sort((a, b) => a - b);
    options('mLine', lines.map(line => [line, lineName(market, line)]), mainLine(offers, market));
    line = +$('mLine').value;
  }
  $('lineBox').hidden = market === '1x2' || !$('mLine').value;
  const lineAt = $(played ? 'tools' : 'lines');
  if ($('lineBox').parentNode !== lineAt) lineAt.prepend($('lineBox'));

  const listed = started ? feeds.map(f => f.id).filter(feed => match.feeds.includes(feed) && (!only.length || only.includes(feed))) : [];
  $('books').hidden = !listed.length && !Object.keys(known).length;
  renderBooks(oddsOf(odds.get(id), only), known, listed, played, market, line);
  if ($('history').hidden) return;
  if (own && !own.told) return renderHistory(match, started, opened.feed, market, line, list);
  show('chart', `<p class="empty">${own ? esc(own.told) : 'Loading…'}</p>`);
  show('moves', '');
}

function matchInfo(match) {
  const { extra_time: extra, penalties } = match;
  return `<div data-id="${match.fixture_id}">
    <p class="league muted"><small>${leagueName(match)}</small>${fact('Kickoff', dateTime(match.kickoff))}</p>
    <div class="facts muted"><p>${matchFacts(match)}</p></div>
    <div class="teams">
      <span>${logo('teams', match.home_id)}${esc(match.home)}<small>${fact('Coach', esc(match.home_coach))}</small></span>
      <div>${match.home_score == null ? 'v' : `${moving(match.home_score)}–${moving(match.away_score)}`}</div>
      <span>${logo('teams', match.away_id)}${esc(match.away)}<small>${fact('Coach', esc(match.away_coach))}</small></span></div>
    <p class="status">${{ live: half(match), finished: 'Full time' }[match.status] ?? ''}
      ${extra ? `After extra time ${match.home_score + extra.home}–${match.away_score + extra.away}` : ''}
      ${penalties ? `Penalties ${penalties.home}–${penalties.away}` : ''}</p></div>`;
}

function matchStats({ home, away, told }) {
  if (told) return `<h3>Statistics</h3><p class="muted">${esc(told)}</p>`;
  const known = Object.keys(home).filter(name => home[name] != null && away[name] != null);
  return '<h3>Statistics</h3>' + known.map(name => {
    const label = name === 'xg' ? 'xG' : (name[0].toUpperCase() + name.slice(1)).replaceAll('_', ' ');
    const unit = name === 'possession' ? '%' : '';
    return `<div class="stat" data-id="${id}${name}">
      <span>${home[name]}${unit}</span><span>${label}</span><span>${away[name]}${unit}</span>
      <i${home[name] || away[name] ? ` style="--home: ${home[name]}; --away: ${away[name]}"` : ''}></i></div>`;
  }).join('') + ('xg' in home ? '' : `<p class="note muted">xG and advanced statistics ${plans('with a paid plan')}.</p>`);
}

// The chart of one bookmaker's prices, and the first and the last of them
function renderHistory(match, started, feed, market, line, list) {
  const hours = $('mPeriod').value, end = (started ? match.kickoff : Date.now()) - DELAY;
  const changes = list.filter(({ t }) => t <= end).map(({ t, odds }) => [t, odds && pricesOf({ [market]: odds }, market, line)]);
  const lines = MARKETS[market].heads.map((name, i) => ({ name, points: changes.map(([t, prices]) => [t, prices?.[i] ?? null]) }));
  chart('chart', [id, feed, market, line, hours], lines,
    { start: hours && end - hours * HOUR, end, isOdds: true });

  const priced = changes.filter(([, prices]) => prices?.every(Boolean)), first = priced[0], last = priced.at(-1);
  if (!first) return show('moves', '');
  const row = (name, [t, prices]) => `<tr data-id="${[id, feed, market, line, name]}">
    <td>${name} <small>${when(t)}</small></td>${prices.map(v => `<td>${price(v)}</td>`).join('')}</tr>`;
  const change = last[1].map((v, i) => {
    return `<td><span class="${move(v - first[1][i])}">${plus((v / first[1][i] - 1) * 100, 1)}%</span></td>`;
  });
  show('moves', `<tr><th>Before kickoff</th>${headCells(market)}</tr>${row('Opening', first)}
    ${row(started && paid ? 'Closing' : 'Latest', last)}<tr><td>Change</td>${change.join('')}</tr>`);
}

// The bookmakers and their prices on the line, the best ones marked. The one that was clicked has its odds history under it.
// Each chosen one has its own row. A started match has also those of `listed`, whose odds were only before kickoff.
function renderBooks(now, known, listed, played, market, line) {
  const best = bestOdds(now, market, line), columns = played ? 2 : best.length + 3;
  const priced = feeds.map(f => f.id).filter(feed => pricesOf(known[feed], market, line));
  const rowsOf = list => bySize(list.flatMap(feed => shownNames(feed).map(name => [feed, name])));
  const rows = [...rowsOf(priced), ...rowsOf(listed.filter(feed => !priced.includes(feed)))];
  const open = rows.some(([, name]) => name === opened?.name) && `history ${opened.name}`;

  // Out of the table before its row goes
  const box = $('history');
  if (box.closest('tr') && box.closest('tr').dataset.id !== open) $('books').append(box);
  show('bookTable', (played ? '' : `<tr><th>Bookmaker</th>${headCells(market)}<th class="changed">Changed</th><th></th></tr>`) + (rows.map(([own, name]) => {
    const prices = pricesOf(now[own], market, line), isOpen = name === opened?.name;
    const cells = best.map(({ odds: top }, i) => `<td>${price(prices?.[i], prices?.[i] && prices[i] === top)}</td>`).join('');
    return `<tr data-id="${esc([id, name, market, line])}" data-feed="${own}" data-name="${esc(name)}" class="${isOpen ? 'on' : ''}">
      <td>${bookmakerLogo(name)}${picked.length ? esc(name) : feedName(own)}</td>
      ${played ? '' : `${cells}<td class="changed"><small>${known[own] ? when(known[own].updated) : ''}</small></td>`}
      <td><button class="fold" aria-expanded="${isOpen}" aria-label="Odds history of ${esc(name)}"></button></td></tr>
      ${isOpen ? `<tr data-id="${esc(open)}"><td colspan="${columns}" data-own></td></tr>` : ''}`;
  }).join('') || `<tr><td colspan="${columns}" class="muted">${picked.length ? 'The selected bookmakers have no odds here right now.' : 'The market is closed right now.'}</td></tr>`));
  if (open && !box.closest('tr')) $('bookTable').querySelector('[data-own]').append(box);
  box.hidden = !open;
}
