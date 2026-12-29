#!/usr/bin/env python3
"""Builds the public home pages from _site-src/home.html.

    python3 _site-src/build.py

Writes index.html (English), it/index.html, de/index.html, fr/index.html and llms.txt.
Edit home.html or the facts below, never the generated pages.
In home.html every translated text is a run of <span data-lang="en|it|de|fr">; each
generated page keeps only its own language, so search engines and AI assistants
get one clean language per address.
"""
import html
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE = "https://maremediterraneo.com"
LANGS = ["en", "it", "de", "fr"]
NAMES = {"en": "English", "it": "Italiano", "de": "Deutsch", "fr": "Français"}
LOCALES = {"en": "en_GB", "it": "it_IT", "de": "de_DE", "fr": "fr_FR"}

# Lowest prices from the admin page. sync_prices.py refreshes this file every few
# hours (.github/workflows/sync-prices.yml), so do not edit the numbers by hand.
with open(os.path.join(HERE, "prices.json"), encoding="utf-8") as _f:
    _prices = json.load(_f)
PRICE, CLEANING, HIGHEST = _prices["price"], _prices["cleaning"], _prices["highest"]
DISCOUNT = _prices["websiteDiscount"]
# The minimum stay, or the lowest and highest of the year: "4" or "3–5"
MIN_LOW, MIN_HIGH = _prices["minStay"]
MIN_STAY = str(MIN_LOW) if MIN_LOW == MIN_HIGH else "%d–%d" % (MIN_LOW, MIN_HIGH)
MIN_VARIES = {"en": " depending on your arrival date,", "it": " a seconda della data di arrivo,",
              "de": " je nach Anreisedatum,", "fr": " selon la date d’arrivée,"} if MIN_LOW != MIN_HIGH else dict.fromkeys(LANGS, "")

# Torre Chianca village, from OpenStreetMap (not the exact house).
LAT, LON = 40.4629, 18.2022
PHONE = "+35699699184"
EMAIL = "hello@maremediterraneo.com"

META = {
    "en": ("Mare Mediterraneo: Holiday Apartments by the Sea near Lecce",
           "Two holiday apartments in Torre Chianca, Salento, 400 m from the beach and 25 minutes from Lecce. Garden, terrace, parking. From €{p} a night when you book direct."),
    "it": ("Mare Mediterraneo: case vacanza sul mare vicino a Lecce",
           "Due appartamenti a Torre Chianca, Salento, a 400 m dalla spiaggia e 25 minuti da Lecce. Giardino, terrazza, parcheggio. Da €{p} a notte prenotando direttamente."),
    "de": ("Mare Mediterraneo: Ferienwohnungen am Meer bei Lecce",
           "Zwei Ferienwohnungen in Torre Chianca, Salento, 400 m vom Strand und 25 Minuten von Lecce. Garten, Terrasse, Parkplatz. Ab €{p} pro Nacht bei Direktbuchung."),
    "fr": ("Mare Mediterraneo : appartements en bord de mer près de Lecce",
           "Deux appartements de vacances à Torre Chianca, Salento, à 400 m de la plage et 25 minutes de Lecce. Jardin, terrasse, parking. Dès €{p} la nuit en direct."),
}

# The floor goes beside the apartment names, because the house is called Mare Mediterraneo too
FLOORS = {"en": ("ground floor", "upstairs"), "it": ("piano terra", "primo piano"),
          "de": ("Erdgeschoss", "1. Stock"), "fr": ("rez-de-chaussée", "1er étage")}

FAQ_TITLE = {"en": "Questions guests ask", "it": "Domande frequenti", "de": "Häufige Fragen", "fr": "Questions fréquentes"}

