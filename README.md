# Football odds API examples

A football odds app in plain HTML, CSS and JavaScript, and small scripts for arbitrages, value bets and best odds. They all work as they are with the free key `demo`: no account, no sign-up. The data is from [FootballOddsAPI](https://footballoddsapi.com/?from=github): prematch and live football (soccer) odds from 100+ bookmakers as JSON, also over a WebSocket, with scores, statistics, odds history, value bets and arbitrages.

## The app

[![Open the app in your browser](images/open.svg)](https://footballoddsapi.com/platform?from=github)

Try it at [footballoddsapi.com/platform](https://footballoddsapi.com/platform?from=github), or download it here with **Code** and **Download ZIP**, and open `index.html`.

[![The day's matches with the best odds, and one match's odds from the first price to now](images/history.jpg)](https://footballoddsapi.com/platform?from=github)

| A played match | Value bets |
|---|---|
| ![Statistics of a played match with xG](images/statistics.jpg) | ![Value bets with the fair odds](images/value.jpg) |

- **Matches** of a day, or all upcoming ones, with the best odds and the scores. Search them by team or league.
- **A match**: its odds history up to kickoff, the odds of every bookmaker or of the ones you choose as they move, also live, and the statistics once it is played.
- **Value bets, arbitrages and early value**, sorted by value, kickoff or the newest first, all of them or only the best one of each match. The bell plays a sound when a new bet comes, also while you are in another tab. There a browser may let the page check only once a minute.
- **Settled bets** with their results and the closing odds.
- **Hide a match's bets** with the × for 15 minutes, an hour or a day, or remove them. **Show hidden** brings them back.
- **Your choices stay**: the browser keeps the bookmakers, the same ones in every view, each view's other filters and order, the hidden matches, the odds format and the theme.
- **Decimal, fractional or American odds**, and a light and a dark theme. The API's odds are decimal: `oddsText()` in [app/html.js](app/html.js) turns them into the others.

The filters of the bets are the API's own parameters, so the request on the top right shows what to send in your own code, and **Show raw JSON** what comes back, also from the requests before it. No build, no dependencies and no server: change it as you like.

### The files

| File | What is in it |
|---|---|
| [index.html](index.html) | The parts of the page: menus, filters and texts |
| [app/style.css](app/style.css) | The look. The colours of the light and the dark theme are at the top |
| [app/api.js](app/api.js) | The requests: what the app asks and how often. The part to copy into your own code |
| [app/key.js](app/key.js) | The API's address and your key |
| [app/matches.js](app/matches.js) | The matches, the best odds, and the open match with its statistics and odds |
| [app/bets.js](app/bets.js) | Value bets, arbitrages and early value. Change the columns in `COLUMNS` and `TABLES` |
| [app/chart.js](app/chart.js) | The chart of the odds history |
| [app/page.js](app/page.js) | What is open, the filters and the buttons |
| [app/html.js](app/html.js) | Small helpers: numbers, times, logos and the animations |

### Demo key and paid key

| | Demo key | Paid key |
|---|---|---|
| Odds | 15 minutes late | Real time |
| Requests an hour | 500 per IP address | 5,000 |
| Odds update | Every minute | As they change, over a WebSocket |
| Value bets and arbitrages update | Every minute | Every second |
| Value bets and arbitrages | Up to 2% | All |
| Early value | Settled bets in full, upcoming ones without the bet | All |
| Odds history, from the first price | Every 15 minutes, until 15 minutes before kickoff, matches of the last 7 days | Every minute, until kickoff, every match |
| Statistics of played matches | Basic: possession, shots, corners, cards and more | Basic and advanced, with xG |
| Filters of the bets | No: every bet is in the answer | Yes, several together and with several values |

To use your own key, [get one](https://footballoddsapi.com/account?from=github) and choose **Paid key** in the top right corner. It is stored in your browser and sent only to the API. Do not publish the page with a paid key written into it: anyone could read it there. On a public site, call the API from your server.

### How it asks the API

| What | How often | Why |
|---|---|---|
| `/odds` | In full once. With the demo key then once a minute with `since` | An answer has only the matches that changed. After a `400` it starts again in full. The page filters the matches itself, as a full answer comes once a minute at most |
| `/stream`, the WebSocket | Open while you look at the matches, with a paid key | Each message has the matches that changed. With bookmakers chosen it brings only their odds, and `/odds` the changes of all of them every 30 seconds, so that another choice shows at once. An account can have two open at a time. When it does not open or it closes, the app asks `/odds` every second and tries it again in 30 seconds |
| `/value`, `/arb` and upcoming `/early` bets | Every second, while you look at them | They change with the odds |
| `/fixtures` with the day's `date`, or with `status=prematch` alone for all upcoming matches, and settled bets | Once a minute | They do not change faster |
| `/stats`, `/history` | Once for each match you open, and once for each bookmaker you click in it | The new odds come from `/odds` |
| `/feeds` | Once | The bookmakers, and the feed that each one's odds are in |

With the demo key, "every second" is once a minute, as its answers change that often. A hidden tab has no WebSocket and asks nothing, unless the sound for new bets is on. After an error the app waits as long as `Retry-After` says. One open page makes at most about 3,700 requests an hour with a paid key, whose limit is 5,000, and about 200 with the demo key, whose limit is 500. When two pages or apps start with the same key within a minute, the second one gets its odds when the minute is over.

### Logos

The logos come from `https://footballoddsapi.com/logos/teams/<home_id>`, `/logos/leagues/<league_id>` and `/bookmakers/<name>.png` (the name in small letters without spaces), without a key. We do not own them: they belong to the teams, leagues and bookmakers, and you are responsible for having the permissions that your use of them needs.

## The scripts

| Script | What it does |
|---|---|
| [python/arbitrage.py](python/arbitrage.py) | Lists the arbitrages (surebets) right now, with the stake for each side |
| [python/value_bets.py](python/value_bets.py) | Lists the odds that are above Pinnacle's and Betfair's fair price |
| [python/best_odds.py](python/best_odds.py) | Writes the best 1X2 odds of every upcoming match to a CSV file for Excel |
| [python/discord_alerts.py](python/discord_alerts.py) | Posts every new arbitrage to a Discord channel |
| [javascript/arbitrage.mjs](javascript/arbitrage.mjs) | The arbitrages in JavaScript, with nothing to install |

```
pip install requests
python python/arbitrage.py
```

```
18 Jan 19:00  Eyupspor - Samsunspor, ah 1: 101.87%
    home    2.02 at bet365       stake 50.31
    away    2.05 at pinnacle     stake 49.69
```

`1x2` is the match result, `ou` over/under and `ah` Asian handicap. A handicap line is always the home team's: `ah 1` is home +1 and away -1.

The scripts read a paid key from `FOOTBALLODDSAPI_KEY`:

```
export FOOTBALLODDSAPI_KEY=your-key        # macOS, Linux
$env:FOOTBALLODDSAPI_KEY = "your-key"      # Windows PowerShell
```

## In Claude, Cursor or another AI app

The same data is an MCP server. Add this address, no key needed:

```
https://footballoddsapi.com/mcp
```

Then ask, for example, "Which bookmaker has the best odds for Arsenal's next match?"

## Your own

One request is enough to start:

```
curl -H "X-Api-Key: demo" https://footballoddsapi.com/v1/arb
```

Every endpoint and field is in the [docs](https://footballoddsapi.com/docs?from=github). Made something with it, or an example is missing? Open an issue.

Sharing what you built? With [your own affiliate link](https://footballoddsapi.com/affiliate?from=github) you earn 20% of what the customers you bring pay for 12 months. In the app, put it in the **Get a key** link of `index.html`.

The code here is free to use ([MIT](LICENSE)). The data follows our [terms](https://footballoddsapi.com/terms).

Odds move and bookmakers make mistakes: check the price on the bookmaker's own page before you bet.
