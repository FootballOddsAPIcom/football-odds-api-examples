// The arbitrages right now, with the stake for each side. Node 18 or newer, nothing to install.
//
//   node arbitrage.mjs        splits a total of 100
//   node arbitrage.mjs 250    splits a total of 250

const API = 'https://footballoddsapi.com/v1';
const KEY = process.env.FOOTBALLODDSAPI_KEY ?? 'demo';
const total = Number(process.argv[2] ?? 100);

const response = await fetch(`${API}/arb`, { headers: { 'X-Api-Key': KEY } });
if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
const { arbs } = await response.json();

for (const arb of arbs) {
  // On a handicap the line is the home team's; 1x2 has none.
  const market = arb.line === null ? arb.market : `${arb.market} ${arb.line}`;
  console.log(`${new Date(arb.kickoff).toLocaleString()}  ${arb.home} - ${arb.away}, ${market}: ${arb.payout.toFixed(2)}%`);
  for (const leg of arb.legs) {
    console.log(`    ${leg.side.padEnd(5)} ${leg.odds.toFixed(2).padStart(6)} at ${leg.feed.padEnd(12)} stake ${(leg.stake * total).toFixed(2)}`);
  }
}
