/* Rezept-Logik: Texte zerlegen, Mengen umrechnen, Zutaten erkennen. Ohne Oberfläche, damit sie einzeln testbar ist. */
(function (root) {
'use strict';

/* ---------- Mengen und Einheiten ---------- */
const FRAC = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 };
// [Einheit, Mehrzahl, Schreibweisen]
const UNITS = [
  ['g', 'g', 'g|gr|gramm|grams?'], ['kg', 'kg', 'kg|kilo|kilogramm'], ['mg', 'mg', 'mg'],
  ['ml', 'ml', 'ml|milliliter'], ['cl', 'cl', 'cl'], ['dl', 'dl', 'dl'], ['l', 'l', 'l|liter'],
  ['EL', 'EL', 'el|essl\\.?|esslöffel|tbsps?|tablespoons?'], ['TL', 'TL', 'tl|teel\\.?|teelöffel|tsps?|teaspoons?'],
  ['Prise', 'Prisen', 'prisen?|pinch(?:es)?'], ['Msp.', 'Msp.', 'msp|messerspitzen?'],
  ['Zehe', 'Zehen', 'zehen?|cloves?'], ['Bund', 'Bund', 'bund|bd|bunch(?:es)?'], ['Dose', 'Dosen', 'dosen?|cans?'],
  ['Packung', 'Packungen', 'packung(?:en)?|päckchen|pck|pkg|pkt|paket|packs?'], ['Becher', 'Becher', 'becher'],
  ['Tasse', 'Tassen', 'tassen?'], ['Cup', 'Cups', 'cups?'], ['oz', 'oz', 'oz|ounces?'], ['lb', 'lb', 'lbs?|pounds?'],
  ['Scheibe', 'Scheiben', 'scheiben?|slices?'], ['Stück', 'Stück', 'stück|stk|st|pieces?'], ['Stange', 'Stangen', 'stangen?'],
  ['Handvoll', 'Handvoll', 'handvoll|hand voll|handfuls?'], ['Glas', 'Gläser', 'glas|gläser'], ['Würfel', 'Würfel', 'würfel'],
  ['Blatt', 'Blätter', 'blatt|blätter'], ['Zweig', 'Zweige', 'zweige?'], ['Kugel', 'Kugeln', 'kugeln?'],
  ['Tropfen', 'Tropfen', 'tropfen'], ['Schuss', 'Schuss', 'schuss'], ['Spritzer', 'Spritzer', 'spritzer'],
  ['cm', 'cm', 'cm'], ['Kopf', 'Köpfe', 'kopf|köpfe'], ['Knolle', 'Knollen', 'knollen?']
].map(([u, p, re]) => ({ u, p, re: new RegExp('^(?:' + re + ')$', 'i') }));
const UNIT_SRC = UNITS.map(x => x.re.source.slice(4, -2)).join('|');
const PLURAL = Object.fromEntries(UNITS.map(x => [x.u, x.p]));
const METRIC = { g: 1, mg: 1, ml: 1, cl: 1, kg: 1, l: 1, dl: 1 };

const NUM = '(?:\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|\\d+\\s?[½¼¾⅓⅔⅛]|[½¼¾⅓⅔⅛]|\\d+(?:[.,]\\d+)?)';
const APPROX = '(?:(?:ca\\.?|circa|etwa|ungefähr|about)\\s*)?';
const LEAD = new RegExp('^' + APPROX + '(' + NUM + ')(?:\\s*(?:-|–|—|bis|to)\\s*(' + NUM + '))?\\s*(?:(' + UNIT_SRC + ')(?=$|[\\s.,;)(])\\.?)?\\s*(.*)$', 'i');
const TRAIL = new RegExp('^(.*?[a-zäöüß)])[\\s:–—-]+' + APPROX + '(' + NUM + ')(?:\\s*(?:-|–|—|bis)\\s*(' + NUM + '))?\\s*(' + UNIT_SRC + ')\\.?$', 'i');
const WORDS = [[/^(?:ein(?:e[nr]?)?\s+)?halbe[rns]?\s+/i, '½ '], [/^eine?n?\s+/i, '1 '], [/^zwei\s+/i, '2 '], [/^drei\s+/i, '3 '], [/^vier\s+/i, '4 ']];

function toNum(s, unit) {
  s = s.trim();
  let m = s.match(/^(\d+)?\s*([½¼¾⅓⅔⅛])$/);
  if (m) return (+m[1] || 0) + FRAC[m[2]];
  m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (m) return +m[3] ? (+m[1] || 0) + m[2] / m[3] : null;
  if (/^\d{1,3}\.\d{3}$/.test(s) && (unit === 'g' || unit === 'ml')) return +s.replace('.', ''); // 1.500 g
  return parseFloat(s.replace(',', '.'));
}
function canonUnit(s) {
  if (!s) return '';
  const hit = UNITS.find(x => x.re.test(s));
  return hit ? hit.u : s;
}

/* Eine Zeile -> {amount, max, unit, name} oder {head:true, name} */
function parseIngredient(line) {
  const s = stripBullet(line);
  if (!s) return null;
  let t = s;
  for (const [re, to] of WORDS) if (re.test(t)) { t = t.replace(re, to); break; }
  t = t.replace(new RegExp('^(' + APPROX + NUM + ')\\s*[x×]\\s+(?=\\p{L})', 'iu'), '$1 '); // 12 x Reispapier
  t = t.replace(new RegExp('^(' + APPROX + NUM + ')\\s*(gestr|gestrichene?r?|geh|gehäufte?r?)\\.?\\s+(EL|TL|Esslöffel|Teelöffel)\\s+(.+)$', 'i'), (m, n, how, u, rest) => n + ' ' + u + ' ' + rest + (/^gestr/i.test(how) ? ' (gestrichen)' : ' (gehäuft)'));
  let m = t.match(LEAD);
  if (m && m[4]) return build(m[1], m[2], m[3], m[4]);
  m = s.match(TRAIL);
  if (m) return build(m[2], m[3], m[4], m[1]);
  if (/:$/.test(s)) return { head: true, name: s.replace(/\s*:$/, '') };
  return { amount: null, max: null, unit: '', name: s };
}
function build(a, b, unit, name) {
  const u = canonUnit(unit);
  const amount = toNum(a, u), max = b ? toNum(b, u) : null;
  return { amount: isFinite(amount) ? amount : null, max: max > amount ? max : null, unit: u, name: name.replace(/^[\s:,.–-]+/, '').trim() };
}

/* ---------- Anzeige ---------- */
const NICE = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
const dec = (v, d) => String(+v.toFixed(d)).replace('.', ',');
function fmtNum(v, unit, exact) {
  if (METRIC[unit]) {
    if (exact) return dec(v, 3);
    if (unit === 'kg' || unit === 'l' || unit === 'dl') return dec(v, v < 0.1 ? 3 : 2);
    if (v >= 100) return dec(Math.round(v / 5) * 5, 0);
    return v >= 10 ? dec(v, 0) : dec(v, 1);
  }
  const whole = Math.floor(v + 1e-9), rest = v - whole;
  const best = NICE.reduce((a, b) => Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a);
  if (exact && Math.abs(best[0] - rest) > 0.01) return dec(v, 3);
  if (!exact && v >= 10) return dec(Math.round(v * 2) / 2, 1);
  if (best[0] === 1) return String(whole + 1);
  if (!whole && !best[0]) return v >= 0.05 ? '⅛' : dec(v, 2);
  return (whole || '') + best[1];
}
function amountText(i, factor) {
  if (i.amount == null) return '';
  const f = factor || 1, exact = Math.abs(f - 1) < 1e-9;
  const a = fmtNum(i.amount * f, i.unit, exact), b = i.max != null ? fmtNum(i.max * f, i.unit, exact) : null;
  const num = b && b !== a ? a + '–' + b : a;
  const u = i.unit ? ((i.max || i.amount) * f > 1 ? PLURAL[i.unit] || i.unit : i.unit) : '';
  return u ? num + ' ' + u : num;
}
// „1 Würfel oder 2 EL Pulver“: die Alternative im Namen mit umrechnen
const ALT = new RegExp('(\\b(?:oder|bzw\\.?|or)\\s+' + APPROX + ')(' + NUM + ')(?=\\s*(?:(?:gestr|geh)[a-zäöü]*\\.?\\s+)?(?:' + UNIT_SRC + ')(?:$|[\\s.,;)]))', 'gi');
function nameText(i, factor) {
  const f = factor || 1;
  return i.amount == null || Math.abs(f - 1) < 1e-9 ? i.name : i.name.replace(ALT, (m, pre, n, at, all) => { const u = canonUnit((all.slice(at + m.length).match(/[a-zäöü]+/i) || [''])[0]); return pre + fmtNum(toNum(n, u) * f, u); });
}
const ingredientText = i => i.head ? i.name + ':' : [amountText(i), i.name].filter(Boolean).join(' ');

/* ---------- Rezepttext zerlegen ---------- */
function cleanLine(l) {
  return l.normalize('NFC')
    .replace(/([0-9])\uFE0F?\u20E3/g, '$1. ')
    .replace(/🔟/gu, '10. ')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D]/gu, ' ')
    .replace(/[\u200B\u2060\uFEFF]/g, '').replace(/[\u00A0\u2000-\u200A\u202F]/g, ' ')
    .replace(/[⁄∕]/g, '/')
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .replace(/\s+/g, ' ').trim();
}
function stripBullet(l) { return cleanLine(l).replace(/^(?:[•·∙●○▪▫◦‣✔✓✅➡→»›>|*_~+=-]|–|—)+\s*/, '').trim(); }

