// Palette to Theme, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { htmlSafe } from '@ember/template';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { SAMPLE, parseColours, autoRoles, build, toScss, toCss, toPowerBi, toSsrs, checks, grid, slug, contrast } from 'bi-toolkit/lib/palette-theme';

const KEY = 'bitk.palette-theme.v1';
const OUTS = [['scss', 'SCSS'], ['css', 'CSS'], ['pbi', 'Power BI'], ['pbid', 'Power BI dark'], ['ssrs', 'SSRS']];
const ROLES = [['bg', 'Background'], ['text', 'Text'], ['primary', 'Primary'], ['accent', 'Accent']];
const css = (s) => htmlSafe(s);
function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export default class PaletteTheme extends Component {
  constructor() {
    super(...arguments);
    const s = load() || {};
    this.raw = s.raw != null ? s.raw : SAMPLE;
    this.name = s.name || 'Brand';
    this.out = s.out || 'scss';
    this.picked = s.picked || null;
  }
  @tracked raw;
  @tracked name;
  @tracked out;
  @tracked picked; // { bg, text, primary, accent } indexes, or null = automatic
  @tracked gen = 0;

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify({ raw: this.raw, name: this.name, out: this.out, picked: this.picked })); } catch { /* storage off */ }
  }
  setRaw = (v) => { this.raw = v; this.picked = null; this.persist(); };
  setName = (v) => { this.name = v; this.persist(); };
  setOut = (i) => { this.out = OUTS[i][0]; this.persist(); };
  setRole = (k, i) => { this.picked = { ...this.roles, [k]: i }; this.persist(); };
  auto = () => { this.picked = null; this.persist(); };
  sample = () => { this.raw = SAMPLE; this.picked = null; this.gen++; this.persist(); };

  get cols() { return parseColours(this.raw); }
  get roles() {
    const a = autoRoles(this.cols), p = this.picked, n = this.cols.length;
    if (!p) return a;
    const ok = (i) => Number.isInteger(i) && i >= 0 && i < n;
    return { bg: ok(p.bg) ? p.bg : a.bg, text: ok(p.text) ? p.text : a.text, primary: ok(p.primary) ? p.primary : a.primary, accent: ok(p.accent) ? p.accent : a.accent };
  }
  get theme() { return build(this.cols, this.roles); }
  get swatches() {
    return this.cols.map((c) => ({ ...c, style: css('background:' + c.hex + ';color:' + (contrast('#ffffff', c.hex) >= contrast('#111111', c.hex) ? '#ffffff' : '#111111')) }));
  }
  get colourNames() { return this.cols.map((c) => c.name + '  ' + c.hex); }
  get roleRows() { return ROLES.map(([k, t]) => ({ k, t, i: this.roles[k] })); }
  get outItems() { return OUTS.map((o) => o[1]); }
  get outIndex() { return Math.max(0, OUTS.findIndex((o) => o[0] === this.out)); }
  get code() {
    const c = this.cols, t = this.theme;
    if (!c.length) return '';
    if (this.out === 'css') return toCss(c, t, this.name);
    if (this.out === 'pbi') return toPowerBi(t, this.name, false);
    if (this.out === 'pbid') return toPowerBi(t, this.name, true);
    if (this.out === 'ssrs') return toSsrs(t);
    return toScss(c, t, this.name);
  }
  get lang() { return /pbi/.test(this.out) ? 'json' : this.out === 'ssrs' ? 'xml' : 'css'; }
  get fileName() {
    const b = slug(this.name);
    return { scss: '_' + b + '-theme.scss', css: b + '-theme.css', pbi: b + '-powerbi.json', pbid: b + '-powerbi-dark.json', ssrs: b + '-ssrs.txt' }[this.out];
  }
  get previews() {
    const t = this.theme;
    return [['Light', t.light], ['Dark', t.dark]].map(([label, s]) => ({
      label,
      box: css('background:' + s.bg + ';color:' + s.text + ';border:1px solid ' + s.border),
      card: css('background:' + s.surface + ';border:1px solid ' + s.border),
      muted: css('color:' + s.muted),
      link: css('color:' + s.link),
      btn: css('background:' + s.primary + ';color:' + s.onPrimary),
      btn2: css('border:1px solid ' + s.accent + ';color:' + s.text),
      bars: t.data.slice(0, 6).map((h, i) => css('background:' + h + ';height:' + (30 + ((i * 37) % 55)) + 'px')),
    }));
  }
  get checkRows() {
    return checks(this.cols, this.theme).map((r) => ({ ...r, ratio: r.ratio.toFixed(2) + ':1', needs: r.need + ':1', chip: css('background:' + r.bg + ';color:' + r.fg + ';border:1px solid ' + r.fg), cls: r.pass ? 'ok' : 'bad', res: r.pass ? (r.aaa ? 'AAA' : 'Pass') : 'Fails' }));
  }
  get fails() { return this.checkRows.filter((r) => !r.pass).length; }
  get summary() { const f = this.fails; return f ? f + ' pair' + (f === 1 ? '' : 's') + ' below the WCAG 2.2 minimum' : 'Every pair meets WCAG 2.2 AA'; }
  get gridRows() {
    return grid(this.cols).map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c, style: css('background:' + c.bg + ';color:' + c.fg), label: c.same ? '' : c.r.toFixed(1), title: c.fg + ' on ' + c.bg + ': ' + c.r.toFixed(2) + ':1' + (c.grade ? ' (' + c.grade + ')' : ' (fails)'), cls: c.same ? 'same' : c.grade ? '' : 'low' })) }));
  }
  copy = () => navigator.clipboard && navigator.clipboard.writeText(this.code);
  download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.code], { type: 'text/plain' }));
    a.download = this.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  <template>
    <ToolPage @title="Palette to Theme" @steps={{5}}>
      <:lead>Paste a colour palette and get matching SCSS or CSS variables with a dark mode, a Power BI report theme, SSRS chart colours, and a contrast check so text stays readable.</:lead>
      <:howto>
        <ol>
          <li>Paste your colours, one per line, with or without a name: <code>Primary #1f5fa8</code>. Hex (<code>#1f5fa8</code>, <code>#fa8</code>) and <code>rgb(31, 95, 168)</code> both work.</li>
          <li>The tool picks roles for you (lightest = background, darkest = text, the boldest readable colour = primary). Change any of them under <strong>Roles</strong>.</li>
          <li>A dark mode is worked out from the same colours, with primary and accent lightened where they'd be too dim on a dark background.</li>
          <li>Check <strong>Contrast</strong>: text needs 4.5:1, icons, chart bars and other shapes need 3:1 (WCAG 2.2 AA).</li>
          <li>Pick the output and <strong>Copy</strong> or <strong>Download</strong>. In Power BI Desktop: View › Themes › Browse for themes, then pick the .json.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Palette" />
            <Remount @key={{this.gen}}><CanonTextArea @value={{this.raw}} @height={{180}} @placeholder="Primary #1f5fa8&#10;Accent #f28c28&#10;Paper #ffffff" @onChange={{this.setRaw}} spellcheck="false" data-test-raw /></Remount>
            <div class="pt-swatches" data-test-swatches>
              {{#each this.swatches as |c|}}<div class="pt-sw" style={{c.style}}><b>{{c.name}}</b><span>{{c.hex}}</span></div>{{else}}<p class="hint">No colours found yet.</p>{{/each}}
            </div>
            <CanonRows>
              <CanonRow @title="Theme name" @detail="Used for variable names and the Power BI theme" @form="flush"><CanonTextCell @value={{this.name}} @onChange={{this.setName}} /></CanonRow>
            </CanonRows>
            {{#if this.cols.length}}
              <CanonHeading @text="Roles" />
              <CanonRows>
                {{#each this.roleRows as |r|}}
                  <CanonRow @title={{r.t}} @form="flush"><CanonMenuCell @items={{this.colourNames}} @selected={{r.i}} @label={{r.t}} @onChange={{fn this.setRole r.k}} /></CanonRow>
                {{/each}}
              </CanonRows>
            {{/if}}
            <div class="acts2 even">
              <CanonButton @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text="Pick roles for me" @onClick={{this.auto}} />
            </div>
          </div>
          <div class="frame">
            <CanonHeading @text="Preview" />
            <div class="pt-prevs">
              {{#each this.previews as |pv|}}
                <div class="pt-prev" style={{pv.box}} data-test-prev>
                  <div class="pt-k" style={{pv.muted}}>{{pv.label}}</div>
                  <div class="pt-card" style={{pv.card}}>
                    <strong>Attendance this week</strong>
                    <p style={{pv.muted}}>Muted text for notes and labels.</p>
                    <p>Body text with <span style={{pv.link}}>a link</span>.</p>
                    <div class="pt-bars">{{#each pv.bars as |b|}}<i style={{b}}></i>{{/each}}</div>
                    <span class="pt-btn" style={{pv.btn}}>Primary button</span> <span class="pt-btn" style={{pv.btn2}}>Accent outline</span>
                  </div>
                </div>
              {{/each}}
            </div>
            <CanonHeading @text="Output" />
            <CanonSegmented @items={{this.outItems}} @selected={{this.outIndex}} @onChange={{this.setOut}} />
            <div class="acts2 even">
              <CanonButton @text="Download" @onClick={{this.download}} />
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
            </div>
            <CanonCodeBlock @code={{this.code}} @language={{this.lang}} @maxHeight={{420}} data-test-out />
          </div>
        </div>

        {{#if this.cols.length}}
          <div class="frame block">
            <CanonHeading @text="Contrast" />
            <p class={{if this.fails "warn" "ok"}} data-test-summary>{{this.summary}}</p>
            <div class="tablewrap" tabindex="0" role="region" aria-label="Contrast checks">
              <table class="pt-check" data-test-checks>
                <thead><tr><th>Pair</th><th>Sample</th><th>Ratio</th><th>Needs</th><th>Result</th></tr></thead>
                <tbody>
                  {{#each this.checkRows as |r|}}
                    <tr><td>{{r.what}}</td><td><span class="pt-chip" style={{r.chip}} aria-hidden="true"></span></td><td class="num">{{r.ratio}}</td><td class="num">{{r.needs}}</td><td><span class="badge {{r.cls}}">{{r.res}}</span></td></tr>
                  {{/each}}
                </tbody>
              </table>
            </div>
            <details>
              <summary>Every colour against every other</summary>
              <p class="hint">Row = text colour, column = background. Numbers are the contrast ratio; struck-through cells are under 3:1.</p>
              <div class="tablewrap" tabindex="0" role="region" aria-label="Contrast grid">
                <table class="pt-grid">
                  <thead><tr><th></th>{{#each this.cols as |c|}}<th>{{c.name}}</th>{{/each}}</tr></thead>
                  <tbody>
                    {{#each this.gridRows as |r|}}
                      <tr><th>{{r.name}}</th>{{#each r.cells as |c|}}<td class={{c.cls}} style={{c.style}} title={{c.title}}>{{c.label}}</td>{{/each}}</tr>
                    {{/each}}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}

