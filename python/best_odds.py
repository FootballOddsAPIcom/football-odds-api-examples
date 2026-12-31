"""The best home, draw and away odds of every upcoming match, and who has them, as a CSV file.

    python best_odds.py    writes best_odds.csv
"""
import csv
import os
from datetime import datetime

import requests

API = "https://footballoddsapi.com/v1"
KEY = os.environ.get("FOOTBALLODDSAPI_KEY", "demo")

response = requests.get(f"{API}/odds", headers={"X-Api-Key": KEY}, timeout=30)
response.raise_for_status()  # a 429 says to wait: all matches can be asked for once a minute

rows = []
for fixture in response.json()["fixtures"]:
    if fixture["status"] != "prematch":
        continue
    row = [datetime.fromtimestamp(fixture["kickoff"] / 1000).strftime("%Y-%m-%d %H:%M"),
           fixture["league"], fixture["home"], fixture["away"]]
    for side in range(3):  # home, draw, away
        prices = [(odds["1x2"][side], feed) for feed, odds in fixture["odds"].items()
                  if odds.get("1x2") and odds["1x2"][side]]
        row += max(prices, default=("", ""))
    rows.append(row)

with open("best_odds.csv", "w", newline="", encoding="utf-8-sig") as file:
    writer = csv.writer(file)
    writer.writerow(["kickoff", "league", "home", "away", "home odds", "at", "draw odds", "at", "away odds", "at"])
    writer.writerows(sorted(rows, key=lambda row: row[0]))
print(f"{len(rows)} matches written to best_odds.csv")