const H_ING = /^(?:(?:die|deine|alle)\s+)?(?:zutaten(?:liste)?|ingredients?|(?:das|du|ihr)\s+(?:brauchst|braucht|benötigst|benötigt)(?:\s+(?:du|ihr))?|was\s+(?:du|ihr)\s+brauchs?t)(?![\p{L}])/iu;
const H_STEP = /^(?:(?:die|und)\s+)?(?:zubereitung|anleitung|so\s+geht'?s|so\s+geht\s+es|so\s+wird'?s\s+gemacht|schritte|instructions?|directions|method|preparation|steps|vorgehen|rezept\s*schritte)(?![\p{L}])/iu;
const H_NOTE = /^(?:tipps?|notiz(?:en)?|hinweis(?:e)?|nährwerte?|makros|macros|notes?|tips?|kalorien)(?![\p{L}])/iu;
const STEPNO = /^(?:(?:schritt|step)\s*\d{1,2}\s*[.:)-]?|\d{1,2}\s*[.)](?!\d))\s*/i;
const SERV = [
  /(?:für|ergibt|reicht für|macht)\s+(?:ca\.?\s*|etwa\s*)?(\d{1,2})(?:\s*(?:-|–|bis)\s*\d{1,2})?\s*(?:pers|port|leute)/i,
  /(\d{1,2})(?:\s*(?:-|–|bis)\s*\d{1,2})?\s*(?:personen|person|pers\.|portionen|portion|servings?)/i,
  /(?:personen|portionen|servings?|serves|makes)\s*[:=]?\s*(\d{1,2})/i
];
function findServings(text) {
  for (const re of SERV) { const m = text.match(re); if (m && +m[1] > 0) return +m[1]; }
  return null;
}
const isQty = l => {
  if (STEPNO.test(l) || l.length > 70) return false;
  const i = parseIngredient(l);
  return !!i && !i.head && i.amount != null && !/^(?:min|minuten|std|stunden?|grad|°|uhr|tage?|wochen?|likes?|kommentare?|gefällt|kcal|personen|portionen)\b/i.test(i.name);
};
const splitList = s => s.split(/\s*[;•·|]\s*|,\s+(?![^(]*\))/).map(x => x.trim()).filter(Boolean);