FAQ = {
    "en": [
        ("Where is Mare Mediterraneo?", "In Torre Chianca, a seaside village in the municipality of Lecce, on the Adriatic coast of Salento in Puglia, southern Italy."),
        ("How far is the beach?", "Torre Chianca beach is 400 metres away, about a 5-minute walk."),
        ("How far are Lecce and the airports?", "By car, Lecce is about 25 minutes away, Brindisi airport about 45 minutes and Bari airport about 2 hours 15 minutes."),
        ("How many people can stay?", "The house has two apartments: Terra Mediterranea on the ground floor and Mare Mediterraneo upstairs. Each sleeps up to 4 guests in 2 bedrooms. Villa Completa is both apartments together and sleeps up to 8 guests in 4 bedrooms."),
        ("How much does it cost?", "Terra Mediterranea (ground floor) starts at €{pietra} a night, Mare Mediterraneo (upstairs) at €{cielo} and Villa Completa at €{villa}. A one-time cleaning fee of €{c_pietra} per apartment, or €{c_villa} for the villa, is added. The booking form shows the current price for your dates."),
        ("What is the minimum stay?", "{min} nights,{varies} for each apartment and for the whole villa."),
        ("Is parking available?", "Yes, Terra Mediterranea, the ground-floor apartment, has private parking, also when you book the whole villa. The upstairs apartment, Mare Mediterraneo, has no parking of its own. A car is the easiest way to reach the beaches and towns of Salento."),
        ("Are pets allowed?", "No, pets are not accepted in either apartment."),
        ("What is the cancellation policy?", "From October to May you get a full refund if you cancel at least 14 days before arrival. From June to September it is at least 30 days."),
        ("How do I book?", "Choose your apartment and dates on this page and pay securely by card through Stripe. Booking direct means no platform fees."),
    ],
    "it": [
        ("Dove si trova Mare Mediterraneo?", "A Torre Chianca, località di mare nel comune di Lecce, sulla costa adriatica del Salento, in Puglia."),
        ("Quanto dista la spiaggia?", "La spiaggia di Torre Chianca è a 400 metri, circa 5 minuti a piedi."),
        ("Quanto distano Lecce e gli aeroporti?", "In auto Lecce è a circa 25 minuti, l’aeroporto di Brindisi a circa 45 minuti e quello di Bari a circa 2 ore e 15 minuti."),
        ("Quante persone possono soggiornare?", "La casa ha due appartamenti: Terra Mediterranea al piano terra e Mare Mediterraneo al primo piano. Ciascuno ospita fino a 4 persone in 2 camere. Villa Completa unisce i due appartamenti e ospita fino a 8 persone in 4 camere."),
        ("Quanto costa?", "Terra Mediterranea (piano terra) parte da €{pietra} a notte, Mare Mediterraneo (primo piano) da €{cielo} e Villa Completa da €{villa}. Si aggiungono le pulizie una tantum: €{c_pietra} per appartamento o €{c_villa} per la villa. Il modulo di prenotazione mostra il prezzo attuale per le tue date."),
        ("Qual è il soggiorno minimo?", "{min} notti,{varies} sia per i singoli appartamenti sia per l’intera villa."),
        ("C’è il parcheggio?", "Sì, Terra Mediterranea, l’appartamento al piano terra, ha un parcheggio privato, incluso anche se prenoti l’intera villa. L’appartamento al primo piano, Mare Mediterraneo, non ha un parcheggio proprio. L’auto è il modo più comodo per raggiungere spiagge e città del Salento."),
        ("Sono ammessi animali?", "No, gli animali non sono ammessi in nessuno dei due appartamenti."),
        ("Quali sono le condizioni di cancellazione?", "Da ottobre a maggio il rimborso è completo se cancelli almeno 14 giorni prima dell’arrivo. Da giugno a settembre almeno 30 giorni prima."),
        ("Come si prenota?", "Scegli appartamento e date in questa pagina e paga in sicurezza con carta tramite Stripe. Prenotando direttamente non ci sono commissioni di piattaforma."),
    ],
    "de": [
        ("Wo liegt Mare Mediterraneo?", "In Torre Chianca, einem Küstenort in der Gemeinde Lecce, an der Adriaküste des Salento in Apulien, Süditalien."),
        ("Wie weit ist es zum Strand?", "Der Strand von Torre Chianca ist 400 Meter entfernt, etwa 5 Minuten zu Fuß."),
        ("Wie weit sind Lecce und die Flughäfen entfernt?", "Mit dem Auto sind es nach Lecce etwa 25 Minuten, zum Flughafen Brindisi etwa 45 Minuten und zum Flughafen Bari etwa 2 Stunden und 15 Minuten."),
        ("Wie viele Personen können übernachten?", "Das Haus hat zwei Apartments: Terra Mediterranea im Erdgeschoss und Mare Mediterraneo im ersten Stock. Jedes bietet Platz für bis zu 4 Gäste in 2 Schlafzimmern. Villa Completa umfasst beide Apartments für bis zu 8 Gäste in 4 Schlafzimmern."),
        ("Was kostet der Aufenthalt?", "Terra Mediterranea (Erdgeschoss) gibt es ab €{pietra} pro Nacht, Mare Mediterraneo (1. Stock) ab €{cielo} und Villa Completa ab €{villa}. Hinzu kommt eine einmalige Reinigungsgebühr von €{c_pietra} pro Apartment oder €{c_villa} für die Villa. Das Buchungsformular zeigt den aktuellen Preis für Ihre Daten."),
        ("Wie lange ist der Mindestaufenthalt?", "{min} Nächte,{varies} für jedes Apartment und für die ganze Villa."),
        ("Gibt es Parkplätze?", "Ja, Terra Mediterranea, das Apartment im Erdgeschoss, hat einen eigenen Parkplatz, auch wenn Sie die ganze Villa buchen. Das Apartment im ersten Stock, Mare Mediterraneo, hat keinen eigenen Parkplatz. Mit dem Auto erreichen Sie die Strände und Städte des Salento am einfachsten."),
        ("Sind Haustiere erlaubt?", "Nein, Haustiere sind in beiden Apartments nicht erlaubt."),
        ("Wie sind die Stornobedingungen?", "Von Oktober bis Mai erhalten Sie bei Stornierung bis 14 Tage vor Anreise den vollen Betrag zurück, von Juni bis September bis 30 Tage vor Anreise."),
        ("Wie buche ich?", "Wählen Sie auf dieser Seite Apartment und Termine und zahlen Sie sicher per Karte über Stripe. Bei Direktbuchung fallen keine Plattformgebühren an."),
    ],
    "fr": [
        ("Où se trouve Mare Mediterraneo ?", "À Torre Chianca, village balnéaire de la commune de Lecce, sur la côte adriatique du Salento, dans les Pouilles, en Italie du Sud."),
        ("À quelle distance est la plage ?", "La plage de Torre Chianca est à 400 mètres, soit environ 5 minutes à pied."),
        ("À quelle distance sont Lecce et les aéroports ?", "En voiture, Lecce est à environ 25 minutes, l’aéroport de Brindisi à environ 45 minutes et celui de Bari à environ 2 h 15."),
        ("Combien de personnes peuvent séjourner ?", "La maison compte deux appartements : Terra Mediterranea au rez-de-chaussée et Mare Mediterraneo au premier étage. Chacun accueille jusqu’à 4 personnes dans 2 chambres. Villa Completa réunit les deux appartements et accueille jusqu’à 8 personnes dans 4 chambres."),
        ("Combien coûte un séjour ?", "Terra Mediterranea (rez-de-chaussée) est proposé dès €{pietra} la nuit, Mare Mediterraneo (1er étage) dès €{cielo} et Villa Completa dès €{villa}. S’ajoutent des frais de ménage uniques de €{c_pietra} par appartement ou €{c_villa} pour la villa. Le formulaire affiche le prix actuel pour vos dates."),
        ("Quelle est la durée minimale du séjour ?", "{min} nuits,{varies} pour chaque appartement comme pour la villa entière."),
        ("Y a-t-il un parking ?", "Oui, Terra Mediterranea, l’appartement du rez-de-chaussée, dispose d’un parking privé, aussi si vous réservez toute la villa. L’appartement du premier étage, Mare Mediterraneo, n’a pas de parking privé. La voiture est le moyen le plus simple de rejoindre les plages et les villes du Salento."),
        ("Les animaux sont-ils acceptés ?", "Non, les animaux ne sont acceptés dans aucun des deux appartements."),
        ("Quelles sont les conditions d’annulation ?", "D’octobre à mai, vous êtes remboursé intégralement en annulant au moins 14 jours avant l’arrivée. De juin à septembre, au moins 30 jours avant."),
        ("Comment réserver ?", "Choisissez votre appartement et vos dates sur cette page et payez par carte en toute sécurité via Stripe. En réservant en direct, vous ne payez pas de frais de plateforme."),
    ],
}


