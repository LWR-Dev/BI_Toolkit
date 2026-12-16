// Fake Learner Generator, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonNumberField from 'delphicanon/components/canon-number-field';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import { generate, verify, toCsv, toJson, toSql, COLUMNS, AGE_MIXES, currentYear, yearLabel } from 'bi-toolkit/lib/fake-learners';

const FORMATS = [['csv', 'CSV'], ['tsv', 'Tab (Excel paste)'], ['sql', 'SQL'], ['json', 'JSON']];
const KEY = 'bitk.fakelearners.v1';
const PREVIEW = 25;
const isSql = (f) => f === 'sql';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export default class FakeLearners extends Component {
  constructor() {
    super(...arguments);
    const s = load() || {};
    const cols = {};
    COLUMNS.forEach((c) => (cols[c[0]] = s.cols && c[0] in s.cols ? !!s.cols[c[0]] : c[2]));
    this.o = { count: 50, seed: 'demo', year: currentYear(), mix: 'mixed', prefix: 'TST', startNo: 1, table: '#FakeLearners', ...(s.o || {}) };
    this.cols = cols;
    this.fmt = s.fmt || 'csv';
  }
  @tracked o;
  @tracked cols;
  @tracked fmt;

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify({ o: this.o, cols: this.cols, fmt: this.fmt })); } catch { /* storage off */ }
  }
  setO = (k, v) => { this.o = { ...this.o, [k]: v }; this.persist(); };
  setCol = (k, v) => { this.cols = { ...this.cols, [k]: v }; this.persist(); };
  setFmt = (i) => { this.fmt = FORMATS[i][0]; this.persist(); };
  setMix = (i) => this.setO('mix', AGE_MIXES[i][0]);
  setYear = (i) => this.setO('year', this.years[i]);
  newSeed = () => this.setO('seed', Math.random().toString(36).slice(2, 8));
  allCols = (on) => { const c = {}; COLUMNS.forEach((x) => (c[x[0]] = on || x[0] === 'ref')); this.cols = c; this.persist(); };
  colsOn = () => this.allCols(true);
  colsMin = () => this.allCols(false);

  get years() { const y = currentYear(); return [y - 2, y - 1, y, y + 1]; }
  get yearItems() { return this.years.map(yearLabel); }
  get yearIndex() { return Math.max(0, this.years.indexOf(+this.o.year)); }
  get mixItems() { return AGE_MIXES.map((m) => m[1]); }
  get mixIndex() { return Math.max(0, AGE_MIXES.findIndex((m) => m[0] === this.o.mix)); }
  get fmtItems() { return FORMATS.map((f) => f[1]); }
  get fmtIndex() { return Math.max(0, FORMATS.findIndex((f) => f[0] === this.fmt)); }
  get switches() { return COLUMNS.map((c) => ({ k: c[0], t: c[1], on: !!this.cols[c[0]] })); }
  get heads() { return COLUMNS.filter((c) => this.cols[c[0]]); }
  get headNames() { return this.heads.map((c) => c[1]); }

  get rows() {
    const k = JSON.stringify(this.o);
    if (this._k !== k) { this._k = k; this._rows = generate(this.o); }
    return this._rows;
  }
  get tiles() {
    const r = this.rows, n = r.length || 1, pct = (f) => Math.round((r.filter(f).length / n) * 100) + '%';
    return [
      { label: 'Learners', value: String(r.length) },
      { label: '16-18', value: pct((x) => x.age <= 18) },
      { label: 'Need maths / English', value: pct((x) => x.maths) + ' / ' + pct((x) => x.eng) },
      { label: 'Avg attendance', value: (r.reduce((a, x) => a + x.att, 0) / n).toFixed(1) + '%' },
      { label: 'Fail ILR format checks', value: String(verify(r)) },
    ];
  }
  get preview() { const h = this.heads; return this.rows.slice(0, PREVIEW).map((x) => h.map((c) => (x[c[0]] === '' ? '' : String(x[c[0]])))); }
  get more() { return this.rows.length > PREVIEW ? 'Showing the first ' + PREVIEW + ' of ' + this.rows.length + '. Copy or download for the lot.' : ''; }
  get out() {
    const r = this.rows, c = this.cols;
    if (this.fmt === 'sql') return toSql(r, c, this.o.table);
    if (this.fmt === 'json') return toJson(r, c);
    return toCsv(r, c, this.fmt === 'tsv' ? '\t' : ',');
  }
  get lang() { return this.fmt === 'sql' ? 'sql' : this.fmt === 'json' ? 'json' : 'text'; }
  get shown() { const t = this.out; return t.length > 60000 ? t.slice(0, 60000) + '\n… (cut short here; Copy and Download include everything)' : t; }
  copy = () => navigator.clipboard && navigator.clipboard.writeText(this.out);
  download = () => {
    const ext = { csv: 'csv', tsv: 'tsv', sql: 'sql', json: 'json' }[this.fmt];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.out], { type: 'text/plain' }));
    a.download = 'fake-learners-' + yearLabel(+this.o.year).replace('/', '-') + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  <template>
    <ToolPage @title="Fake Learner Generator" @steps={{5}}>
      <:lead>Make up FE learners for testing screens and reports, demos, training and interview exercises: names, ULNs that pass the check digit, dates of birth that match the age band, courses, maths and English, attendance and support flags. Nobody in it is real.</:lead>
      <:howto>
        <ol>
          <li>Pick how many learners, the <strong>academic year</strong> and the <strong>age mix</strong>. Ages are worked out at 31 August, as the ILR does.</li>
          <li>The <strong>seed</strong> makes it repeatable: the same seed and settings always give the same learners, so a test can be rerun. Click <strong>New seed</strong> for a different set.</li>
          <li>Turn columns on or off. Support flags (EHCP, high needs, free meals, bursary, care leaver) are off by default.</li>
          <li>Pick the output: <strong>CSV</strong>, <strong>Tab</strong> (pastes straight into Excel), <strong>SQL</strong> (a table plus INSERTs in batches of 1,000) or <strong>JSON</strong>.</li>
          <li><strong>Copy</strong> or <strong>Download</strong>. Check ULNs, NI numbers and postcodes in the Learner Digit Checker if you want to see the rules.</li>
        </ol>
        <p>Everything is invented in your browser. Emails use example.com and phone numbers use the 07700 900xxx range set aside for TV and film. Postcodes use made-up Z areas. Course codes are invented, not real learning aim references. A random ULN or NI number could, by chance, match a real one, but nothing ties it to a person.</p>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Learners" />
            <CanonRows>
              <CanonRow @title="How many" @detail="Up to 10,000" @form="flush"><CanonNumberField @value={{this.o.count}} @min={{1}} @max={{10000}} @step={{10}} @label="How many" @onChange={{fn this.setO "count"}} data-test-count /></CanonRow>
              <CanonRow @title="Academic year" @form="flush"><CanonMenuCell @items={{this.yearItems}} @selected={{this.yearIndex}} @label="Academic year" @onChange={{this.setYear}} /></CanonRow>
              <CanonRow @title="Age mix" @form="flush"><CanonMenuCell @items={{this.mixItems}} @selected={{this.mixIndex}} @label="Age mix" @onChange={{this.setMix}} /></CanonRow>
              <CanonRow @title="Seed" @detail="Same seed = same learners" @form="flush"><CanonTextCell @value={{this.o.seed}} @onChange={{fn this.setO "seed"}} data-test-seed /></CanonRow>
              <CanonRow @title="Learner ref prefix" @form="flush"><CanonTextCell @value={{this.o.prefix}} @placeholder="TST" @onChange={{fn this.setO "prefix"}} /></CanonRow>
              <CanonRow @title="First number" @form="flush"><CanonNumberField @value={{this.o.startNo}} @min={{1}} @max={{9999999}} @label="First number" @onChange={{fn this.setO "startNo"}} /></CanonRow>
            </CanonRows>
            <div class="acts2 even"><CanonButton @text="New seed" @onClick={{this.newSeed}} data-test-newseed /></div>
            <CanonHeading @text="Columns" />
            <div class="acts2 even">
              <CanonButton @text="All columns" @onClick={{this.colsOn}} />
              <CanonButton @text="Just the ref" @onClick={{this.colsMin}} />
            </div>
            <CanonRows>
              {{#each this.switches as |s|}}
                <CanonRow @title={{s.t}}><CanonSwitch @on={{s.on}} @onChange={{fn this.setCol s.k}} /></CanonRow>
              {{/each}}
            </CanonRows>
          </div>
          <div class="frame">
            <CanonHeading @text="Result" />
            <CanonTiles @items={{this.tiles}} class="tiles-tone" data-test-tiles />
            <div class="tablewrap fl-prev" tabindex="0" role="region" aria-label="Preview of the learners">
              <table data-test-preview>
                <thead><tr>{{#each this.headNames as |h|}}<th>{{h}}</th>{{/each}}</tr></thead>
                <tbody>{{#each this.preview as |row|}}<tr>{{#each row as |v|}}<td class="nowrap">{{v}}</td>{{/each}}</tr>{{/each}}</tbody>
              </table>
            </div>
            {{#if this.more}}<p class="hint">{{this.more}}</p>{{/if}}
            <CanonHeading @text="Output" />
            <CanonSegmented @items={{this.fmtItems}} @selected={{this.fmtIndex}} @onChange={{this.setFmt}} />
            {{#if (isSql this.fmt)}}
              <CanonRows><CanonRow @title="Table name" @detail="# for a temp table" @form="flush"><CanonTextCell @value={{this.o.table}} @placeholder="#FakeLearners" @onChange={{fn this.setO "table"}} /></CanonRow></CanonRows>
            {{/if}}
            <div class="acts2 even">
              <CanonButton @text="Download" @onClick={{this.download}} />
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
            </div>
            <CanonCodeBlock @code={{this.shown}} @language={{this.lang}} @maxHeight={{420}} data-test-out />
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