function splitSentences(s) {
  const P = '\u0001';
  return s.replace(/\b(z|d|u|o)\.\s?(B|h|a|ä)\./gi, (m, a, b) => a + P + ' ' + b + P)
    .replace(/\b(ca|bzw|min|std|evtl|ggf|inkl|usw|etc|nr)\./gi, '$1' + P)
    .replace(/([.!?])\s+(?=[A-ZÄÖÜ])/g, '$1\n').split('\n').map(x => x.replace(/\u0001/g, '.').trim()).filter(Boolean);
}

// Reste falsch gelesener Emojis vor einer Überschrift: „WW Zubereitung:“
function stripJunk(l) { const r = l.replace(/^[^\s:]{1,3}\s+/, ''); return r !== l && /:$/.test(r) && !H_ING.test(l) && !H_STEP.test(l) && (H_ING.test(r) || H_STEP.test(r)) ? r : l; }
const splitSlash = s => s.split(/\s+\/\s+/).length > 2 ? s.split(/\s+\/\s*|\s*\/\s+/).map(x => x.trim()).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)) : [s];

function parseRecipe(text) {
  const lines = String(text || '').split(/\r?\n/).map(cleanLine).filter(l => /[\p{L}\p{N}]/u.test(l) && !/^@[\w.]+$/.test(l));
  const out = { title: '', servings: findServings(lines.join('\n')), ingredients: [], steps: [], notes: '' };
  const intro = [], ing = [], steps = [], notes = [];
  const hasIng = lines.some(l => H_ING.test(stripJunk(stripBullet(l)))), hasStep = lines.some(l => H_STEP.test(stripJunk(stripBullet(l))));
  let mode = 'intro', numbered = false;
  for (const [at0, raw] of lines.entries()) {
    const l = stripJunk(stripBullet(raw));
    if (!l) continue;
    let m;
    if ((m = l.match(H_ING)) && (l.length < 60 || /^.{0,30}:/.test(l))) {
      mode = 'ing';
      const at = l.indexOf(':');
      const rest = at >= 0 ? l.slice(at + 1).trim() : '';
      if (rest) ing.push(...splitList(rest));
      else if (!findServings(l)) { const r = l.slice(m[0].length).replace(/^[\s:–-]+/, ''); if (/^für (?:die|den|das)\b/i.test(r)) ing.push(r.replace(/:?$/, ':')); }
      continue;
    }
    if ((m = l.match(H_STEP)) && (l.length < 40 || /^.{0,30}:/.test(l))) {
      mode = 'step';
      const at = l.indexOf(':'), rest = at >= 0 ? l.slice(at + 1).trim() : '';
      if (rest) steps.push(rest);
      continue;
    }
    if (H_NOTE.test(l) && mode !== 'intro') mode = 'note';
    // Zutaten beginnen mit einer Menge oder einer Gruppe wie „Teig:“, auf die eine Menge folgt
    if (mode === 'intro' && !hasIng && (isQty(l) || /:$/.test(l) && l.length < 50 && at0 > 0 && lines[at0 + 1] && isQty(stripBullet(lines[at0 + 1])))) mode = 'ing';
    if (mode === 'ing' && STEPNO.test(l)) mode = 'step';
    // Ohne Überschrift „Zubereitung“: ganze Sätze nach den Zutaten sind Schritte
    if (mode === 'ing' && !hasStep && ing.length > 1 && !isQty(l) && !/:$/.test(l) && (l.length > 60 || /[.!]$/.test(l) && l.split(' ').length > 3)) mode = 'step';

    if (mode === 'intro') intro.push(l);
    else if (mode === 'note') notes.push(l);
    else if (mode === 'ing') {
      const prev = ing[ing.length - 1];
      const opener = /^(?:etwas|ein|eine|einen|halbe|nach|optional|frische?r?s?|gemahlene?r?|geriebene?r?|zwei|drei|wenig|ggf|evtl)\b/i;
      if (prev && (/^\(/.test(l) || prev.length > 28 && /^[a-zäöü]/.test(l) && !opener.test(l))) ing[ing.length - 1] += ' ' + l;
      else if (findServings(l) && l.length < 35) continue;
      else ing.push(l);
    } else {
      const isNew = STEPNO.test(l), body = l.replace(STEPNO, '').trim(), prev = steps[steps.length - 1];
      if (isNew) { numbered = true; steps.push(body); }
      else if (prev != null && (prev === '' || numbered && !/[.!?]$/.test(prev) || !/[.!?:]$/.test(prev) && (/^[a-zäöü]/.test(l) || prev.length > 38)))
        steps[steps.length - 1] = (prev + ' ' + l).trim();
      else steps.push(body);
    }
  }
  const ti = intro.findIndex(l => l.length >= 3 && !/^\d+$/.test(l));
  if (ti >= 0) {
    let t = intro.splice(ti, 1)[0];
    if (t.length > 70) { const s = splitSentences(t); if (s.length > 1) { t = s.shift(); intro.unshift(s.join(' ')); } }
    if (t.length > 90) { intro.unshift(t); t = t.slice(0, 80).replace(/\s+\S*$/, '') + ' …'; }
    out.title = t.replace(/^rezept\s*(?:für)?\s*:\s*/i, '').replace(/[\s:–|&-]+$/, '');
  }
  out.ingredients = ing.map(parseIngredient).filter(Boolean);
  const st = steps.filter(Boolean).flatMap(splitSlash);
  out.steps = st.length === 1 && st[0].length > 120 ? splitSentences(st[0]) : st;
  out.notes = intro.concat(notes).join('\n');
  return out;
}

/* Mehrere Screenshots zusammensetzen. Reihenfolge egal: Überlappende Zeilen zeigen, was zuerst kommt.
   Eingabe: je Bild eine Liste {t, wrap}, Ausgabe: Text mit zusammengefügten Umbrüchen */
const lineKey = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function alike(a, b) { // gleich trotz kleiner Lesefehler
  if (a === b) return a.length > 0;
  const n = Math.max(a.length, b.length);
  if (n < 8 || Math.abs(a.length - b.length) > n * .2 || a.replace(/\D/g, '') !== b.replace(/\D/g, '')) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(row[j] + 1, r[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = r; }
  return row[b.length] <= n * .2;
}
function overlap(A, B) {
  const a = A.map(x => lineKey(x.t)), b = B.map(x => lineKey(x.t)), n = a.length, m = b.length;
  const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), eq = a.map(x => b.map(y => alike(x, y)));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = eq[i][j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const hit = []; let i = 0, j = 0;
  while (i < n && j < m) if (eq[i][j]) hit.push([i++, j++]); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  if (hit.length < 2) return null;
  const [i0, j0] = hit[0], [i1, j1] = hit[hit.length - 1], chars = hit.reduce((s, h) => s + a[h[0]].length, 0);
  if (chars < 12 || hit.length < .6 * (Math.max(i1 - i0, j1 - j0) + 1) || Math.min(i0, j0) > 3 || Math.min(n - i1, m - j1) > 4) return null;
  const head = i0 >= j0 ? A.slice(0, i0) : B.slice(0, j0), tail = n - i1 >= m - j1 ? A.slice(i1 + 1) : B.slice(j1 + 1);
  const mid = A.slice(i0, i1 + 1); mid[0] = i0 >= j0 ? A[i0] : B[j0];
  return { chars, lines: head.concat(mid, tail) };
}
function joinShots(shots) {
  const S = shots.filter(s => s.length);
  for (;;) {
    let best = null;
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const o = overlap(S[i], S[j]); if (o && (!best || o.chars > best.chars)) best = { ...o, i, j }; }
    if (!best) break;
    S[best.i] = best.lines; S.splice(best.j, 1);
  }
  return S.map(s => s.reduce((t, l, i) => t + (i ? l.wrap ? ' ' : '\n' : '') + l.t, '')).join('\n');
}

/* ---------- Zutaten für die Suche ---------- */
// Reihenfolge zählt: Spezielles zuerst, ein Treffer wird aus dem Text entfernt (Knoblauch ist kein Lauch).
const W = '[a-zäöüß]*';
const FOODS = [
  ['w', 'Tomatenmark', 'tomatenmark|passierte tomaten|passata|tomato paste'], ['w', 'Paprikapulver', 'paprikapulver|paprika edelsüß|paprika \\(?(?:edelsüß|rosenscharf|geräuchert)|(?:geräuchertes?|edelsüßes?) paprika' + W],
  ['w', 'Knoblauchpulver', 'knoblauch(?:pulver|granulat)|garlic powder'], ['w', 'Zwiebelpulver', 'zwiebel(?:pulver|granulat)|onion powder'],
  ['w', 'Brühe', W + 'brüh(?:e|würfel|pulver)' + W + '|' + W + 'fond\\b|bouillon|broth|stock'], ['w', 'Stärke', W + 'stärke\\b|cornstarch'],
  ['w', 'Essig', W + 'essig|vinegar'], ['w', 'Erdnussbutter', 'erdnuss(?:butter|mus)|peanut butter'],
  ['w', 'Öl', W + 'öl\\b|olive oil|\\boil\\b'], ['w', 'Mehl', W + 'mehl\\b|flour'],
  ['g', 'Knoblauch', 'knoblauch' + W + '|garlic'], ['w', 'Schnittlauch', 'schnittlauch|chives'],
  ['g', 'Frühlingszwiebel', 'frühlingszwiebel' + W + '|lauchzwiebel' + W + '|spring onions?|scallions?'], ['g', 'Zwiebel', W + 'zwiebel' + W + '|schalotte' + W + '|onions?|shallots?'],
  ['g', 'Lauch', 'lauch' + W + '|porree|leeks?'], ['g', 'Süßkartoffel', 'süßkartoffel' + W + '|süsskartoffel' + W + '|sweet potato(?:es)?'],
  ['g', 'Kartoffel', W + 'kartoffel' + W + '|drillinge|potato(?:es)?'], ['g', 'Tomate', W + 'tomate' + W + '|tomato(?:es)?'],
  ['g', 'Paprika', W + 'paprika' + W + '|bell peppers?'], ['g', 'Zucchini', 'zucchini|zucchetti|courgettes?'],
  ['g', 'Aubergine', 'aubergine' + W + '|eggplants?'], ['g', 'Kürbis', W + 'kürbis' + W + '|butternut|pumpkin'],
  ['g', 'Karotte', 'karotte' + W + '|möhre' + W + '|carrots?'], ['g', 'Brokkoli', 'bro(?:kk|cc)oli' + W], ['g', 'Blumenkohl', 'blumenkohl' + W + '|cauliflower'],
  ['g', 'Rosenkohl', 'rosenkohl'], ['g', 'Kohlrabi', 'kohlrabi'], ['g', 'Kohl', W + 'kohl\\b|wirsing|pak choi|cabbage|sauerkraut'],
  ['g', 'Spinat', W + 'spinat|spinach'], ['g', 'Gurke', W + 'gurke' + W + '|cucumbers?'], ['g', 'Pilze', 'champignon' + W + '|' + W + 'pilze?\\b|pfifferling' + W + '|mushrooms?'],
  ['g', 'Kichererbsen', 'kichererbse' + W + '|chickpeas?'], ['g', 'Erbsen', W + 'erbse' + W + '|zuckerschote' + W + '|\\bpeas?\\b'], ['g', 'Bohnen', W + 'bohne' + W + '|\\bbeans?\\b'],
  ['g', 'Linsen', W + 'linse' + W + '|lentils?'], ['g', 'Mais', '\\bmais\\b|maiskolben|maiskörner|zuckermais|\\bcorn\\b'], ['g', 'Spargel', W + 'spargel|asparagus'],
  ['g', 'Sellerie', W + 'sellerie|celery'], ['g', 'Rote Bete', 'rote bete|rote beete'], ['g', 'Fenchel', 'fenchel' + W], ['g', 'Radieschen', 'radieschen|rettich'],
  ['g', 'Salat', W + 'salat\\b|rucola|feldsalat|lettuce'], ['g', 'Avocado', 'avocado' + W], ['g', 'Chili', 'chili' + W + '|peperoni|jalape' + W], ['g', 'Ingwer', 'ingwer' + W + '|ginger'], ['g', 'Oliven', 'oliven?\\b|olives?'],
  ['f', 'Hackfleisch', W + 'hackfleisch|' + W + 'hack\\b|gehacktes|ground beef|minced? (?:beef|meat)'], ['f', 'Hähnchen', W + 'hähnchen' + W + '|hühner' + W + '|huhn|' + W + 'poulet' + W + '|chicken(?: breasts?| thighs?)?'],
  ['f', 'Pute', '\\bputen?' + W + '|turkey'], ['f', 'Rind', '\\brind' + W + '|' + W + 'steaks?\\b|beef'], ['f', 'Speck & Schinken', W + 'speck\\b|' + W + 'schinken' + W + '|bacon|pancetta|guanciale'],
  ['f', 'Schwein', 'schwein' + W + '|pork'], ['f', 'Wurst', W + 'wurst\\b|' + W + 'würst' + W + '|chorizo|salami'], ['f', 'Lachs', W + 'lachs' + W + '|salmon'], ['f', 'Thunfisch', 'thunfisch|tuna'],
  ['f', 'Garnelen', W + 'garnele' + W + '|shrimps?|prawns?'], ['f', 'Fisch', W + 'fisch' + W + '|kabeljau|seelachs|forelle'], ['f', 'Tofu', W + 'tofu'],
  ['m', 'Kokosmilch', 'kokos(?:milch|creme)|coconut milk'], ['m', 'Buttermilch', 'buttermilch|buttermilk'], ['m', 'Frischkäse', W + 'frischkäse|cream cheese'], ['m', 'Crème fraîche & Schmand', 'cr[eè]me fra[iî]che|schmand|saure sahne|sauerrahm|sour cream'],
  ['m', 'Sahne', W + 'sahne' + W + '|cremefine|heavy cream'], ['m', 'Mozzarella', 'mozzarella' + W + '|burrata'], ['m', 'Parmesan', 'parmesan' + W + '|grana padano|pecorino'], ['m', 'Feta', 'feta|hirtenkäse'],
  ['m', 'Käse', W + 'käse\\b|gouda|cheddar|emmentaler|halloumi|cheese'], ['m', 'Quark & Skyr', W + 'quark|skyr'], ['m', 'Joghurt', W + 'jog(?:h)?urt|yogh?urt'],
  ['m', 'Milch', W + 'milch\\b|haferdrink|\\bmilk\\b'], ['m', 'Butter', '\\bbutter\\b|margarine'], ['m', 'Ei', '\\beier\\b|\\bei\\b|eigelbe?|eiweiße?|\\beggs?\\b'],
  ['w', 'Nudeln', W + 'nudel' + W + '|spaghetti|penne|pasta|linguine|tagliatelle|rigatoni|fusilli|lasagneplatten|gnocchi|noodles'], ['w', 'Reis', '\\breis\\b|' + W + '(?:basmati|jasmin|milch|risotto)reis|\\brice\\b'],
  ['w', 'Haferflocken', 'haferflocken|\\boats\\b'], ['w', 'Zucker', W + 'zucker\\b|\\bsugar\\b'], ['w', 'Salz', W + 'salz\\b|\\bsalt\\b'], ['w', 'Pfeffer', '\\bpfeffer\\b|\\bpepper\\b'],
  ['w', 'Zitrone', 'zitrone' + W + '|lemons?'], ['w', 'Limette', 'limette' + W + '|limes?\\b'], ['w', 'Apfel', '\\bapfel\\b|(?<![a-zäöüß])äpfel\\b|apples?'], ['w', 'Banane', 'banane' + W + '|bananas?'],
  ['w', 'Beeren', W + 'beere' + W + '|\\w*berr(?:y|ies)'], ['w', 'Schokolade', W + 'schoko' + W + '|kuvertüre|chocolate'], ['w', 'Nüsse', W + 'n(?:uss|üsse)\\b|mandel' + W + '|cashew' + W + '|pistazie' + W]
].map(([g, name, re]) => ({ g, name, re: new RegExp('(?:' + re + ')', 'gi') }));
const GROUPS = { g: 'Gemüse', f: 'Fleisch, Fisch & Tofu', m: 'Milchprodukte & Eier', w: 'Weitere' };
const FOOD_GROUP = Object.fromEntries(FOODS.map(f => [f.name, f.g]));

// Feinere Gruppen für die Zutatensuche (die Einkaufsliste nutzt GROUPS)
const FIND_GROUPS = { g: 'Gemüse', o: 'Obst', f: 'Fleisch, Fisch & Tofu', m: 'Milchprodukte & Eier', n: 'Nudeln, Reis & Backen', k: 'Kräuter & Gewürze', s: 'Öl, Saucen & Brühe', b: 'Nüsse & Süßes', w: 'Weitere' };
const FIND_RULES = [
  ['k', /pulver$|^(?:salz|pfeffer|schnittlauch)$|petersilie|basilikum|oregano|thymian|rosmarin|koriander|minze|dill|salbei|majoran|lorbeer|kräuter|gewürz|kümmel|kurkuma|curry(?!paste|sauce|soße)|zimt|muskat|nelke|kardamom|safran|sumach|za.?atar|garam|estragon|bärlauch|kresse|sesam|vanille/i, /back|pudding|protein|eiweiß|kakao|milch/i],
  ['s', /^(?:öl|essig|brühe|tomatenmark)$|sauce|soße|sosse|senf|ketchup|mayo|pesto|paste$|tahin|sriracha|tabasco|balsamico|sirup.*agave|harissa|sambal|\bwein\b|wein$|worcester|miso/i, /schwein/i],
  ['b', /^(?:zucker|schokolade|nüsse|erdnussbutter)$|honig|sirup|marmelade|konfitüre|nutella|kakao|keks|marzipan|nougat|süßstoff|erythrit|xylit|dattel|rosine|kerne$|samen$|mus$|kokosraspel/i, /apfelmus|granatapfel/i],
  ['n', /^(?:nudeln|reis|haferflocken|mehl|stärke)$|brot|brötchen|toast|bulgur|couscous|quinoa|hirse|grieß|polenta|teig|hefe|backpulver|natron|puddingpulver|tortilla|wrap|panko|paniermehl|semmel|flocken$|müsli|gelatine|seitan/i],
  ['o', /^(?:zitrone|limette|apfel|banane|beeren)$|orange|mandarine|birne|mango|ananas|kiwi|pfirsich|nektarine|aprikose|pflaume|zwetschge|kirsch|traube|melone|granatapfel|feige|grapefruit|apfelmus|maracuja|papaya|rhabarber|obst/i],
];
function findGroup(name) {
  const g = FOOD_GROUP[name]; if (g && g !== 'w') return g;
  const r = FIND_RULES.find(([, re, no]) => re.test(name) && !(no && no.test(name)));
  return r ? r[0] : 'w';
}

function foodsOf(name) {
  let s = ' ' + name.normalize('NFC').toLowerCase().replace(/\([^)]*\)/g, ' ') + ' ';
  const hits = [];
  for (const f of FOODS) {
    const r = s.replace(f.re, ' ');
    if (r !== s) { hits.push(f.name); s = r; }
  }
  if (hits.length) return hits;
  const caps = name.replace(/\([^)]*\)/g, ' ').split(/,|\boder\b|\bzum\b|\bzur\b|\bnach\b/)[0].match(/\p{Lu}[\p{L}-]+/gu);
  const own = caps ? caps[0] : name.split(',')[0].trim().slice(0, 30);
  return own ? [own[0].toUpperCase() + own.slice(1)] : [];
}
function recipeFoods(r) {
  const set = new Set();
  r.ingredients.forEach(i => { if (!i.head) foodsOf(i.name).forEach(f => set.add(f)); });
  return set;
}

