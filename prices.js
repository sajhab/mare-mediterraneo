// Works out what a stay costs. Used by the home page, the admin page and the server
// (supabase/functions/_shared/booking.ts), so all three always agree.
// _site-src/sync_prices.py repeats cheapest() and dearest() in Python for search engines.
//
// p is the "prices" setting: { pietra, cielo, villa, cleaningPietra, ..., minStay, seasons }.
// Each season is { name, from: 'MM-DD', to: 'MM-DD', pietra, cielo, villa }. It includes both
// days, comes back every year and may run over New Year. Nights outside every season cost
// the standard price. A night belongs to the day it starts on.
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

  // One night on day 'MM-DD': list is before the suite discount, price is what the guest pays.
  function nightly(p, suite, day) {
    var season = seasonOf(p, day);
    var list = (season && Number(season[suite])) || Number(p[suite]);
    var off = discount(p, suite);
    return { list: list, price: off > 0 ? Math.round(list * (1 - off / 100)) : list };
  }

  // The whole stay. parts groups nights in a row that cost the same.
  function quote(p, suite, checkin, checkout) {
    var parts = [], nights = 0, nightsTotal = 0;
    var end = Date.parse(checkout + 'T00:00:00Z');
    for (var t = Date.parse(checkin + 'T00:00:00Z'); t < end; t += 86400000) {
      var n = nightly(p, suite, new Date(t).toISOString().slice(5, 10));
      var last = parts[parts.length - 1];
      if (last && last.price === n.price && last.list === n.list) last.nights++;
      else parts.push({ list: n.list, price: n.price, nights: 1 });
      nights++;
      nightsTotal += n.price;
    }
    var cleaning = Number(p['cleaning' + cap(suite)]);
    return { nights: nights, parts: parts, nightsTotal: nightsTotal, cleaning: cleaning, total: nightsTotal + cleaning };
  }

  // Every day of a year, as 'MM-DD'.
  function days() {
    var out = [];
    MONTHS.forEach(function (count, m) {
      for (var d = 1; d <= count; d++) out.push(('0' + (m + 1)).slice(-2) + '-' + ('0' + d).slice(-2));
    });
    return out;
  }

  // The lowest nightly price of the year. The standard price only counts if some day uses it.
  function cheapest(p, suite) {
    return days().map(function (d) { return nightly(p, suite, d); })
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
    quote: quote, cheapest: cheapest, nightly: nightly, discount: discount,
    gaps: gaps, overlap: overlap, validDay: validDay
  };
})(globalThis);
