"""The arbitrages right now, with the stake for each side.

    python arbitrage.py        splits a total of 100
    python arbitrage.py 250    splits a total of 250
"""
import os
import sys
from datetime import datetime

import requests

API = "https://footballoddsapi.com/v1"
KEY = os.environ.get("FOOTBALLODDSAPI_KEY", "demo")
TOTAL = float(sys.argv[1]) if len(sys.argv) > 1 else 100

sys.stdout.reconfigure(encoding="utf-8")  # team names have letters that Windows may not write to a file

response = requests.get(f"{API}/arb", headers={"X-Api-Key": KEY}, timeout=30)
response.raise_for_status()

for arb in response.json()["arbs"]:
    kickoff = datetime.fromtimestamp(arb["kickoff"] / 1000)
    # On a handicap the line is the home team's; 1x2 has none.
    market = arb["market"] if arb["line"] is None else f"{arb['market']} {arb['line']:g}"
    print(f"{kickoff:%d %b %H:%M}  {arb['home']} - {arb['away']}, {market}: {arb['payout']:.2f}%")
    for leg in arb["legs"]:
        print(f"    {leg['side']:5} {leg['odds']:6.2f} at {leg['feed']:12} stake {leg['stake'] * TOTAL:.2f}")