/* ---------- Einkaufsliste ---------- */
const BASE = { kg: ['g', 1000], mg: ['g', .001], l: ['ml', 1000], dl: ['ml', 100], cl: ['ml', 10], 'Stück': ['', 1] };
const WHOLE = new Set(['', 'Dose', 'Packung', 'Becher', 'Glas', 'Bund', 'Knolle', 'Kopf', 'Stange', 'Würfel', 'Kugel']); // gibt es nur ganz zu kaufen
const SIZE = /^(?:(?:etwas|wenig|nach geschmack|optional|ggf\.?|evtl\.?|frisch(?:e[rsn]?)?|reife[rsn]?|große[rsn]?|kleine[rsn]?|mittelgroße[rsn]?|mittlere[rsn]?|gehackte[rsn]?|gewürfelte[rsn]?|geriebene[rsn]?)\s+)+/i;
const IRREG = { eier: 'ei', 'äpfel': 'apfel', 'nüsse': 'nuss' };
const baseName = n => n.replace(/\([^)]*\)/g, ' ').split(/,|\s(?:oder|bzw\.?|or|zum|zur|für|nach)\s/i)[0].replace(/\s+/g, ' ').trim().replace(SIZE, '') || n.trim();
function buyKey(n) {
  const k = baseName(n).toLowerCase();
  return IRREG[k] || (k.length > 4 ? k.replace(/n$|(?<=.{6})s$/, '') : k);
}
function buyAmount(v, unit) {
  if (unit === 'g' && v >= 1000) return fmtNum(v / 1000, 'kg') + ' kg';
  if (unit === 'ml' && v >= 1000) return fmtNum(v / 1000, 'l') + ' l';
  if (METRIC[unit]) return dec(v, v < 10 ? 1 : 0) + ' ' + unit;
  const n = WHOLE.has(unit) ? Math.ceil(v - 1e-6) : v;
  return fmtNum(n, unit) + (unit ? ' ' + (n > 1 ? PLURAL[unit] || unit : unit) : '');
}
/* meals: [{recipe, n}] -> Zeilen {key, name, amount, group, from, parts}, gleiche Zutaten zusammengezählt */
function shoppingList(meals) {
  const rows = new Map();
  for (const { recipe, n } of meals) for (const i of recipe.ingredients) {
    if (i.head) continue;
    const pair = i.amount == null && baseName(i.name).match(/^([\p{L}-]+)\s*(?:und|&|\+)\s*([\p{L}-]+)$/u); // „Salz & Pfeffer“
    for (const name of pair ? [pair[1], pair[2]] : [i.name]) {
      const key = buyKey(name);
      if (/^(?:(?:kaltes|warmes|heißes|lauwarmes|kochendes)\s+)?wasser$/.test(key)) continue;
      const row = rows.get(key) || { key, names: [], from: [], parts: {} }, f = n / recipe.servings;
      rows.set(key, row);
      row.names.push(i.amount == null ? baseName(name) : nameText({ ...i, name }, f));
      if (!row.from.includes(recipe.title)) row.from.push(recipe.title);
      if (i.amount != null) { const [u, k] = BASE[i.unit] || [i.unit, 1]; row.parts[u] = (row.parts[u] || 0) + (i.max || i.amount) * f * k; }
    }
  }
  return [...rows.values()].map(r => ({
    key: r.key, from: r.from, parts: r.parts, group: FOOD_GROUP[foodsOf(r.names[0])[0]] || 'w',
    name: r.names.length === 1 ? r.names[0] : r.names.map(baseName).sort((a, b) => b.length - a.length)[0],
    amount: Object.entries(r.parts).map(([u, v]) => buyAmount(v, u)).join(' + ')
  })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

root.Logik = { shoppingList, buyKey, baseName, parseIngredient, parseRecipe, ingredientText, amountText, nameText, joinShots, foodsOf, recipeFoods, findServings, GROUPS, FOOD_GROUP, FIND_GROUPS, findGroup };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Logik;
})(typeof window !== 'undefined' ? window : globalThis);