def url(lang):
    return SITE + ("/" if lang == "en" else "/%s/" % lang)


def faq(lang):
    vals = dict(PRICE, c_pietra=CLEANING["pietra"], c_villa=CLEANING["villa"], min=MIN_STAY, varies=MIN_VARIES[lang])
    return [(q, a.format(**vals)) for q, a in FAQ[lang]]


def seo(lang):
    title, desc = META[lang]
    desc = desc.format(p=min(PRICE.values()))
    t, d = html.escape(title), html.escape(desc)
    out = ["<title>%s</title>" % t,
           '<meta name="description" content="%s">' % d,
           '<meta name="robots" content="index, follow, max-image-preview:large">',
           '<link rel="canonical" href="%s">' % url(lang)]
    out += ['<link rel="alternate" hreflang="%s" href="%s">' % (l, url(l)) for l in LANGS]
    out += ['<link rel="alternate" hreflang="x-default" href="%s">' % url("en"),
            '<meta property="og:type" content="website">',
            '<meta property="og:url" content="%s">' % url(lang),
            '<meta property="og:title" content="%s">' % t,
            '<meta property="og:description" content="%s">' % d,
            '<meta property="og:image" content="%s/hero_new.jpeg">' % SITE,
            '<meta property="og:site_name" content="Mare Mediterraneo">',
            '<meta property="og:locale" content="%s">' % LOCALES[lang],
            '<meta name="twitter:card" content="summary_large_image">']
    return "\n".join(out)


