// Works out what a stay costs. Used by the home page, the admin page and the server
// (supabase/functions/_shared/booking.ts), so all three always agree.
// _site-src/sync_prices.py repeats cheapest() and dearest() in Python for search engines.
//
// p is the "prices" setting: { pietra, cielo, villa, cleaningPietra, ..., minStay, seasons, websiteDiscount }.
// The prices in it are the ones on Airbnb. websiteDiscount is the percentage taken off every night
// for guests who book on the website; cleaning fees stay as they are.
// Each season is { name, from: 'MM-DD', to: 'MM-DD', pietra, cielo, villa }. It includes both
// days, comes back every year and may run over New Year. Nights outside every season cost
// the standard price. A night belongs to the day it starts on.
// A season with closed: true has no prices, and its nights can't be booked.
// minStay is the fewest nights a guest can book. A season can have its own; the season of the
// arrival day decides for the whole stay.
(function (root) {
  var MONTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  function validDay(d) {
    var m = /^(\d\d)-(\d\d)$/.exec(d);
    return !!m && m[1] >= 1 && m[1] <= 12 && m[2] >= 1 && m[2] <= MONTHS[m[1] - 1];
  }

  function covers(season, day) {
    if (!season || !validDay(season.from) || !validDay(season.to)) return false;
    // a season that ends on 28 February also covers the 29th
    var from = season.from, to = season.to === '02-28' ? '02-29' : season.to;
    return from <= to ? day >= from && day <= to : day >= from || day <= to;
  }

  function seasonOf(p, day) {
    var list = Array.isArray(p.seasons) ? p.seasons : [];
    for (var i = 0; i < list.length; i++) if (covers(list[i], day)) return list[i];
    return null;
  }

  function cap(suite) { return suite[0].toUpperCase() + suite.slice(1); }

  function discount(p, suite) {
    return Math.min(Math.max(Number(p['discount' + cap(suite)]) || 0, 0), 100);
  }

  function websiteDiscount(p) {
    return Math.min(Math.max(Number(p.websiteDiscount) || 0, 0), 100);
  }

  // Takes percentages off a price, to the nearest euro. Multiplying first keeps halves exact.
  function less(price, off, web) {
    return off || web ? Math.round(price * (100 - off) * (100 - web) / 10000) : price;
  }

  // One night on day 'MM-DD'. price is what the guest pays on the website, list is the website
  // price before an extra suite discount, airbnb is the price typed in the admin page.
  function nightly(p, suite, day) {
    var season = seasonOf(p, day);
    var airbnb = (season && Number(season[suite])) || Number(p[suite]);
    var web = websiteDiscount(p);
    return { closed: !!season && season.closed === true, airbnb: airbnb, list: less(airbnb, 0, web), price: less(airbnb, discount(p, suite), web) };
  }

  // The fewest nights for a stay that starts on this date ('YYYY-MM-DD') or day ('MM-DD').
  // Closed days answer 1, so the guest hears that the house is closed instead.
  function minStay(p, date) {
    var season = seasonOf(p, date.slice(-5));
    if (season && season.closed === true) return 1;
    return (season && Number(season.minStay)) || Number(p.minStay) || 4;
  }

  // The lowest and highest minimum of the year, closed days left out.
  function minStayRange(p) {
    var open = days().filter(function (d) { return !nightly(p, 'pietra', d).closed; });
    var all = (open.length ? open : ['01-01']).map(function (d) { return minStay(p, d); });
    return [Math.min.apply(null, all), Math.max.apply(null, all)];
  }

  // The whole stay. parts groups nights in a row that cost the same.
  function quote(p, suite, checkin, checkout) {
    var parts = [], nights = 0, nightsTotal = 0, closed = null;
    var end = Date.parse(checkout + 'T00:00:00Z');
    for (var t = Date.parse(checkin + 'T00:00:00Z'); t < end; t += 86400000) {
      var day = new Date(t).toISOString().slice(5, 10), n = nightly(p, suite, day);
      if (n.closed && !closed) closed = seasonOf(p, day);
      var last = parts[parts.length - 1];
      if (last && last.price === n.price && last.list === n.list) last.nights++;
      else parts.push({ list: n.list, price: n.price, nights: 1 });
      nights++;
      nightsTotal += n.price;
    }
    var cleaning = Number(p['cleaning' + cap(suite)]);
    // closed is the closed season the stay touches, or null
    return { nights: nights, closed: closed, parts: parts, nightsTotal: nightsTotal, cleaning: cleaning, total: nightsTotal + cleaning };
  }

  // Every day of a year, as 'MM-DD'.
  function days() {
    var out = [];
    MONTHS.forEach(function (count, m) {
      for (var d = 1; d <= count; d++) out.push(('0' + (m + 1)).slice(-2) + '-' + ('0' + d).slice(-2));
    });
    return out;
  }

  // The lowest nightly price of the year. The standard price only counts if some day uses it,
  // and closed days don't count.
  function cheapest(p, suite) {
    var all = days().map(function (d) { return nightly(p, suite, d); });
    var open = all.filter(function (n) { return !n.closed; });
    return (open.length ? open : all)
      .reduce(function (a, b) { return b.price < a.price ? b : a; });
  }

  // Runs of days outside every season, as [from, to] pairs. Empty if the year is covered.
  function gaps(p) {
    var out = [];
    days().forEach(function (d, i, all) {
      if (seasonOf(p, d)) return;
      var last = out[out.length - 1];
      if (last && last[1] === all[i - 1]) last[1] = d;
      else out.push([d, d]);
    });
    if (out.length > 1 && out[0][0] === '01-01' && out[out.length - 1][1] === '12-31') {
      out[0][0] = out.pop()[0];
    }
    return out;
  }

  // The first two seasons that share a day, or null.
  function overlap(seasons) {
    var all = days();
    for (var i = 0; i < all.length; i++) {
      var hit = seasons.filter(function (s) { return covers(s, all[i]); });
      if (hit.length > 1) return [hit[0], hit[1]];
    }
    return null;
  }

  root.MarePrices = {
    quote: quote, cheapest: cheapest, nightly: nightly, discount: discount, less: less,
    minStay: minStay, minStayRange: minStayRange, gaps: gaps, overlap: overlap, validDay: validDay
  };
})(globalThis);
