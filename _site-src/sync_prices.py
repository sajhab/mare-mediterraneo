#!/usr/bin/env python3
"""Copies the prices from the admin page into the text for search engines and AI assistants.

    python3 _site-src/sync_prices.py

Reads the public "prices" setting from the database, keeps the lowest nightly price
of each apartment in prices.json and rebuilds the home pages and llms.txt if it changed.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PRICES = os.path.join(HERE, "prices.json")
SUITES = ["pietra", "cielo", "villa"]


def lowest(value):
    """Lowest amount in a price: a number, or a list or dict of numbers (e.g. one per season)."""
    if isinstance(value, dict):
        value = list(value.values())
    if isinstance(value, list):
        found = [n for n in (lowest(v) for v in value) if n]
        return min(found) if found else None
    try:
        return float(value) or None
    except (TypeError, ValueError):
        return None


def from_settings(p):
    out = {"price": {}, "cleaning": {}}
    for suite in SUITES:
        name = suite.capitalize()
        price, cleaning = lowest(p.get(suite)), lowest(p.get("cleaning" + name))
        if price is None or not 20 <= price <= 5000:
            sys.exit("Unexpected nightly price for %s: %r" % (suite, p.get(suite)))
        if cleaning is None or not 0 < cleaning <= 2000:
            sys.exit("Unexpected cleaning fee for %s: %r" % (suite, p.get("cleaning" + name)))
        # same rounding as the booking form
        price = int(price * (1 - (p.get("discount" + name) or 0) / 100) + 0.5)
        out["price"][suite], out["cleaning"][suite] = price, int(cleaning)
    return out


def fetch():
    # the address and the public key are the ones the home page itself uses
    with open(os.path.join(HERE, "home.html"), encoding="utf-8") as f:
        page = f.read()
    url = re.search(r"SB_URL:'([^']+)'", page).group(1)
    key = re.search(r"SB_KEY:'([^']+)'", page).group(1)
    req = urllib.request.Request(url + "/rest/v1/settings?key=eq.prices&select=value",
                                 headers={"apikey": key, "Authorization": "Bearer " + key})
    with urllib.request.urlopen(req, timeout=30) as r:
        rows = json.load(r)
    if not rows:
        sys.exit("The database returned no prices")
    return rows[0]["value"]


if __name__ == "__main__":
    new = from_settings(fetch())
    with open(PRICES, encoding="utf-8") as f:
        old = json.load(f)
    if new == old:
        print("Prices unchanged", new)
        sys.exit()
    with open(PRICES, "w", encoding="utf-8") as f:
        json.dump(new, f, indent=2)
        f.write("\n")
    subprocess.run([sys.executable, os.path.join(HERE, "build.py")], check=True)
    print("Prices updated", old, "->", new)
