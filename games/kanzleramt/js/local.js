/* Kanzleramt – Orte, Dienstsitze und Probleme vor Ort */
(function (K) {
const D = K.D, H = K.H, clamp = K.clamp;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function wpick(arr, w) { const ws = arr.map(w); let s = ws.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < arr.length; i++) { s -= ws[i]; if (s <= 0) return arr[i]; } return arr[arr.length - 1]; }

/* Projektion: flächentreu (Lambert), Mittelpunkt 10° O / 52° N, Einheit km */
const L0 = 10 * Math.PI / 180, P0 = 52 * Math.PI / 180;
K.proj = (lon, lat) => {
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180;
  const k = Math.sqrt(2 / (1 + Math.sin(P0) * Math.sin(p) + Math.cos(P0) * Math.cos(p) * Math.cos(l - L0)));
  return [6371 * k * Math.cos(p) * Math.sin(l - L0), -6371 * k * (Math.cos(P0) * Math.sin(p) - Math.sin(P0) * Math.cos(p) * Math.cos(l - L0))];
};

/* Dienstsitze. Lage ungefähr. Sechs Ministerien haben ihren ersten Dienstsitz in Bonn. */
K.SITZE = [
  { id: 'kanzleramt', n: 'Bundeskanzleramt', k: 'bund', g: [13.3694, 52.5203] },
  { id: 'bundestag', n: 'Reichstagsgebäude, Deutscher Bundestag', k: 'parl', g: [13.3762, 52.5186] },
  { id: 'bundesrat', n: 'Bundesrat, Leipziger Straße', k: 'parl', g: [13.3818, 52.5093] },
  { id: 'bellevue', n: 'Schloss Bellevue, Bundespräsident', k: 'bp', g: [13.3534, 52.5175] },
  { id: 'm_aus', mini: 'aus', n: 'Auswärtiges Amt', g: [13.3993, 52.5149] },
  { id: 'm_fin', mini: 'fin', n: 'Bundesministerium der Finanzen', g: [13.3834, 52.5076] },
  { id: 'm_inn', mini: 'inn', n: 'Bundesministerium des Innern', g: [13.3647, 52.5232] },
  { id: 'm_just', mini: 'just', n: 'Bundesministerium der Justiz', g: [13.3930, 52.5115] },
  { id: 'm_wirt', mini: 'wirt', n: 'Bundesministerium für Wirtschaft und Energie', g: [13.3727, 52.5302] },
  { id: 'm_arb', mini: 'arb', n: 'Bundesministerium für Arbeit und Soziales', g: [13.3824, 52.5131] },
  { id: 'm_vert', mini: 'vert', n: 'Bundesministerium der Verteidigung, Bendlerblock', g: [13.3623, 52.5076], bonn: [7.0600, 50.7072] },
  { id: 'm_agr', mini: 'agr', n: 'Bundesministerium für Landwirtschaft', g: [13.3840, 52.5118], bonn: [7.0778, 50.7215] },
  { id: 'm_bil', mini: 'bil', n: 'Bundesministerium für Bildung und Familie', g: [13.3880, 52.5150] },
  { id: 'm_ges', mini: 'ges', n: 'Bundesministerium für Gesundheit', g: [13.3897, 52.5101], bonn: [7.0870, 50.7180] },
  { id: 'm_verk', mini: 'verk', n: 'Bundesministerium für Verkehr', g: [13.3776, 52.5303], bonn: [7.1265, 50.7170] },
  { id: 'm_umw', mini: 'umw', n: 'Bundesministerium für Umwelt', g: [13.3790, 52.5060], bonn: [7.1275, 50.7186] },
  { id: 'm_bau', mini: 'bau', n: 'Bundesministerium für Bauen und Wohnen', g: [13.3920, 52.5103] },
  { id: 'm_dig', mini: 'dig', n: 'Bundesministerium für Digitales', g: [13.3712, 52.5262] },
  { id: 'm_ent', mini: 'ent', n: 'Bundesministerium für Entwicklung', g: [13.3779, 52.5045], bonn: [7.1180, 50.7200] },
  { id: 'm_for', mini: 'for', n: 'Bundesministerium für Forschung', g: [13.3787, 52.5216], bonn: [7.1430, 50.6990] },
  { id: 'bverfg', n: 'Bundesverfassungsgericht, Karlsruhe', k: 'gericht', g: [8.4019, 49.0115], ort: 1 },
  { id: 'ezb', n: 'Europäische Zentralbank, Frankfurt', k: 'bank', g: [8.7027, 50.1096], ort: 1 },
  { id: 'bbank', n: 'Deutsche Bundesbank, Frankfurt', k: 'bank', g: [8.6600, 50.1371], ort: 1 }
];
K.BONN_ERST = ['vert', 'agr', 'ges', 'umw', 'ent', 'for'];
K.HAUPTSTADT = { SH: 'Kiel', HH: 'Hamburg', NI: 'Hannover', HB: 'Bremen', NW: 'Düsseldorf', HE: 'Wiesbaden', RP: 'Mainz', BW: 'Stuttgart', BY: 'München', SL: 'Saarbrücken', BE: 'Berlin', BB: 'Potsdam', MV: 'Schwerin', SN: 'Dresden', ST: 'Magdeburg', TH: 'Erfurt' };
K.STAATEN_N = { GB: 'Vereinigtes Königreich', CH: 'Schweiz', NO: 'Norwegen', IS: 'Island', UA: 'Ukraine', BY: 'Belarus', RU: 'Russland', MD: 'Moldau', RS: 'Serbien', BA: 'Bosnien und Herzegowina', ME: 'Montenegro', AL: 'Albanien', MK: 'Nordmazedonien', XK: 'Kosovo', TR: 'Türkei', GE: 'Georgien', AM: 'Armenien', AZ: 'Aserbaidschan', KZ: 'Kasachstan', LI: 'Liechtenstein', AD: 'Andorra', MC: 'Monaco', SM: 'San Marino', VA: 'Vatikanstadt', MA: 'Marokko', DZ: 'Algerien', TN: 'Tunesien', LY: 'Libyen', EG: 'Ägypten', IL: 'Israel', PS: 'Palästinensische Gebiete', LB: 'Libanon', SY: 'Syrien', JO: 'Jordanien', IQ: 'Irak', IR: 'Iran', SA: 'Saudi-Arabien', FO: 'Färöer', AX: 'Åland', GG: 'Guernsey', JE: 'Jersey', IM: 'Isle of Man' };
K.KANDIDAT = ['UA', 'MD', 'RS', 'BA', 'ME', 'AL', 'MK', 'GE', 'TR'];

/* Probleme in Kreisen und Städten.
   f: Filter (t: S Stadt / L Landkreis, ost, l: Länder, min: Mindesteinwohner, mon: Monate)
   o: Optionen. k: bund (Geld), slot (Termin heute), land (Land in der Pflicht), mini (Ministerium), nix
   p: Erfolgschance, c: Kosten Mrd. € einmalig, lm: Stimmung im Kreis bei Erfolg, fx: bundesweite Wirkung */
K.PROBS = [
  { id: 'klinik', n: 'Krankenhaus in {o} vor dem Aus', w: 1.2, f: { t: 'L' }, mini: 'ges', z: 'Land plant, Bund und Kassen finanzieren', sev: [1, 2], dur: 24,
    d: 'Der Träger meldet Insolvenz an. Ohne Hilfe schließt die Notaufnahme, der nächste Kreißsaal wäre 45 Minuten entfernt.',
    o: [{ t: 'Geld aus dem Krankenhaus-Transformationsfonds', k: 'bund', c: .12, p: .9, lm: 7, fx: { iss: { gesund: .6 } } },
        { t: 'Besuch vor Ort, Gespräch mit Belegschaft', k: 'slot', p: .55, lm: 5, fx: { pop: .2 } },
        { t: 'Das Land ist für die Krankenhausplanung zuständig', k: 'land', p: .45, lm: -1 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { gesund: -.6 }, grp: { ren: -.4 } }, escN: 'Notaufnahme in {o} schließt: Patienten müssen weite Wege fahren' },
  { id: 'bruecke', n: 'Autobahnbrücke bei {o} gesperrt', w: .9, mini: 'verk', z: 'Bund (Autobahn GmbH)', sev: [1, 2], dur: 30,
    d: 'Risse im Spannbeton. Lkw müssen durch die Ortskerne, Pendler stehen täglich im Stau, die Betriebe im Gewerbegebiet klagen.',
    o: [{ t: 'Ersatzneubau mit Vorrang aus dem Sondervermögen', k: 'bund', c: .35, p: .95, lm: 6, fx: { iss: { staat: .6 } } },
        { t: 'Behelfsbrücke und Umleitung finanzieren', k: 'bund', c: .05, p: .7, lm: 3 },
        { t: 'Das Verkehrsministerium soll Druck machen', k: 'mini', p: .5, lm: 3 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { staat: -.6, wirt: -.3 } }, escN: 'Brücke bei {o}: Sperrung dauert Jahre, Region abgehängt' },
  { id: 'werk', n: 'Zulieferer in {o} streicht {n} Stellen', w: 1.1, f: { min: 60000 }, mini: 'wirt', z: 'Unternehmen, Bund kann Brücken bauen', sev: [1, 3], dur: 20, num: [250, 1800],
    d: 'Die Autoindustrie bestellt weniger, die Energiekosten sind hoch. Betriebsrat und IG ruft zur Kundgebung auf.',
    o: [{ t: 'Kurzarbeitergeld für die Branche verlängern', k: 'bund', c: .1, p: .7, lm: 5, fx: { grp: { arb: .4 } } },
        { t: 'Förderung für neue Produktion vor Ort', k: 'bund', c: .25, p: .55, lm: 7, fx: { iss: { wirt: .4 } } },
        { t: 'Gespräch mit Konzernspitze und Betriebsrat', k: 'slot', p: .4, lm: 5, fx: { pop: .2 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { wirt: -.6 }, grp: { arb: -.6 }, pk: { NB: .05 } }, escN: 'Werk in {o} macht dicht: {n} Arbeitsplätze verloren' },
  { id: 'unterkunft', n: '{o}: Unterkünfte für Geflüchtete voll', w: 1, mini: 'inn', z: 'Kommune und Land, Bund zahlt Pauschalen', sev: [1, 2], dur: 18,
    d: 'Die Turnhalle ist wieder belegt. Der Landrat schreibt einen Brandbrief und verlangt mehr Geld und weniger Zuweisungen.',
    o: [{ t: 'Flüchtlingspauschale des Bundes erhöhen', k: 'bund', c: .15, p: .9, lm: 4, fx: { iss: { migr: .3 } } },
        { t: 'Leere Bundesimmobilien bereitstellen', k: 'mini', p: .7, lm: 3 },
        { t: 'Das Land soll anders verteilen', k: 'land', p: .5, lm: 1 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { migr: -.7 }, pk: { NB: .08 } }, escN: 'Landrat in {k} schlägt Alarm: „Wir können nicht mehr“' },
  { id: 'wohnen', n: 'Mietenprotest in {o}', w: .9, f: { t: 'S', min: 150000 }, mini: 'bau', z: 'Länder und Kommunen, Bund fördert', sev: [1, 2], dur: 30,
    d: 'Zehntausende demonstrieren gegen Verdrängung. Die Angebotsmieten sind in fünf Jahren um ein Drittel gestiegen.',
    o: [{ t: 'Mehr Geld für sozialen Wohnungsbau in {k}', k: 'bund', c: .12, p: .85, lm: 4, fx: { iss: { wohnen: .6 } } },
        { t: 'Bundesgrundstücke für Wohnungsbau freigeben', k: 'mini', p: .6, lm: 3, fx: { iss: { wohnen: .3 } } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { wohnen: -.6 }, grp: { jun: -.4 } }, escN: '„Wohnen ist Menschenrecht“: Großdemo in {o}' },
  { id: 'bahn', n: 'Bahnstrecke nach {o} monatelang gesperrt', w: .8, f: { t: 'L' }, mini: 'verk', z: 'Bund (Deutsche Bahn)', sev: [1, 1], dur: 28,
    d: 'Generalsanierung, aber der Ersatzverkehr fällt ständig aus. Schüler und Pendler kommen nicht an.',
    o: [{ t: 'Zusätzlichen Ersatzverkehr finanzieren', k: 'bund', c: .03, p: .9, lm: 3 },
        { t: 'Bahnvorstand einbestellen', k: 'slot', p: .5, lm: 2, fx: { media: 1 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { staat: -.4 } }, escN: 'Pendler in {k} verzweifeln an der Bahn' },
  { id: 'funk', n: 'Funkloch: In {o} kein Netz und kein Glasfaser', w: .7, f: { t: 'L' }, mini: 'dig', z: 'Netzbetreiber, Bund fördert', sev: [1, 1], dur: 35,
    d: 'Betriebe wandern ab, die Feuerwehr wird per Sirene alarmiert. Der Bürgermeister lädt die Presse zum „Funklochfest“.',
    o: [{ t: 'Gigabit-Förderung für {k}', k: 'bund', c: .04, p: .85, lm: 3, fx: { iss: { staat: .3 } } },
        { t: 'Versorgungsauflage der Netzagentur durchsetzen', k: 'mini', p: .55, lm: 3 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { staat: -.3 } }, escN: 'Digitale Wüste {k}: Firma zieht weg' },
  { id: 'schule', n: 'Marode Schule in {o}: Turnhalle gesperrt', w: .8, mini: 'bil', z: 'Kommune und Land, Bund kann mitfinanzieren', sev: [1, 1], dur: 30,
    d: 'Asbest in der Decke, Schimmel in den Toiletten. Eltern sammeln Unterschriften.',
    o: [{ t: 'Geld aus dem Sondervermögen für Schulbau', k: 'bund', c: .03, p: .9, lm: 3, fx: { iss: { bildung: .3 } } },
        { t: 'Das Land ist zuständig', k: 'land', p: .5, lm: 0 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { bildung: -.4 }, grp: { ang: -.2 } }, escN: 'Eltern in {o} besetzen Rathaus wegen Schulruine' },
  { id: 'arzt', n: '{o}: Letzte Hausarztpraxis schließt', w: .7, f: { t: 'L' }, mini: 'ges', z: 'Kassenärztliche Vereinigung und Land', sev: [1, 1], dur: 30,
    d: 'Der Arzt geht mit 71 in Rente, niemand übernimmt. 4.000 Menschen stehen ohne Hausarzt da.',
    o: [{ t: 'Förderprogramm Landarzt und Medizinstudienplätze', k: 'bund', c: .02, p: .6, lm: 4, fx: { iss: { gesund: .2 } } },
        { t: 'Besuch in der Praxis', k: 'slot', p: .5, lm: 3, fx: { pop: .1 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { grp: { ren: -.3 } }, escN: 'Kein Hausarzt in {o}: Rentner fahren 40 Kilometer' },
  { id: 'pleite', n: 'Haushaltssperre in {o}: Schwimmbad und Bücherei zu', w: .8, mini: 'fin', z: 'Kommune, Land und Bund (Altschulden)', sev: [1, 2], dur: 30,
    d: 'Die Sozialausgaben steigen schneller als die Einnahmen. Die Stadt darf nur noch Pflichtaufgaben erfüllen.',
    o: [{ t: 'Altschuldenlösung des Bundes anbieten', k: 'bund', c: .25, p: .75, lm: 5, fx: { trust: 2 } },
        { t: 'Das Land soll seine Kommunen besser ausstatten', k: 'land', p: .45, lm: 1 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { grp: { ang: -.3 }, pk: { NB: .03 } }, escN: '{o} macht das Freibad dicht: Wut auf „die in Berlin“' },
  { id: 'bauern', n: 'Bauernprotest: Traktoren blockieren {o}', w: .6, f: { t: 'L' }, mini: 'agr', z: 'Bund (Agrarpolitik) und EU', sev: [1, 2], dur: 12,
    d: 'Hunderte Traktoren auf den Zufahrtsstraßen. Es geht um Dieselpreise, Auflagen und das Mercosur-Abkommen.',
    o: [{ t: 'Entlastungspaket für die Landwirtschaft', k: 'bund', c: .2, p: .75, lm: 4, fx: { grp: { mit: .3 } } },
        { t: 'Zum Bauerntag fahren und zuhören', k: 'slot', p: .55, lm: 3, fx: { rel: { p_bauer: 3 } } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { media: -1, pk: { NB: .04 } }, escN: 'Bauernproteste weiten sich aus: Autobahnauffahrten in {k} blockiert' },
  { id: 'wind', n: 'Streit um Windpark bei {o}', w: .6, f: { t: 'L' }, mini: 'wirt', z: 'Land, Kommune, Bundesrecht', sev: [1, 1], dur: 30,
    d: 'Eine Bürgerinitiative klagt gegen 14 neue Windräder. Der Gemeinderat ist gespalten.',
    o: [{ t: 'Gemeinden am Ertrag beteiligen (Bürgerstrom)', k: 'mini', p: .65, lm: 3, fx: { iss: { energie: .3, klima: .3 } } },
        { t: 'Abstände vergrößern', k: 'mini', p: .8, lm: 3, fx: { iss: { klima: -.6 } } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { energie: -.3 } }, escN: 'Windkraft-Streit in {o} vergiftet das Dorfklima' },
  { id: 'gewalt', n: 'Gewalttat in {o} löst Sicherheitsdebatte aus', w: .7, f: { min: 150000 }, mini: 'inn', z: 'Land (Polizei), Bund (Bundespolizei)', sev: [1, 2], dur: 10,
    d: 'Nach einem Messerangriff am Bahnhof fordern Anwohner mehr Polizei. Die NB ruft zur Kundgebung auf.',
    o: [{ t: 'Mehr Bundespolizei an Bahnhöfen in {o}', k: 'bund', c: .03, p: .85, lm: 3, fx: { iss: { sicher: .5 } } },
        { t: 'Vor Ort Blumen niederlegen und sprechen', k: 'slot', p: .7, lm: 3, fx: { pop: .3 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { sicher: -.7 }, pk: { NB: .08 } }, escN: 'Nach der Tat von {o}: „Die Regierung schweigt“' },
  { id: 'drohung', n: 'Bürgermeister in {o} tritt nach Drohungen zurück', w: .5, f: { ost: 1 }, mini: 'inn', z: 'Land und Bund', sev: [1, 2], dur: 14,
    d: 'Hassmails, ein zerstochener Reifen, ein Galgen vor dem Rathaus. Niemand will mehr kandidieren.',
    o: [{ t: 'Schutzprogramm für Kommunalpolitiker', k: 'bund', c: .02, p: .8, lm: 3, fx: { iss: { staat: .3 } } },
        { t: 'Besuch, Solidarität zeigen', k: 'slot', p: .7, lm: 4, fx: { pop: .2, media: 1 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { pk: { NB: .05 }, media: -1 }, escN: 'Kein Kandidat in {o}: Demokratie auf dem Rückzug' },
  { id: 'grenze', n: 'Grenzkontrollen: Stau bei {o}', w: .5, f: { l: ['SN', 'BY', 'BB', 'SL', 'RP', 'NW', 'BW', 'MV'] }, mini: 'inn', z: 'Bund (Bundespolizei)', sev: [1, 1], dur: 14,
    d: 'Kilometerlange Staus, Pendler aus dem Nachbarland kommen zu spät, Händler klagen über Umsatzeinbruch.',
    o: [{ t: 'Kontrollen auf Stichproben umstellen', k: 'mini', p: .8, lm: 4, fx: { iss: { migr: -.4 } } },
        { t: 'Mehr Personal für schnellere Abfertigung', k: 'bund', c: .02, p: .7, lm: 2 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { wirt: -.2 } }, escN: 'Grenzstau bei {o}: Nachbarland beschwert sich in Brüssel' },
  { id: 'kita', n: '{o}: {n} Kinder ohne Kita-Platz', w: .7, f: { t: 'S' }, num: [400, 2500], mini: 'bil', z: 'Kommune und Land, Bund fördert', sev: [1, 1], dur: 30,
    d: 'Eltern klagen auf ihren Rechtsanspruch. Es fehlen vor allem Erzieherinnen und Erzieher.',
    o: [{ t: 'Kita-Investitionsprogramm aufstocken', k: 'bund', c: .05, p: .8, lm: 3, fx: { grp: { jun: .2, ang: .2 } } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { grp: { ang: -.3 } }, escN: 'Kita-Notstand in {o}: Eltern ziehen vor Gericht' },
  { id: 'hochwasser', n: 'Hochwasser in {o}', w: .18, f: { mon: [0, 1, 2, 5, 6, 7, 11] }, mini: 'inn', z: 'Länder, Bund hilft mit THW und Geld', sev: [3, 3], dur: 4,
    d: 'Nach Starkregen ist der Fluss über die Ufer getreten. Keller voll, Straßen weggespült, ein Pflegeheim wird evakuiert.',
    o: [{ t: 'Soforthilfe des Bundes zusagen', k: 'bund', c: .4, p: 1, lm: 9, fx: { pop: .5, iss: { staat: .6 } } },
        { t: 'In Gummistiefeln vor Ort', k: 'slot', p: 1, lm: 7, fx: { pop: 1 } },
        { t: 'THW und Bundeswehr schicken', k: 'mini', p: .9, lm: 4 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { pop: -1, iss: { staat: -1 }, media: -3 }, escN: '„Die Kanzlerin war nicht da“: Wut im Flutgebiet {k}' },
  { id: 'waldbrand', n: 'Waldbrand bei {o}', w: .25, f: { ost: 1, t: 'L', mon: [4, 5, 6, 7] }, mini: 'inn', z: 'Land, Bundeswehr hilft', sev: [2, 3], dur: 4,
    d: 'Auf 300 Hektar brennt Kiefernwald, alte Munition im Boden erschwert das Löschen.',
    o: [{ t: 'Löschhubschrauber der Bundeswehr', k: 'mini', p: .9, lm: 6, fx: { pop: .3 } },
        { t: 'Besuch bei der Feuerwehr', k: 'slot', p: .9, lm: 4, fx: { pop: .4 } },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { klima: -.3, staat: -.3 } }, escN: 'Waldbrand bei {o} außer Kontrolle' },
  { id: 'chemie', n: 'Chemiepark {o}: Energiepreise bedrohen Standort', w: .4, f: { l: ['NW', 'RP', 'ST', 'BY', 'SN', 'NI'], min: 80000 }, mini: 'wirt', z: 'Unternehmen, Bund (Energiepolitik)', sev: [2, 2], dur: 25,
    d: 'Der Konzern prüft eine Verlagerung nach Texas. 3.000 Jobs hängen direkt dran, weitere 9.000 bei Zulieferern.',
    o: [{ t: 'Zusage für einen Industriestrompreis', k: 'bund', c: .3, p: .7, lm: 6, fx: { iss: { energie: .5, wirt: .4 } } },
        { t: 'Standortgipfel im Kanzleramt', k: 'slot', p: .45, lm: 4 },
        { t: 'Abwarten', k: 'nix' }],
    esc: { iss: { wirt: -.8 }, grp: { arb: -.5 } }, escN: 'Chemiepark {o}: Konzern kündigt Abbau an' }
];

/* Probleme in den Ministerien */
K.MPROBS = [
  { id: 'panzer', mini: 'vert', n: 'Schützenpanzer kommen zwei Jahre zu spät', sev: [1, 2], dur: 25, d: 'Das Beschaffungsamt hat Vertragsstrafen vergessen, der Hersteller hat Lieferprobleme. Die NATO fragt nach.',
    o: [{ t: 'Beschaffungsamt umbauen, Leitung austauschen', k: 'mini', p: .6, fx: { iss: { vert: .6, staat: .3 } } }, { t: 'Mehrkosten akzeptieren, Tempo kaufen', k: 'bund', c: .8, p: .9, fx: { iss: { vert: .6 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { vert: -.8 }, media: -2 } },
  { id: 'munition', mini: 'vert', n: 'Munitionsfabrik: Genehmigung stockt', sev: [1, 1], dur: 30, d: 'Das neue Werk soll Artilleriemunition liefern, aber das Planungsverfahren hängt beim Naturschutz.',
    o: [{ t: 'Verteidigungsfall-Ausnahme im Planungsrecht', k: 'mini', p: .7, fx: { iss: { vert: .4, klima: -.2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { vert: -.4 } } },
  { id: 'puenktlich', mini: 'verk', n: 'Bahn: Pünktlichkeit fällt unter 60 Prozent', sev: [1, 2], dur: 30, d: 'Jeder dritte Fernzug kommt zu spät. Die Bahn verweist auf das marode Netz, der Bund ist Eigentümer.',
    o: [{ t: 'Bahnvorstand austauschen', k: 'mini', p: .55, fx: { iss: { staat: .5 }, media: 1 } }, { t: 'Eine Milliarde mehr für die Schiene', k: 'bund', c: 1, p: .85, fx: { iss: { staat: .5, klima: .3 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { staat: -.6 } } },
  { id: 'register', mini: 'dig', n: 'IT-Großprojekt: Kosten verdoppelt, Start verschoben', sev: [1, 2], dur: 30, d: 'Die Registermodernisierung sollte 2026 fertig sein. Jetzt ist von 2030 die Rede, die Berater kosten Millionen.',
    o: [{ t: 'Projekt neu aufsetzen, Berater raus', k: 'mini', p: .55, fx: { iss: { staat: .5 } } }, { t: 'Mehr Geld nachschießen', k: 'bund', c: .4, p: .8, fx: { iss: { staat: .2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { staat: -.5 }, media: -1 } },
  { id: 'kassen', mini: 'ges', n: 'Krankenkassen kündigen höhere Beiträge an', sev: [2, 2], dur: 20, d: 'Der Schätzerkreis rechnet mit einem Defizit von elf Milliarden. Ohne Gegenmaßnahme steigt der Zusatzbeitrag spürbar.',
    o: [{ t: 'Bundeszuschuss erhöhen', k: 'bund', c: 2.5, p: 1, fx: { grp: { ren: .4, ang: .3 } } }, { t: 'Sparpaket bei Kliniken und Pharma', k: 'mini', p: .6, fx: { iss: { gesund: -.3 }, grp: { ang: .2 } } }, { t: 'Beiträge steigen lassen', k: 'nix' }], esc: { grp: { ang: -.6, ren: -.4 }, iss: { preise: -.4 } } },
  { id: 'cyber', mini: 'inn', n: 'Cyberangriff auf eine Bundesbehörde', sev: [1, 2], dur: 10, d: 'Hacker haben Daten aus dem Netz einer Bundesbehörde abgegriffen. Spuren führen nach Osteuropa.',
    o: [{ t: 'Offen informieren, Sicherheitsbehörde stärken', k: 'bund', c: .1, p: .8, fx: { iss: { sicher: .4 } } }, { t: 'Herunterspielen', k: 'mini', p: .5, fx: {} }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { sicher: -.5 }, media: -2 } },
  { id: 'jobcenter', mini: 'arb', n: 'Jobcenter melden Antragsstau', sev: [1, 1], dur: 25, d: 'Die Umstellung auf die neue Grundsicherung überlastet die Behörden. Menschen warten Wochen auf ihr Geld.',
    o: [{ t: 'Befristet mehr Personal', k: 'bund', c: .15, p: .85, fx: { grp: { arb: .2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { grp: { arb: -.3 }, iss: { sozial: -.4 } } },
  { id: 'zoll', mini: 'fin', n: 'Zoll: Kontrollen gegen Schwarzarbeit eingebrochen', sev: [1, 1], dur: 30, d: 'Tausende Stellen bei der Finanzkontrolle sind unbesetzt. Gewerkschaften sprechen von Staatsversagen.',
    o: [{ t: 'Stellen attraktiver machen', k: 'bund', c: .05, p: .8, fx: { iss: { staat: .3 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { staat: -.3 } } },
  { id: 'geiseln', mini: 'aus', n: 'Deutsche im Ausland festgesetzt', sev: [2, 2], dur: 7, d: 'Zwei deutsche Staatsbürger sind in einem autoritär regierten Land in Haft. Die Familien gehen an die Presse.',
    o: [{ t: 'Stille Diplomatie', k: 'mini', p: .55, fx: { pop: .3 } }, { t: 'Öffentlicher Druck, Botschafter einbestellen', k: 'slot', p: .45, fx: { media: 1 } }, { t: 'Aussitzen', k: 'nix' }], esc: { media: -2, pop: -.4 } },
  { id: 'trassen', mini: 'wirt', n: 'Stromtrasse Süd: wieder zwei Jahre Verzug', sev: [1, 2], dur: 30, d: 'Die Leitung soll Windstrom nach Süden bringen. Klagen und Lieferengpässe bei Kabeln bremsen.',
    o: [{ t: 'Planungsbeschleunigung per Verordnung', k: 'mini', p: .6, fx: { iss: { energie: .4 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { energie: -.4 }, eco: { en: 2 } } },
  { id: 'klimaziel', mini: 'umw', n: 'Expertenrat: Klimaziele im Verkehr klar verfehlt', sev: [1, 1], dur: 30, d: 'Das Klimaschutzgesetz verlangt ein Sofortprogramm. Umweltverbände drohen mit Klage.',
    o: [{ t: 'Sofortprogramm vorlegen', k: 'mini', p: .7, fx: { iss: { klima: .5 }, grp: { aka: .2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { klima: -.5 }, grp: { aka: -.3 } } },
  { id: 'baugen', mini: 'bau', n: 'Baugenehmigungen auf dem tiefsten Stand seit 2010', sev: [1, 1], dur: 30, d: 'Zinsen, Baukosten und Normen bremsen. Die Bauindustrie warnt vor Pleiten.',
    o: [{ t: 'Gebäudetyp E: einfacher bauen erlauben', k: 'mini', p: .65, fx: { iss: { wohnen: .5 } } }, { t: 'Zinsverbilligung für Neubau', k: 'bund', c: .6, p: .85, fx: { iss: { wohnen: .5 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { wohnen: -.5 } } },
  { id: 'justiz', mini: 'just', n: 'Personalnot: Verfahren verjähren', sev: [1, 1], dur: 30, d: 'Weil Richter fehlen, müssen Verdächtige aus der U-Haft entlassen werden. Die Länder verlangen Geld vom Bund.',
    o: [{ t: 'Pakt für den Rechtsstaat verlängern', k: 'bund', c: .2, p: .85, fx: { iss: { sicher: .4 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { iss: { sicher: -.4 } } },
  { id: 'schweinepest', mini: 'agr', n: 'Afrikanische Schweinepest breitet sich aus', sev: [1, 2], dur: 20, d: 'Neue Fälle bei Wildschweinen. Asien stoppt Importe, Schweinehalter fürchten um ihre Existenz.',
    o: [{ t: 'Zäune, Jagd und Entschädigung finanzieren', k: 'bund', c: .1, p: .8, fx: { grp: { mit: .2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { grp: { mit: -.3 } } },
  { id: 'bafoeg', mini: 'bil', n: 'BAföG: Anträge bleiben monatelang liegen', sev: [1, 1], dur: 30, d: 'Studierende brechen ab, weil das Geld nicht kommt. Die Software der Ämter ist veraltet.',
    o: [{ t: 'Digitalen Antrag beschleunigen', k: 'mini', p: .6, fx: { grp: { jun: .3 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { grp: { jun: -.3 } } },
  { id: 'hilfe', mini: 'ent', n: 'Korruptionsvorwürfe bei Hilfsprojekt', sev: [1, 1], dur: 20, d: 'Ein Prüfbericht findet versickerte Millionen bei einem Wasserprojekt in Ostafrika.',
    o: [{ t: 'Projekt stoppen, Prüfung beauftragen', k: 'mini', p: .8, fx: { media: 1 } }, { t: 'Aussitzen', k: 'nix' }], esc: { media: -2 } },
  { id: 'forscher', mini: 'for', n: 'Spitzenforscher wandern ab', sev: [1, 1], dur: 30, d: 'Ein KI-Labor verliert sein Team an einen US-Konzern. Die Hochschulen klagen über Bürokratie und Bezahlung.',
    o: [{ t: 'Rückholprogramm mit Spitzengehältern', k: 'bund', c: .1, p: .7, fx: { iss: { wirt: .3 }, grp: { aka: .2 } } }, { t: 'Aussitzen', k: 'nix' }], esc: { grp: { aka: -.2 } } },
  { id: 'leck', mini: 'kanzleramt', n: 'Kabinettsvorlage an die Presse durchgestochen', sev: [1, 1], dur: 7, d: 'Ein vertraulicher Entwurf steht im Hauptstadt-Kurier. Im Kabinett wird gegenseitig verdächtigt.',
    o: [{ t: 'Interne Untersuchung', k: 'mini', p: .5, fx: { auth: 2 } }, { t: 'Gelassen bleiben', k: 'nix' }], esc: { auth: -2, trust: -2 } }
];

/* ---------- Kreise ---------- */
let KR = null;
K.kreis = a => { if (!KR) { KR = {}; for (const k of K.GEO.kr) KR[k.a] = k; } return KR[a]; };
K.kreiseIn = l => K.GEO.kr.filter(k => k.l === l);
K.LANDPOP = null;
function landPop(l) { if (!K.LANDPOP) { K.LANDPOP = {}; for (const k of K.GEO.kr) K.LANDPOP[k.l] = (K.LANDPOP[k.l] || 0) + k.p; } return K.LANDPOP[l]; }
const OST = ['BB', 'MV', 'SN', 'ST', 'TH', 'BE'];
function okFor(tpl, k, mon) {
  const f = tpl.f || {};
  if (f.t && k.t !== f.t) return false;
  if (f.ost && !OST.includes(k.l)) return false;
  if (f.l && !f.l.includes(k.l)) return false;
  if (f.min && k.p < f.min) return false;
  if (f.mon && !f.mon.includes(mon)) return false;
  return true;
}
function fill(s, p) { return s.replace(/\{o\}/g, p.o).replace(/\{k\}/g, p.kn || '').replace(/\{n\}/g, p.num ? p.num.toLocaleString('de-DE') : '').replace(/\{l\}/g, p.l ? K.LAENDER[p.l].n : ''); }
K.probText = (p, which) => { const tpl = tplOf(p); return fill(which === 'd' ? tpl.d : which === 'escN' ? tpl.escN || tpl.n : tpl.n, p); };
K.optText = (p, o) => fill(o.t, p);
function tplOf(p) { return (p.k === 'kr' ? K.PROBS : K.MPROBS).find(x => x.id === p.tpl); }
K.probTpl = tplOf;

function spawnKreis(at, quiet) {
  const S = K.S, mon = new Date(at).getMonth();
  const open = S.probs.filter(p => p.k === 'kr' && p.st === 'offen');
  if (open.length >= 34) return null;
  const tpl = wpick(K.PROBS.filter(t => K.GEO.kr.some(k => okFor(t, k, mon))), t => t.w);
  const cands = K.GEO.kr.filter(k => okFor(tpl, k, mon) && !open.some(p => p.a === k.a));
  if (!cands.length) return null;
  const k = wpick(cands, k => Math.pow(Math.min(k.p, 700000), .7));
  const town = k.t === 'S' || !k.o.length ? [k.n, k.c[0], k.c[1], k.p] : wpick(k.o, o => Math.pow(o[3], .5));
  const sev = Math.round(rnd(tpl.sev[0], tpl.sev[1]));
  const p = { id: S.seq++, k: 'kr', tpl: tpl.id, a: k.a, l: k.l, kn: k.n, o: town[0], x: +(town[1] + rnd(-.6, .6)).toFixed(2), y: +(town[2] + rnd(-.6, .6)).toFixed(2), t: at, sev, due: at + tpl.dur * D * rnd(.8, 1.2), st: 'offen', tried: [] };
  if (tpl.num) p.num = Math.round(rnd(tpl.num[0], tpl.num[1]) / 10) * 10;
  S.probs.push(p);
  if (!quiet) announce(p, k);
  return p;
}
function spawnMini(at, quiet) {
  const S = K.S;
  const open = S.probs.filter(p => p.k === 'mini' && p.st === 'offen');
  if (open.length >= 7) return null;
  const tpl = pick(K.MPROBS.filter(t => !open.some(p => p.tpl === t.id) && !S.probs.some(p => p.tpl === t.id && at - p.t < 60 * D)));
  if (!tpl) return null;
  const site = K.SITZE.find(s => s.mini === tpl.mini) || K.SITZE[0];
  const xy = K.proj(site.g[0], site.g[1]);
  const p = { id: S.seq++, k: 'mini', tpl: tpl.id, m: tpl.mini, a: '11000', l: 'BE', o: site.n, kn: tpl.mini === 'kanzleramt' ? 'Kanzleramt' : K.MINIS[tpl.mini], x: +(xy[0] + rnd(-.05, .05)).toFixed(3), y: +(xy[1] + rnd(-.05, .05)).toFixed(3), t: at, sev: Math.round(rnd(tpl.sev[0], tpl.sev[1])), due: at + tpl.dur * D * rnd(.8, 1.2), st: 'offen', tried: [] };
  S.probs.push(p);
  if (!quiet) {
    const min = tpl.mini === 'kanzleramt' ? 'p_stern' : K.minister(tpl.mini);
    K.inbox({ kind: 'info', cat: 'Ministerium', title: tpl.n, text: tpl.d + ' Entscheiden Sie im Ministerium auf der Karte.', src: min, prob: p.id });
  }
  return p;
}
function announce(p, k) {
  const big = p.sev >= 3 || (p.sev >= 2 && k.p > 300000);
  if (p.sev >= 2) K.news('Regionalnachrichten', K.probText(p), K.LAENDER[k.l].n + ', ' + (k.t === 'S' ? 'Stadt ' : 'Kreis ') + k.n + '.', -1, { prob: p.id });
  if (big) K.inbox({ kind: 'info', cat: 'Vor Ort', title: K.probText(p), text: K.probText(p, 'd') + ' Zuständig: ' + tplOf(p).z + '.', prob: p.id });
}

function moodKreis(a, v) {
  const S = K.S, k = K.kreis(a); if (!k) return;
  S.kr[a] = clamp((S.kr[a] || 0) + v, -25, 25);
  const w = clamp(Math.sqrt(k.p / landPop(k.l)), .12, 1) * .35;
  S.laender[k.l].mood += v * w;
}
K.moodKreis = moodKreis;

K.solveProb = (id, i) => {
  const S = K.S, p = S.probs.find(x => x.id === id); if (!p || p.st !== 'offen' || p.tried.includes(i)) return { r: 'nein' };
  const tpl = tplOf(p), o = tpl.o[i];
  if (o.k === 'nix') { p.tried.push(i); p.aus = 1; return { r: 'aus' }; }
  if (o.k === 'slot' && !K.useSlotNow(K.optText(p, o))) return { r: 'noslot' };
  let pr = o.p;
  if (o.k === 'mini') { const m = tpl.mini === 'kanzleramt' ? 'p_stern' : K.minister(tpl.mini || p.m); const kp = m && K.PEOPLE[m] ? K.PEOPLE[m].komp : 60; pr += (kp - 60) / 100; }
  if (o.k === 'land') { const mp = K.mpOf(p.l); if (mp) pr += (mp.rel - 50) / 100; }
  if (o.k === 'slot') { S.me.energie = clamp(S.me.energie - 6, 0, 100); if (p.k === 'kr') { const L = S.laender[p.l]; L.visits.push(S.last); } }
  else S.me.energie = clamp(S.me.energie - 2, 0, 100);
  if (o.c) K.applyFx({ bn: o.c });
  p.tried.push(i);
  const ok = Math.random() < clamp(pr, .05, 1);
  if (ok) {
    p.st = 'ok'; p.rt = S.last; p.res = K.optText(p, o);
    if (o.fx) K.applyFx(o.fx);
    if (p.k === 'kr') moodKreis(p.a, (o.lm || 3) * (1 + (p.sev - 1) * .3));
    if (o.k === 'land') { const mp = K.mpOf(p.l); if (mp) K.applyFx({ rel: { [mp.id]: -1 } }); }
    if (p.sev >= 2 || o.k === 'slot') K.news(p.k === 'kr' ? 'Regionalnachrichten' : 'Hauptstadt-Kurier', (p.k === 'kr' ? p.o + ': ' : '') + 'Lösung in Sicht', K.optText(p, o) + '.', 1, { prob: p.id });
    K.log('Gelöst: ' + K.probText(p) + ' (' + K.optText(p, o) + ').');
  } else {
    if (o.k === 'land') { const mp = K.mpOf(p.l); if (mp) K.applyFx({ rel: { [mp.id]: -3 } }); if (p.k === 'kr') moodKreis(p.a, -1.5); }
    if (o.k === 'slot' && p.k === 'kr') moodKreis(p.a, 1);
    K.log('Ohne Erfolg: ' + K.probText(p) + ' (' + K.optText(p, o) + ').');
  }
  return { r: ok ? 'ok' : 'fail' };
};

function probDue(d) {
  const S = K.S, p = S.probs.find(x => x.id === d.id); if (!p || p.st !== 'offen') return;
  const tpl = tplOf(p);
  if (p.due > S.last + 60000) { K.push(p.due, 'probDue', { id: p.id }); return; }
  const bund = /^Bund/.test(tpl.z || '') || p.k === 'mini';
  if (!bund && Math.random() < .35) { p.st = 'weg'; p.rt = S.last; p.res = 'Land oder Kommune haben eine Lösung gefunden.'; if (p.k === 'kr') moodKreis(p.a, 1); return; }
  const f = Object.assign({}, tpl.esc || {});
  K.applyFx(f);
  if (p.k === 'kr') moodKreis(p.a, -3 * p.sev);
  if (p.sev >= 3) { p.st = 'esk'; p.rt = S.last; p.res = 'Eskaliert. Der Schaden bleibt.'; K.news(p.k === 'kr' ? 'Hauptstadt-Kurier' : 'Hauptstadt-Kurier', K.probText(p, 'escN'), p.k === 'kr' ? 'Die Bundesregierung habe zu spät reagiert, heißt es vor Ort.' : 'Das Ministerium steht in der Kritik.', -2, { prob: p.id }); S.media = clamp(S.media - 1, -60, 60); return; }
  p.sev++; p.due = S.last + tpl.dur * D * .6; K.push(p.due, 'probDue', { id: p.id });
  K.news(p.sev >= 3 ? 'Hauptstadt-Kurier' : 'Regionalnachrichten', K.probText(p, 'escN'), 'Die Lage verschärft sich.', -1, { prob: p.id });
  if (p.sev >= 3) K.inbox({ kind: 'info', cat: p.k === 'kr' ? 'Vor Ort' : 'Ministerium', title: K.probText(p, 'escN'), text: K.probText(p, 'd') + ' Die Lage spitzt sich zu. Handeln Sie, bevor es zu spät ist.', prob: p.id });
}

K.HANDLERS = K.HANDLERS || {};
K.HANDLERS.prob = d => { const p = d.k === 'mini' ? spawnMini(K.S.last) : spawnKreis(K.S.last); if (p) K.push(p.due, 'probDue', { id: p.id }); };
K.HANDLERS.probDue = probDue;

K.localInit = () => {
  const S = K.S; if (!S) return;
  S.probs = []; S.kr = {};
  if (!K.GEO) return;
  for (let i = 0; i < 16; i++) { const t = S.last - rnd(0, 12) * D; const p = spawnKreis(t, true); if (p) { p.due = Math.max(p.due, S.last + rnd(2, 20) * D); K.push(p.due, 'probDue', { id: p.id }); } }
  for (let i = 0; i < 4; i++) { const t = S.last - rnd(0, 10) * D; const p = spawnMini(t, true); if (p) { p.due = Math.max(p.due, S.last + rnd(3, 20) * D); K.push(p.due, 'probDue', { id: p.id }); } }
};
K.localDaily = t => {
  const S = K.S; if (!S.probs) K.localInit();
  const n = Math.round(rnd(.6, 2.8));
  for (let i = 0; i < n; i++) K.push(K.at(t, Math.floor(rnd(7, 21)), Math.floor(rnd(0, 59))), 'prob', { k: 'kr' });
  if (Math.random() < .33) K.push(K.at(t, Math.floor(rnd(8, 19)), Math.floor(rnd(0, 59))), 'prob', { k: 'mini' });
  for (const a in S.kr) { S.kr[a] *= .985; if (Math.abs(S.kr[a]) < .3) delete S.kr[a]; }
  S.probs = S.probs.filter(p => p.st === 'offen' || S.last - (p.rt || p.t) < 21 * D);
};

/* Modellrechnung der Stimmung im Kreis (Bundestagswahl) */
function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
K.kreisPoll = a => {
  const k = K.kreis(a), S = K.S, base = K.landPoll(k.l), v = {};
  const city = k.t === 'S', dens = city ? 1 : 0;
  const adj = city ? { OEP: 1.5, LB: 1.25, NB: .72, VU: .93, BVP: .9, SDA: 1.1, LP: 1.12, BFS: .95, FW: .7 } : { OEP: .82, LB: .9, NB: 1.08, VU: 1.04, BVP: 1.05, SDA: .98, LP: .95, BFS: 1.03, FW: 1.15 };
  const h = h32(a);
  let i = 0;
  for (const p in base) { const noise = 1 + (((h >> (i * 3)) & 15) - 7.5) / 60; v[p] = Math.max(0, base[p] * (adj[p] || 1) * noise); i++; }
  const lead = k.l === 'BY' ? 'BVP' : 'VU';
  if (v[lead] != null) v[lead] += (S.kr[a] || 0) * .25;
  v.NB = Math.max(0, (v.NB || 0) - (S.kr[a] || 0) * .12);
  const sum = Object.values(v).reduce((x, y) => x + y, 0); for (const p in v) v[p] = v[p] * 100 / sum;
  return v;
};

/* Lazy-Laden der Kreisgeometrie eines Landes */
const loading = {};
K.loadLand = l => {
  if (K.GEOL && K.GEOL[l]) return Promise.resolve(K.GEOL[l]);
  if (loading[l]) return loading[l];
  loading[l] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'js/geo/' + l + '.js'; s.onload = () => res(K.GEOL[l]); s.onerror = () => { delete loading[l]; rej(new Error('geo')); }; document.head.appendChild(s); });
  return loading[l];
};
})(window.K);
