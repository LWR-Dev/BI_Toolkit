// Palette to Theme: one list of colours in, then SCSS / CSS variables (light and dark),
// a Power BI report theme (JSON), SSRS chart colours, and a WCAG contrast check.

export const SAMPLE = 'Primary  #1f5fa8\nAccent   #f28c28\nTeal     #1b998b\nBerry    #b23a6b\nSand     #efe6d2\nInk      #1d2430\nPaper    #ffffff';

// ---------- colour maths ----------
export function hexOk(h) { return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h); }
export function norm(h) { h = String(h).trim().toLowerCase(); if (!h.startsWith('#')) h = '#' + h; if (/^#[0-9a-f]{3}$/.test(h)) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return h; }
export function rgb(h) { h = norm(h); return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function hex2(n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); }
export function toHex(r, g, b) { return '#' + hex2(r) + hex2(g) + hex2(b); }
function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function lum(h) { var c = rgb(h); return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
export function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
export function hsl(h) {
  var c = rgb(h).map(function (v) { return v / 255; }), mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), l = (mx + mn) / 2, s = 0, hu = 0, d = mx - mn;
  if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hu = mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; hu *= 60; }
  return [hu, s, l];
}
export function fromHsl(hu, s, l) {
  function f(n) { var k = (n + hu / 30) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }
  return toHex(f(0), f(8), f(4));
}
export function mix(a, b, t) { var x = rgb(a), y = rgb(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); }
// Lighten/darken until it reaches the contrast wanted against bg (keeps the hue)
export function fitContrast(h, bg, want) {
  if (contrast(h, bg) >= want) return h;
  var c = hsl(h), dark = lum(bg) > 0.4;
  for (var i = 1; i <= 40; i++) {
    var l = dark ? c[2] * (1 - i / 40) : c[2] + (1 - c[2]) * (i / 40), t = fromHsl(c[0], c[1], l);
    if (contrast(t, bg) >= want) return t;
  }
  return dark ? '#000000' : '#ffffff';
}

// ---------- input ----------
// Accepts "#hex", "hex", "rgb(r,g,b)", optionally with a name before or after, one or more per line
export function parseColours(text) {
  var out = [], seen = {};
  String(text || '').split(/\n/).forEach(function (line) {
    var re = /#?\b([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi, m, found = [];
    while ((m = re.exec(line))) {
      if (m[1]) { if (m[0][0] !== '#' && !/^[0-9a-f]{6}$/i.test(m[1])) continue; found.push({ hex: norm(m[1]), at: m.index, end: re.lastIndex }); }
      else found.push({ hex: toHex(+m[2], +m[3], +m[4]), at: m.index, end: re.lastIndex });
    }
    found.forEach(function (f) {
      if (seen[f.hex]) return;
      seen[f.hex] = 1;
      var name = found.length === 1 ? line.slice(0, f.at).concat(' ', line.slice(f.end)).replace(/[:=,;|"'`$-]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
      out.push({ hex: f.hex, name: name.slice(0, 30) || 'Colour ' + (out.length + 1) });
    });
  });
  return out;
}
export function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'colour'; }

// Pick sensible roles: lightest = background, darkest = text, most colourful readable one = primary
export function autoRoles(cols) {
  if (!cols.length) return { bg: -1, text: -1, primary: -1, accent: -1 };
  var idx = cols.map(function (c, i) { return i; });
  var byL = idx.slice().sort(function (a, b) { return lum(cols[b].hex) - lum(cols[a].hex); });
  var bg = byL[0], text = byL[byL.length - 1];
  var rest = idx.filter(function (i) { return i !== bg && i !== text; }).sort(function (a, b) { return hsl(cols[b].hex)[1] * contrast(cols[b].hex, cols[bg].hex) - hsl(cols[a].hex)[1] * contrast(cols[a].hex, cols[bg].hex); });
  return { bg: bg, text: text, primary: rest.length ? rest[0] : text, accent: rest.length > 1 ? rest[1] : rest.length ? rest[0] : text };
}

// ---------- themes ----------
// roles: indexes into cols. Returns light + dark sets of the main roles, plus the data colours.
export function build(cols, roles, o) {
  o = o || {};
  var g = function (i, d) { return cols[i] ? cols[i].hex : d; };
  var bg = g(roles.bg, '#ffffff'), text = g(roles.text, '#1a1a1a'), primary = g(roles.primary, '#1f5fa8'), accent = g(roles.accent, primary);
  var light = { bg: bg, surface: mix(bg, text, 0.04), border: mix(bg, text, 0.18), text: text, muted: mix(text, bg, 0.35), primary: primary, accent: accent, onPrimary: contrast('#ffffff', primary) >= contrast(text, primary) ? '#ffffff' : text, link: fitContrast(primary, mix(bg, text, 0.04), 4.5) };
  // dark: near-black built from the text colour's hue, light text from the background
  var dbg = o.darkBg || fromHsl(hsl(text)[0], Math.min(0.25, hsl(text)[1]), 0.1), dtext = lum(bg) > 0.7 ? mix(bg, '#ffffff', 0.3) : '#eeeeee';
  var dprimary = fitContrast(primary, mix(dbg, dtext, 0.06), 4.5), daccent = fitContrast(accent, dbg, 3);
  var dark = { bg: dbg, surface: mix(dbg, dtext, 0.06), border: mix(dbg, dtext, 0.22), text: dtext, muted: mix(dtext, dbg, 0.35), primary: dprimary, accent: daccent, onPrimary: contrast('#ffffff', dprimary) >= contrast(dbg, dprimary) ? '#ffffff' : dbg, link: dprimary };
  var data = cols.filter(function (c, i) { return i !== roles.bg && i !== roles.text; }).map(function (c) { return c.hex; });
  if (!data.length) data = [primary];
  return { light: light, dark: dark, data: data };
}

var ROLE_NAMES = { bg: 'background', surface: 'surface', border: 'border', text: 'text', muted: 'text-muted', primary: 'primary', accent: 'accent', onPrimary: 'on-primary', link: 'link' };
export function toScss(cols, t, prefix) {
  prefix = slug(prefix || 'brand');
  var L = ['// Brand palette (from the BI Toolkit Palette to Theme)'];
  cols.forEach(function (c) { L.push('$' + prefix + '-colour-' + slug(c.name) + ': ' + c.hex + ';'); });
  L.push('', '// Roles, light'); Object.keys(ROLE_NAMES).forEach(function (k) { L.push('$' + prefix + '-' + ROLE_NAMES[k] + ': ' + t.light[k] + ';'); });
  L.push('', '// Roles, dark'); Object.keys(ROLE_NAMES).forEach(function (k) { L.push('$' + prefix + '-dark-' + ROLE_NAMES[k] + ': ' + t.dark[k] + ';'); });
  L.push('', '// Data / chart colours', '$' + prefix + '-data: (' + t.data.join(', ') + ');');
  L.push('', '// CSS custom properties, so a toggle can switch them at runtime',
    ':root {', Object.keys(ROLE_NAMES).map(function (k) { return '  --' + prefix + '-' + ROLE_NAMES[k] + ': #{$' + prefix + '-' + ROLE_NAMES[k] + '};'; }).join('\n'), '}',
    '@mixin ' + prefix + '-dark {', Object.keys(ROLE_NAMES).map(function (k) { return '  --' + prefix + '-' + ROLE_NAMES[k] + ': #{$' + prefix + '-dark-' + ROLE_NAMES[k] + '};'; }).join('\n'), '}',
    '[data-theme="dark"] { @include ' + prefix + '-dark; }',
    '@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { @include ' + prefix + '-dark; } }');
  return L.join('\n');
}
export function toCss(cols, t, prefix) {
  prefix = slug(prefix || 'brand');
  var v = function (set) { return Object.keys(ROLE_NAMES).map(function (k) { return '  --' + prefix + '-' + ROLE_NAMES[k] + ': ' + set[k] + ';'; }).join('\n'); };
  return ':root {\n' + cols.map(function (c) { return '  --' + prefix + '-colour-' + slug(c.name) + ': ' + c.hex + ';'; }).join('\n') + '\n' + v(t.light) + '\n}\n[data-theme="dark"] {\n' + v(t.dark) + '\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n' + v(t.dark).replace(/^/gm, '  ') + '\n  }\n}';
}
export function toPowerBi(t, name, dark) {
  var s = dark ? t.dark : t.light, data = t.data.map(function (h) { return dark ? fitContrast(h, s.bg, 3) : h; });
  while (data.length < 8) data = data.concat(data.map(function (h, i) { return mix(h, i % 2 ? s.bg : s.text, 0.35); })).slice(0, Math.max(8, data.length));
  var th = {
    name: (name || 'Brand') + (dark ? ' (dark)' : ''),
    dataColors: data.slice(0, 12),
    background: s.bg, foreground: s.text, tableAccent: s.primary,
    good: '#2e9e5b', neutral: '#d9a400', bad: '#c0392b',
    maximum: s.primary, center: s.surface, minimum: s.accent,
    textClasses: {
      callout: { fontSize: 32, fontFace: 'Segoe UI Semibold', color: s.text },
      title: { fontSize: 12, fontFace: 'Segoe UI Semibold', color: s.text },
      header: { fontSize: 12, fontFace: 'Segoe UI Semibold', color: s.text },
      label: { fontSize: 10, fontFace: 'Segoe UI', color: s.muted },
    },
    visualStyles: { '*': { '*': {
      background: [{ color: { solid: { color: s.surface } }, transparency: 0 }],
      border: [{ color: { solid: { color: s.border } } }],
    } }, page: { '*': { background: [{ color: { solid: { color: s.bg } }, transparency: 0 }] } } },
  };
  return JSON.stringify(th, null, 2);
}
export function toSsrs(t) {
  return '<!-- Chart: paste inside <Chart>, replacing any <Palette> line -->\n<Palette>Custom</Palette>\n<CustomPaletteColors>\n' +
    t.data.map(function (h) { return '  <CustomPaletteColor>' + h.toUpperCase() + '</CustomPaletteColor>'; }).join('\n') + '\n</CustomPaletteColors>\n\n' +
    "' Expression colours (e.g. a header row's BackgroundColor / Color)\n" +
    '="' + t.light.primary.toUpperCase() + '"   \' primary\n="' + t.light.onPrimary.toUpperCase() + '"   \' text on primary\n="' + t.light.surface.toUpperCase() + '"   \' banded row\n="' + t.light.text.toUpperCase() + '"   \' body text';
}

// ---------- contrast check ----------
export function checks(cols, t) {
  var rows = [];
  function add(what, fg, bg, need, kind) { var r = contrast(fg, bg); rows.push({ what: what, fg: fg, bg: bg, ratio: r, need: need, pass: r >= need, aaa: kind === 'text' && r >= 7, kind: kind }); }
  [['light', t.light], ['dark', t.dark]].forEach(function (x) {
    var m = x[0] === 'dark' ? 'Dark: ' : 'Light: ', s = x[1];
    add(m + 'text on background', s.text, s.bg, 4.5, 'text');
    add(m + 'muted text on background', s.muted, s.bg, 4.5, 'text');
    add(m + 'text on surface', s.text, s.surface, 4.5, 'text');
    add(m + 'link on background', s.link, s.bg, 4.5, 'text');
    add(m + 'button text on primary', s.onPrimary, s.primary, 4.5, 'text');
    add(m + 'accent on background (shapes, icons)', s.accent, s.bg, 3, 'graphic');
  });
  t.data.forEach(function (h) { add('Chart colour ' + h + ' on light background', h, t.light.bg, 3, 'graphic'); });
  return rows;
}
// Every colour against every other, for the grid
export function grid(cols) {
  return cols.map(function (a) { return { hex: a.hex, name: a.name, cells: cols.map(function (b) { var r = contrast(a.hex, b.hex); return { fg: a.hex, bg: b.hex, r: r, same: a.hex === b.hex, grade: r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : '' }; }) }; });
}
