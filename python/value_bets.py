"""Odds above Pinnacle's and Betfair's fair price, highest value first.

    python value_bets.py                   every league
    python value_bets.py "Italy Serie A"   only leagues with this in their country and name
"""
import os
import sys
from datetime import datetime

import requests

API = "https://footballoddsapi.com/v1"
KEY = os.environ.get("FOOTBALLODDSAPI_KEY", "demo")
LEAGUE = sys.argv[1].lower() if len(sys.argv) > 1 else ""

sys.stdout.reconfigure(encoding="utf-8")  # team names have letters that Windows may not write to a file

response = requests.get(f"{API}/value", headers={"X-Api-Key": KEY}, timeout=30)
response.raise_for_status()

for bet in response.json()["bets"]:
    if LEAGUE not in f"{bet['country']} {bet['league']}".lower():
        continue
    kickoff = datetime.fromtimestamp(bet["kickoff"] / 1000)
    # On a handicap the line is the home team's; 1x2 has none.
    pick = bet["side"] if bet["line"] is None else f"{bet['side']} ({bet['market']} {bet['line']:g})"
    print(f"{kickoff:%d %b %H:%M}  {bet['home']} - {bet['away']}: {pick} "
          f"{bet['odds']:.2f} at {bet['feed']}, fair {bet['fair']:.2f}, value {bet['value']:.2f}%")
