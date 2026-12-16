// Make offline: find what an HTML page loads from the internet (scripts, styles, images, fonts)
// and build it into the file, so it works in the toolkit's sealed previs frames (no internet there).
// jQuery comes from a copy bundled with the toolkit; anything else the user supplies as a file.
import { ROOT } from './site';
import { sealed, SANDBOX } from './previs';

export const JQUERY = { name: 'jQuery 3.7.1', file: 'assets/vendor/jquery-3.7.1.min.js' };

const SKIP = /^(data:|blob:|#|javascript:|about:|mailto:|tel:)/i;
const KIND = { script: 'Script', style: 'Stylesheet', img: 'Image', css: 'Image or font (in CSS)', media: 'Video or sound', frame: 'Embedded page', icon: 'Icon', other: 'Other link' };

function cleanUrl(u) { return String(u || '').trim(); }
export function fileOf(u) {
  var s = cleanUrl(u).split(/[?#]/)[0];
  try { s = decodeURIComponent(s); } catch { /* keep */ }
  return (s.split('/').pop() || '').toLowerCase();
}
function isJquery(u) { return /(^|\/)jquery([.-]\d+(\.\d+)*)?(\.slim)?(\.min)?\.js$/i.test(cleanUrl(u).split(/[?#]/)[0]); }

// Every external thing the page would fetch. Parsed only, nothing runs.
export function scan(html) {
  var doc = new DOMParser().parseFromString(String(html || ''), 'text/html'), out = [], seen = {};
  function add(kind, url, extra) {
    url = cleanUrl(url);
    if (!url || SKIP.test(url)) return;
    var k = kind + '|' + url;
    if (seen[k]) return;
    seen[k] = 1;
    out.push(Object.assign({ key: 'x' + out.length, kind: kind, label: KIND[kind] || kind, url: url, name: fileOf(url) || url }, extra || {}));
  }
  function cssUrls(css) {
    var re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, m;
    while ((m = re.exec(css))) add('css', m[2]);
    re = /@import\s+(['"])([^'"]+)\1/gi;
    while ((m = re.exec(css))) add('style', m[2], { imported: true });
  }
  doc.querySelectorAll('script[src]').forEach(function (s) { var u = s.getAttribute('src'); add('script', u, isJquery(u) ? { bundled: JQUERY } : null); });
  doc.querySelectorAll('link[href]').forEach(function (l) {
    var rel = (l.getAttribute('rel') || '').toLowerCase();
    if (/stylesheet/.test(rel)) add('style', l.getAttribute('href'));
    else if (/icon/.test(rel)) add('icon', l.getAttribute('href'));
    else if (/preload|modulepreload/.test(rel)) add('other', l.getAttribute('href'));
  });
  doc.querySelectorAll('img[src],input[type=image][src]').forEach(function (i) { add('img', i.getAttribute('src')); });
  doc.querySelectorAll('img[srcset],source[srcset]').forEach(function (i) { i.getAttribute('srcset').split(',').forEach(function (p) { add('img', p.trim().split(/\s+/)[0]); }); });
  doc.querySelectorAll('video[src],audio[src],source[src],video[poster]').forEach(function (v) { if (v.getAttribute('src')) add('media', v.getAttribute('src')); if (v.getAttribute('poster')) add('img', v.getAttribute('poster')); });
  doc.querySelectorAll('iframe[src],embed[src],object[data]').forEach(function (f) { add('frame', f.getAttribute('src') || f.getAttribute('data')); });
  doc.querySelectorAll('style').forEach(function (s) { cssUrls(s.textContent); });
  doc.querySelectorAll('[style]').forEach(function (e) { cssUrls(e.getAttribute('style')); });
  return out;
}

function escAttr(u) { return u.replace(/&/g, '&amp;'); }
function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function attrOf(tag, name) { var m = new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? (m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]) : null; }
function sameUrl(raw, url) { if (raw == null) return false; var t = document.createElement('textarea'); t.innerHTML = raw; return t.value.trim() === url; }
function scriptText(t) { return String(t).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'); }
function styleText(t) { return String(t).replace(/<\/style/gi, '<\\/style'); }

// supply: { [url]: { text } for scripts / styles, { dataUrl } for anything else }
// Returns { html, done: [urls], left: [items] }
export function apply(html, items, supply) {
  var s = String(html || ''), done = [], left = [];
  items.forEach(function (it) {
    var got = supply[it.url];
    if (!got) { left.push(it); return; }
    var before = s;
    if (it.kind === 'script' && got.text != null) {
      s = s.replace(/<script\b[^>]*>\s*<\/script\s*>/gi, function (tag) {
        if (!sameUrl(attrOf(tag, 'src'), it.url)) return tag;
        var keep = tag.replace(/^<script\b|>[\s\S]*$/gi, '').replace(/\s(src|integrity|crossorigin|referrerpolicy|async|defer)\b(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi, '');
        return '<script' + keep + '>\n' + scriptText(got.text) + '\n</script>';
      });
    } else if (it.kind === 'style' && got.text != null && !it.imported) {
      s = s.replace(/<link\b[^>]*>/gi, function (tag) {
        if (!/stylesheet/i.test(attrOf(tag, 'rel') || '') || !sameUrl(attrOf(tag, 'href'), it.url)) return tag;
        var media = attrOf(tag, 'media');
        return '<style' + (media ? ' media="' + media + '"' : '') + '>\n' + styleText(got.text) + '\n</style>';
      });
    } else if (it.kind === 'style' && got.text != null && it.imported) {
      s = s.replace(new RegExp('@import\\s+([\'"])' + reEsc(it.url) + '\\1[^;]*;', 'g'), function () { return styleText(got.text); });
    } else if (got.dataUrl) {
      [it.url, escAttr(it.url)].forEach(function (u) { if (u) s = s.split(u).join(got.dataUrl); });
    }
    if (s !== before) done.push(it.url);
    else left.push(it);
  });
  return { html: s, done: done, left: left };
}

function readAsDataUrl(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(f); }); }
function textKind(it) { return it.kind === 'script' || it.kind === 'style'; }
export function fromFile(it, f) {
  if (textKind(it)) return f.text().then(function (t) { return { text: t, from: f.name, size: f.size }; });
  return readAsDataUrl(f).then(function (d) { return { dataUrl: d, from: f.name, size: f.size }; });
}
export function bundled(it) {
  // eslint-disable-next-line warp-drive/no-external-request-patterns -- the toolkit's own copy of jQuery, same site
  return fetch(ROOT + it.bundled.file).then(function (r) { if (!r.ok) throw new Error('missing'); return r.text(); }).then(function (t) { return { text: t, from: it.bundled.name + ' (built into the toolkit)', size: t.length }; });
}

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

// Plain-DOM dialog used by the Project Planner and the Previs Builder.
// opts: { html, name, saveText, onSave(newHtml) -> Promise|void, onClose }
export function openOffline(opts) {
  var items = scan(opts.html), supply = {}, pending = items.filter(function (it) { return it.bundled; }).length, host = document.querySelector('.ember-tool') || document.body;
  var d = document.createElement('dialog');
  d.className = 'pp-dlg pp-big offl';
  d.setAttribute('aria-labelledby', 'offlT');
  host.appendChild(d);
  function close() { try { d.close(); } catch { /* closed */ } d.remove(); if (opts.onClose) opts.onClose(); }
  d.addEventListener('close', function () { if (d.isConnected) d.remove(); });
  function result() { return apply(opts.html, items, supply); }
  function draw() {
    var r = result(), need = items.filter(function (it) { return !supply[it.url]; });
    d.innerHTML = '<button type="button" class="dlg-x" aria-label="Close" data-x>✕</button><h2 id="offlT">Make offline: ' + esc(opts.name || 'page') + '</h2>' +
      (items.length
        ? '<p class="hint" style="margin-top:0">This page loads ' + items.length + ' thing' + (items.length === 1 ? '' : 's') + ' from the internet. Previs frames in the toolkit have no internet, so ' + (items.length === 1 ? 'it' : 'they') + ' won\'t load. Build each one into the file: jQuery is already in the toolkit; for the rest, choose the file (save it from your browser first), or drop several files here and they\'re matched by name.</p>' +
          '<div class="offl-drop" data-drop tabindex="0">Drop files here to match them by name, or <button type="button" data-many>choose files…</button><input type="file" multiple hidden data-manyin></div>' +
          '<table class="offl-list"><thead><tr><th>What</th><th>From</th><th>Status</th><th></th></tr></thead><tbody>' +
          items.map(function (it) {
            var g = supply[it.url];
            return '<tr><td>' + esc(it.label) + '</td><td class="offl-url" title="' + esc(it.url) + '">' + esc(it.url) + '</td><td>' +
              (g ? '<span class="badge ok">built in</span> <span class="hint">' + esc(g.from) + ' · ' + kb(g.size || 0) + '</span>' : it.bundled ? '<span class="badge info">toolkit has it</span>' : '<span class="badge warn">needs a file</span>') +
              '</td><td class="offl-act">' + (g ? '<button type="button" data-undo="' + it.key + '">Undo</button>' : (it.bundled ? '<button type="button" class="primary" data-bund="' + it.key + '">Use ' + esc(it.bundled.name) + '</button>' : '') + '<button type="button" data-pick="' + it.key + '">Choose file…</button>') +
              '<input type="file" hidden data-in="' + it.key + '"' + (it.kind === 'script' ? ' accept=".js"' : it.kind === 'style' ? ' accept=".css"' : '') + '></td></tr>';
          }).join('') + '</tbody></table>' +
          '<p class="hint" data-msg>' + (need.length ? need.length + ' still need' + (need.length === 1 ? 's' : '') + ' a file. You can save now and finish the rest later; anything left keeps its internet link.' : 'Everything is built in. The page will work with no internet.') + '</p>'
        : '<p>Nothing to do: this page doesn\'t load anything from the internet.</p>') +
      '<div class="pvview offl-prev" data-prev></div>' +
      '<div class="dlg-acts"><span class="hint">Preview runs sealed, as it will in the toolkit.</span><span class="sp"></span><button type="button" data-x>Cancel</button>' +
      (items.length ? '<button type="button" class="primary" data-save' + (r.done.length ? '' : ' disabled') + '>' + esc(opts.saveText || 'Save') + '</button>' : '') + '</div>';
    if (pending > 0) d.querySelector('[data-prev]').innerHTML = '<p class="hint" style="padding:10px">Adding jQuery…</p>';
    else {
      var f = document.createElement('iframe');
      f.setAttribute('sandbox', SANDBOX);
      f.title = 'Preview';
      f.srcdoc = sealed(r.html);
      d.querySelector('[data-prev]').appendChild(f);
    }
    wire();
  }
  function byKey(k) { return items.filter(function (it) { return it.key === k; })[0]; }
  function take(it, p) { return p.then(function (g) { supply[it.url] = g; draw(); }, function () { alert("Couldn't read that file."); }); }
  function matchFiles(files) {
    var hit = 0, miss = [];
    Array.prototype.forEach.call(files, function (f) {
      var n = f.name.toLowerCase(), its = items.filter(function (it) { return !supply[it.url] && it.name === n; });
      if (!its.length) its = items.filter(function (it) { return !supply[it.url] && it.name && (it.name.indexOf(n.replace(/\.[^.]+$/, '')) === 0 || n.indexOf(it.name.replace(/\.[^.]+$/, '')) === 0); });
      if (!its.length) { miss.push(f.name); return; }
      hit++;
      its.forEach(function (it) { take(it, fromFile(it, f)); });
    });
    if (miss.length) setTimeout(function () { var m = d.querySelector('[data-msg]'); if (m) m.textContent = "Couldn't match: " + miss.join(', ') + '. Use Choose file… on the right row.'; }, 50);
    return hit;
  }
  function wire() {
    d.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = close; });
    d.querySelectorAll('[data-bund]').forEach(function (b) { b.onclick = function () { var it = byKey(b.getAttribute('data-bund')); b.disabled = true; take(it, bundled(it)); }; });
    d.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { d.querySelector('[data-in="' + b.getAttribute('data-pick') + '"]').click(); }; });
    d.querySelectorAll('[data-in]').forEach(function (i) { i.onchange = function () { var it = byKey(i.getAttribute('data-in')); if (i.files[0]) take(it, fromFile(it, i.files[0])); }; });
    d.querySelectorAll('[data-undo]').forEach(function (b) { b.onclick = function () { delete supply[byKey(b.getAttribute('data-undo')).url]; draw(); }; });
    var many = d.querySelector('[data-many]'), manyIn = d.querySelector('[data-manyin]'), drop = d.querySelector('[data-drop]');
    if (many) many.onclick = function () { manyIn.click(); };
    if (manyIn) manyIn.onchange = function () { matchFiles(manyIn.files); };
    if (drop) {
      drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('on'); };
      drop.ondragleave = function () { drop.classList.remove('on'); };
      drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('on'); matchFiles(e.dataTransfer.files); };
    }
    var sv = d.querySelector('[data-save]');
    if (sv) sv.onclick = function () {
      var r = result();
      sv.disabled = true;
      Promise.resolve(opts.onSave(r.html, r)).then(close, function () { sv.disabled = false; alert("Couldn't save (browser storage full?)."); });
    };
  }
  draw();
  d.showModal();
  // jQuery: use the toolkit's copy straight away (Undo puts the link back)
  items.forEach(function (it) { if (it.bundled) take(it, bundled(it)).then(function () { pending--; draw(); }, function () { pending--; draw(); }); });
  return { items: items, close: close };
}
