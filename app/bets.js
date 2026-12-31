// Value bets, arbitrages and early value: the columns of the tables, their order, and the sound for new bets

const sideName = (bet, side) => esc({ home: bet.home, away: bet.away, draw: 'Draw', over: 'Over', under: 'Under' }[side]);
// A handicap line is the home team's: the away team has the opposite
const betName = (bet, side) => `${sideName(bet, side)} ${lineName(bet.market, side === 'away' && bet.line ? -bet.line : bet.line)}`;

const COLUMNS = {
  Match: b => `<a href="#matches/${localDay(b.kickoff)}/${b.fixture_id}">
      <span>${esc(b.home)}${logo('teams', b.home_id)}</span> – <span>${logo('teams', b.away_id)}${esc(b.away)}</span></a>
    <small>${leagueName(b)}, ${when(b.kickoff)}${isSettled() ? '' : hideMenu(b)}</small>`,
  Bet: b => `${b.market ? betName(b, b.side) : 'With a paid plan'}<b class="feed">${feedName(b.feed)}</b>`,
  Odds: b => price(b.odds),
  Fair: b => `${oddsText(b.fair)}
    <small>${['pinnacle', 'betfair'].filter(feed => b[`fair_${feed}`] === b.fair).map(feedName).join(', ')}</small>`,
  Estimate: b => oddsText(b.estimate),
  Value: b => `<span class="up">${b.market ? num(b.value) : b.value}%</span>`,
  Found: b => when(b.found),
  Result: b => b.home_goals == null ? '–' : `${b.home_goals}–${b.away_goals}`,
  Closing: b => oddsText(b.close),
  Profit: b => b.profit == null ? 'Void' : `<span class="${move(b.profit)}">${plus(b.profit, 2)}</span>`,
  Bets: b => b.legs.map(leg => `<div class="leg"><span>${betName(b, leg.side)}</span><span>${price(leg.odds)}</span>
    <b>${feedName(leg.feed)}</b><span>${num(leg.stake * $('stake').value)}</span></div>`).join(''),
  Payout: b => `<span class="up">${moving(b.payout, num(b.payout))}%</span><small>+${num((b.payout / 100 - 1) * $('stake').value)}</small>`,
};
const TABLES = {
  value: ['Match', 'Bet', 'Odds', 'Fair', 'Value', 'Found'],
  arb: ['Match', 'Bets', 'Payout', 'Found'],
  early: ['Match', 'Bet', 'Odds', 'Estimate', 'Value', 'Found'],
  settled: ['Match', 'Result', 'Bet', 'Odds', 'Value', 'Closing', 'Profit'],
};
const HEADS = {   // where the head is not the column's name
  Bet: 'Bet, bookmaker',
  Bets: '<div class="leg"><span>Bet</span><span>Odds</span><span>Bookmaker</span><span>Stake</span></div>',
};

const worth = bet => bet.value ?? bet.payout;
const SORTS = {
  best: (a, b) => worth(b) - worth(a),
  kickoff: (a, b) => a.kickoff - b.kickoff || worth(b) - worth(a),
  recent: (a, b) => b.found - a.found || worth(b) - worth(a),
};
let rows = 200;   // shown at first: a page with a thousand of them is slow

const isSettled = () => (view === 'value' || view === 'early') && $('settled').value === 'settled';

// The same bet over the updates. The early list has one for each match.
const betId = bet => [view, isSettled(), bet.fixture_id,
  ...(view === 'early' ? [] : [bet.market, bet.line, bet.side, bet.feed])].join();

// The open bets in the chosen order without the hidden matches', and of each match only the best one if so chosen
function shownBets() {
  const list = bets[betsKey()], matches = new Set();
  if (!list || isSettled()) return list;
  return list.filter(bet => !isHidden(bet)).sort(SORTS.best)
    .filter(bet => !$('once').checked || matches.size < matches.add(bet.fixture_id).size)
    .sort(SORTS[$('sort').value]);
}

function renderBets() {
  const list = shownBets(), columns = TABLES[isSettled() ? 'settled' : view];
  if (!list) return;   // the table stays as it is until the answer comes
  const heads = columns.map(name => `<th class="${name}">${HEADS[name] ?? name}</th>`).join('');
  const cells = bet => columns.map(name => `<td class="${name}" data-name="${name}">${COLUMNS[name](bet)}</td>`).join('');
  const nothing = view === 'arb' && pickedFeeds().length === 1 ? 'Choose bookmakers with different odds.' : 'Nothing with these filters.';
  show('betTable', `<tr>${heads}</tr>${list.slice(0, rows).map(bet => `<tr data-id="${betId(bet)}">${cells(bet)}</tr>`).join('')
    || `<tr><td colspan="9" class="empty">${nothing}</td></tr>`}`);
  $('more').hidden = list.length <= rows;
  $('more').textContent = `Show all ${list.length}`;

  const played = isSettled() ? list.filter(bet => bet.profit != null).reverse() : [];
  $('profit').hidden = !played.length;
  if (played.length) renderProfit(played); else show('about', PAGES[view].about);
}

// The result with one unit on each bet, and how the odds compare with the closing ones
function renderProfit(played) {
  let total = 0;
  const points = played.map(bet => [bet.kickoff, total += bet.profit]), closed = played.filter(bet => bet.close);
  const edge = closed.reduce((sum, bet) => sum + bet.odds / bet.close - 1, 0) / closed.length * 100;
  // The API lists the latest 1,000 settled bets
  show('about', `${bets[betsKey()].length < 1000 ? '' : 'The latest '}${played.length} bets, one unit on each: <span class="${move(total)}">${plus(total, 1)} units</span>,
    ${plus(total / played.length * 100, 1)}% of the stakes.
    ${closed.length ? `The odds were on average ${num(Math.abs(edge), 1)}% ${edge < 0 ? 'below' : 'above'} the closing odds.` : ''}`);
  chart('profit', betsKey(), [{ name: 'Units', points }], { end: points.at(-1)[0] });
}

// ---------- The sound ----------

const audio = new AudioContext();   // a browser lets it play only after a click or a key press on the page
const soundOn = () => localStorage.oddsSound === 'on';
let heard = {};   // the open list and when it last had each bet

function chime() {   // two rising notes
  [880, 1320].forEach((pitch, i) => {
    const note = audio.createOscillator(), volume = audio.createGain(), at = audio.currentTime + 0.02 + i * 0.13;
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.3, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.5);
  });
}

// A bet is new when the list has not had it in the last ten minutes: near a limit the same one comes and goes
function listen(list) {
  const now = Date.now(), first = heard.list !== list, shown = shownBets();
  if (first) heard = { list, seen: new Map() };
  const fresh = shown.some(bet => !(now - heard.seen.get(betId(bet)) < 10 * MINUTE));
  shown.forEach(bet => heard.seen.set(betId(bet), now));
  if (fresh && !first && soundOn() && audio.state === 'running') chime();
}

function showSound() {
  $('sound').classList.toggle('on', soundOn());
  $('sound').ariaPressed = soundOn();
  $('blocked').hidden = !soundOn() || audio.state === 'running' || view === 'matches';
}