def jsonld(lang):
    def feats(names):
        return [{"@type": "LocationFeatureSpecification", "name": n, "value": True} for n in names]

    def unit(key, name, beds, baths, guests, names):
        return {"@type": "Apartment" if key != "villa" else "House", "@id": SITE + "/#" + key, "name": name,
                "numberOfBedrooms": beds, "numberOfBathroomsTotal": baths,
                "occupancy": {"@type": "QuantitativeValue", "maxValue": guests},
                "amenityFeature": feats(names)}

    data = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebSite", "@id": SITE + "/#website", "url": SITE + "/", "name": "Mare Mediterraneo", "inLanguage": LANGS},
        {"@type": "LodgingBusiness", "@id": SITE + "/#business", "name": "Mare Mediterraneo",
         "description": META[lang][1].format(p=min(PRICE.values())), "url": url(lang),
         "telephone": PHONE, "email": EMAIL,
         "address": {"@type": "PostalAddress", "addressLocality": "Torre Chianca, Lecce", "addressRegion": "Puglia",
                     "postalCode": "73100", "addressCountry": "IT"},
         "geo": {"@type": "GeoCoordinates", "latitude": LAT, "longitude": LON},
         "image": [SITE + "/" + f for f in ("img/sea.jpg", "img/house.jpg", "img/pietra-living.jpg", "img/pietra-garden.jpg", "img/cielo-kitchen.jpg", "img/cielo-terrace.jpg")],
         "priceRange": "€%d–€%d per night" % (min(PRICE.values()), HIGHEST),
         "currenciesAccepted": "EUR", "checkinTime": "15:00", "checkoutTime": "10:00", "petsAllowed": False,
         "amenityFeature": feats(["Private garden", "Terrace", "Parking", "Air conditioning", "WiFi", "Full kitchen",
                                  "Washing machine", "Outdoor shower", "Outdoor dining", "Sun beds"]),
         "containsPlace": [
             unit("pietra", "Terra Mediterranea", 2, 1, 4, ["Private garden", "Outdoor dining", "Sun beds", "Private parking"]),
             unit("cielo", "Mare Mediterraneo, upstairs apartment", 2, 1, 4, ["Large private terrace", "Terrace furniture"]),
             unit("villa", "Villa Completa", 4, 2, 8, ["Private garden", "Terrace", "Parking", "Two kitchens"])]},
        {"@type": "FAQPage", "@id": url(lang) + "#faq", "inLanguage": lang, "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq(lang)]},
    ]}
    return '<script type="application/ld+json">\n%s\n</script>' % json.dumps(data, ensure_ascii=False, indent=1)


def faq_html(lang):
    items = "\n".join('    <div class="faq-item"><h3>%s</h3><p>%s</p></div>' % (html.escape(q), html.escape(a)) for q, a in faq(lang))
    return '<!-- FAQ -->\n<section id="faq">\n  <h2 class="sec-title">%s</h2>\n  <div class="faq-list">\n%s\n  </div>\n</section>' % (FAQ_TITLE[lang], items)


