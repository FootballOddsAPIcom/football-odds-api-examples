"""Posts every new arbitrage to a Discord channel. Runs until you stop it.

Make a webhook in Discord (channel settings > Integrations > Webhooks), then:

    DISCORD_WEBHOOK=https://discord.com/api/webhooks/... python discord_alerts.py
"""
import os
import time

import requests

API = "https://footballoddsapi.com/v1"
KEY = os.environ.get("FOOTBALLODDSAPI_KEY", "demo")
WEBHOOK = os.environ["DISCORD_WEBHOOK"]
EVERY = 60  # seconds: the demo key's answers change once a minute, a paid key's every second

seen = None  # the arbitrages already told of; those of the first answer are not posted

while True:
    try:
        response = requests.get(f"{API}/arb", headers={"X-Api-Key": KEY}, timeout=30)
        response.raise_for_status()
        arbs = {(arb["fixture_id"], arb["market"], arb["line"]): arb for arb in response.json()["arbs"]}
        if seen is None:
            seen = set(arbs)
            print(f"{len(seen)} arbitrages now, waiting for new ones")
        for key in arbs.keys() - seen:
            arb = arbs[key]
            market = arb["market"] if arb["line"] is None else f"{arb['market']} {arb['line']:g}"
            legs = "\n".join(f"{leg['side']} {leg['odds']:.2f} at {leg['feed']}, stake {leg['stake']:.1%}" for leg in arb["legs"])
            text = f"**{arb['home']} - {arb['away']}**, {market}: {arb['payout']:.2f}%\n{legs}"
            requests.post(WEBHOOK, json={"content": text}, timeout=30).raise_for_status()
            seen.add(key)
            time.sleep(1)  # Discord takes only a few messages at a time
    except requests.RequestException as error:
        print(error)  # tried again on the next round
    time.sleep(EVERY)
