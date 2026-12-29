#!/usr/bin/env python3
"""Copies the prices from the admin page into the text for search engines and AI assistants.

    python3 _site-src/sync_prices.py

Reads the public "prices" setting from the database, keeps the lowest nightly price
of each apartment, the highest of all and the range of minimum nights in prices.json, and rebuilds the home pages and llms.txt if it changed.
"""
import calendar
import json
import os
import re
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PRICES = os.path.join(HERE, "prices.json")
SUITES = ["pietra", "cielo", "villa"]


def amount(value):
    try:
        return float(value) or None
    except (TypeError, ValueError):
        return None


def covers(season, day):
    """Same rule as covers() in prices.js: both days included, every year, may run over New Year."""
    start, end = season.get("from") or "", season.get("to") or ""
    if not (re.fullmatch(r"\d\d-\d\d", start) and re.fullmatch(r"\d\d-\d\d", end)):
        return False
    end = "02-29" if end == "02-28" else end
    return start <= day <= end if start <= end else day >= start or day <= end


def open_days(p):
    """The season of each day of a year that can be booked, {} where no season applies."""
    seasons = p.get("seasons") or []
    out = []
    for month in range(1, 13):
        for d in range(1, calendar.monthrange(2028, month)[1] + 1):  # 2028 has a 29 February
            day = "%02d-%02d" % (month, d)
            season = next((s for s in seasons if covers(s, day)), {})
            if season.get("closed") is not True:
                out.append(season)
    return out


def year_prices(p, suite):
    """The nightly Airbnb price on each open day of a year, before any discount."""
    return [amount(s.get(suite)) or amount(p.get(suite)) for s in open_days(p)]


def min_stays(p):
    """The lowest and highest minimum stay of the year, as minStayRange() in prices.js."""
    nights = [int(amount(s.get("minStay")) or amount(p.get("minStay")) or 4) for s in open_days(p)]
    return [min(nights), max(nights)] if nights else [4, 4]


def from_settings(p):
    web = amount(p.get("websiteDiscount")) or 0
    if not 0 <= web <= 50:
        sys.exit("Unexpected website discount: %r" % p.get("websiteDiscount"))
    out = {"price": {}, "cleaning": {}, "highest": 0, "websiteDiscount": int(web), "minStay": min_stays(p)}
    if not 1 <= out["minStay"][0] <= out["minStay"][1] <= 30:
        sys.exit("Unexpected minimum stay: %r" % out["minStay"])
    for suite in SUITES:
        name = suite.capitalize()
        year, cleaning = year_prices(p, suite), amount(p.get("cleaning" + name))
        if not year or None in year or not 20 <= min(year) <= max(year) <= 5000:
            sys.exit("Unexpected nightly price for %s: %r" % (suite, sorted(set(year), key=str)))
        if cleaning is None or not 0 < cleaning <= 2000:
            sys.exit("Unexpected cleaning fee for %s: %r" % (suite, p.get("cleaning" + name)))
        # same rounding as less() in prices.js
        off = p.get("discount" + name) or 0
        low, high = (int(n * (100 - off) * (100 - web) / 10000 + 0.5) for n in (min(year), max(year)))
        out["price"][suite], out["cleaning"][suite] = low, int(cleaning)
        out["highest"] = max(out["highest"], high)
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