def redirect(lang):
    """?lang=xx keeps working. The English page also honours a saved or browser language."""
    return """<script>
(function(){
  var q=new URLSearchParams(location.search).get('lang'),all=['en','it','de','fr'],want=all.indexOf(q)>=0?q:null,here=window.PAGE_LANG;
  try{
    if(want)localStorage.setItem('mm_lang_chosen',want);
    else if(here==='en')want=localStorage.getItem('mm_lang_chosen')||(navigator.language||'').slice(0,2);
  }catch(e){}
  if(want&&want!==here&&all.indexOf(want)>=0)location.replace((want==='en'?'/':'/'+want+'/')+location.search+location.hash);
})();
</script>"""


def lang_links(lang):
    return "\n".join(
        '  <a class="lang-btn%s" href="%s" hreflang="%s" lang="%s" aria-label="%s"%s onclick="try{localStorage.setItem(\'mm_lang_chosen\',\'%s\')}catch(e){}">%s</a>'
        % (" active" if l == lang else "", "/" if l == "en" else "/%s/" % l, l, l, NAMES[l],
           ' aria-current="page"' if l == lang else "", l, l.upper()) for l in LANGS)


def only(page, lang):
    """Drop the other languages' spans; keep this one as a plain span."""
    tag = re.compile(r'<span data-lang="(\w\w)"[^>]*>')
    out, pos = [], 0
    while True:
        m = tag.search(page, pos)
        if not m:
            return "".join(out) + page[pos:]
        out.append(page[pos:m.start()])
        depth, i = 1, m.end()
        while depth:
            n = re.compile(r"<span\b|</span>").search(page, i)
            depth += 1 if n.group(0) != "</span>" else -1
            i = n.end()
        if m.group(1) == lang:
            out.append("<span>" + page[m.end():i])
        pos = i
        if m.group(1) != lang:
            pos += len(re.match(r"[ \t]*(\n[ \t]*(?=<span data-lang))?", page[pos:]).group(0))


def build(lang, src):
    page = only(src, lang)
    for token, value in (("SEO", seo(lang)), ("JSONLD", jsonld(lang)), ("LANGLINKS", lang_links(lang)),
                         ("FAQ", faq_html(lang)), ("REDIRECT", redirect(lang))):
        assert page.count("<!--@%s@-->" % token) == 1, token
        page = page.replace("<!--@%s@-->" % token, value)
    page = page.replace("@DOWN@", FLOORS[lang][0]).replace("@UP@", FLOORS[lang][1])
    page = page.replace("@LANG@", lang).replace('<html lang="en">', '<html lang="%s">' % lang)
    for key in PRICE:
        page = page.replace("@P_%s@" % key, str(PRICE[key])).replace("@C_%s@" % key, str(CLEANING[key]))
    # <base href="/"> makes photos resolve from /it/ etc., so in-page links need the page's own path
    page = page.replace('href="#', 'href="%s#' % ("/" if lang == "en" else "/%s/" % lang))
    page = page.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Generated by _site-src/build.py. Edit _site-src/home.html, not this file. -->", 1)
    page = page.replace("@DISCOUNT@", str(DISCOUNT)).replace("@DISCOUNT_HIDDEN@", "" if DISCOUNT else " hidden")
    page = page.replace("@MIN@", MIN_STAY).replace("@MIN_HIDDEN@", "" if MIN_LOW != MIN_HIGH else " hidden")
    assert "@UP@" not in page and "@DOWN@" not in page
    assert "@DISCOUNT" not in page and "@MIN" not in page and "@P_" not in page and "@C_" not in page and "<!--@" not in page
    path = os.path.join(ROOT, "index.html" if lang == "en" else os.path.join(lang, "index.html"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(page)


def llms():
    lines = ["# Mare Mediterraneo", "", "> " + META["en"][1].format(p=min(PRICE.values())), "", "## Facts", ""]
    lines += ["- %s %s" % (q, a) for q, a in faq("en")]
    lines += ["- Check-in from 15:00, check-out by 10:00.", "- Contact: %s, WhatsApp %s" % (EMAIL, PHONE), "", "## Pages", ""]
    lines += ["- [Home, %s](%s)" % (NAMES[l], url(l)) for l in LANGS]
    lines += ["- [Salento travel guide](%s/blog/)" % SITE, ""]
    with open(os.path.join(ROOT, "llms.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    with open(os.path.join(HERE, "home.html"), encoding="utf-8") as f:
        source = f.read()
    for code in LANGS:
        build(code, source)
    llms()
    print("Built", ", ".join(url(l) for l in LANGS), "and llms.txt")
