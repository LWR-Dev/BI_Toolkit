// Report Log Reader, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { htmlSafe } from '@ember/template';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonNumberField from 'delphicanon/components/canon-number-field';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { analyse, guessRoles, lanes, fmt, dur, ROLES, EXEC_LOG_SQL, sample } from 'bi-toolkit/lib/report-log';
import { parse as parseTable } from 'bi-toolkit/lib/result-diff';

const SEV = { error: 'bad', warn: 'warn', info: 'info' };
const SHOW = [['all', 'All runs'], ['bad', 'Failures only']];
const MAXROWS = 1500;

export default class ReportLog extends Component {
  @tracked raw = '';
  @tracked header = true;
  @tracked o = { retry: 30, burst: 5, slow: 30 };
  @tracked picked = null; // role -> column index (or -1 for none); null = automatic
  @tracked show = 'all';
  @tracked hl = null; // run numbers highlighted from a finding
  @tracked gen = 0;
  sql = EXEC_LOG_SQL;

  setRaw = (v) => { this.raw = v; this.picked = null; this.hl = null; };
  setHeader = (v) => { this.header = v; this.picked = null; };
  setO = (k, v) => (this.o = { ...this.o, [k]: v });
  setShow = (i) => (this.show = SHOW[i][0]);
  loadSample = () => { this.raw = sample(); this.picked = null; this.hl = null; this.gen++; };
  clear = () => { this.raw = ''; this.picked = null; this.hl = null; this.gen++; };

  get table() { return parseTable(this.raw, this.header); }
  get auto() { const T = this.table; return T ? guessRoles(T.head, T.rows) : {}; }
  get roles() {
    const a = this.auto, p = this.picked, m = {};
    ROLES.forEach(([k]) => { const v = p && k in p ? p[k] : a[k]; if (v != null && v >= 0) m[k] = v; });
    return m;
  }
  get R() { return this.raw.trim() ? analyse(this.raw, { header: this.header, ...this.o }, this.roles) : null; }
  get colItems() { const T = this.table; return ['(none)'].concat(T ? T.head : []); }
  get roleRows() { const r = this.roles; return ROLES.map(([k, t]) => ({ k, t, i: r[k] == null ? 0 : r[k] + 1 })); }
  setRole = (k, i) => { const cur = { ...this.roles }; ROLES.forEach(([x]) => { if (!(x in cur)) cur[x] = -1; }); cur[k] = i - 1; this.picked = cur; };

  get tiles() {
    const R = this.R;
    return [
      { label: 'Runs', value: String(R.runs.length) },
      { label: 'Failed', value: String(R.fails) },
      { label: 'Reports', value: String(R.reports.length) },
      { label: 'From', value: fmt(R.first, true) || '-' },
      { label: 'To', value: fmt(R.lastT, true) || '-' },
    ];
  }
  get finds() { return this.R.F.map((f) => ({ ...f, cls: SEV[f.sev], label: f.sev === 'info' ? 'tip' : f.sev })); }
  get lanes() {
    const L = lanes(this.R, 14);
    return L ? L.map((l) => ({ ...l, dots: l.dots.map((d) => ({ ...d, style: htmlSafe('left:' + d.x.toFixed(2) + '%'), cls: d.bad ? (d.retried ? 'rl-dot bad retried' : 'rl-dot bad') : 'rl-dot' })) })) : null;
  }
  get axis() { const R = this.R; return R && R.first != null ? { a: fmt(R.first, true), b: fmt(R.lastT, true) } : null; }
  get reportRows() {
    return this.R.reports.map((r) => ({ ...r, last: fmt(r.last, true), lastFail: fmt(r.lastFail, true), avg: dur(r.avg), cls: r.fails ? (r.fails === r.runs ? 'baddish' : '') : '' }));
  }
  get runRows() {
    const hl = this.hl;
    let list = this.R.runs;
    if (hl) list = list.filter((x) => hl.includes(x.i));
    else if (this.show === 'bad') list = list.filter((x) => x.bad);
    return list.slice(0, MAXROWS).map((x) => ({ n: x.i, t: fmt(x.t, true), name: x.name, user: x.user, fmt: x.format, status: x.status || (x.bad ? 'failed' : 'ok'), ms: dur(x.ms), msg: x.msg, cls: x.bad ? 'rl-bad' : '', badge: x.bad ? (x.retriedOk ? 'warn' : 'bad') : 'ok', res: x.bad ? (x.retriedOk ? 'failed, then ok' : 'failed') : 'ok' }));
  }
  get runNote() {
    if (this.hl) return 'Showing the ' + this.hl.length + ' run(s) behind one finding.';
    const n = this.show === 'bad' ? this.R.fails : this.R.runs.length;
    return n > MAXROWS ? 'Showing the first ' + MAXROWS + ' of ' + n + '.' : '';
  }
  get showIndex() { return SHOW.findIndex((s) => s[0] === this.show); }
  showItems = SHOW.map((s) => s[1]);
  pick = (f) => { this.hl = f.runs.length ? f.runs : null; document.getElementById('rl-runs')?.scrollIntoView({ behavior: 'smooth' }); };
  unpick = () => (this.hl = null);
  copySql = () => navigator.clipboard && navigator.clipboard.writeText(this.sql);

  <template>
    <ToolPage @title="Report Log Reader" @steps={{5}}>
      <:lead>Paste rows from a report execution log to see what failed, when, and whether it's the report or the timing: failures that worked on a retry (a deploy or recompile still running), bursts across many reports, reports that never work, and slow runs.</:lead>
      <:howto>
        <ol>
          <li>Run a query against your log table in SSMS (SSRS's own <code>ExecutionLog3</code> query is below, or your MIS's report log table), select the results with headers (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>) and paste them here. CSV works too.</li>
          <li>Columns are matched by name (time, report, status, message, user, duration). Fix any that are wrong under <strong>Columns</strong>. You need at least a time, a report and a status or message.</li>
          <li>Start with <strong>What stands out</strong>. Click a finding to list just the runs behind it.</li>
          <li><strong>Timeline</strong> shows every run per report: red is a failure, amber is a failure that worked on a retry.</li>
          <li>Change <strong>Retry window</strong>, <strong>Burst window</strong> and <strong>Slow</strong> to suit. Nothing is uploaded.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Log rows" />
            <Remount @key={{this.gen}}><CanonTextArea @value={{this.raw}} @height={{220}} @placeholder="TimeStart&#9;ItemPath&#9;Status&#9;Message&#10;2026-10-12 09:31:40&#9;/Reports/Letter&#9;rsProcessingAborted&#9;…" @onChange={{this.setRaw}} spellcheck="false" data-test-raw /></Remount>
            <CanonRows>
              <CanonRow @title="First row is a header"><CanonSwitch @on={{this.header}} @onChange={{this.setHeader}} /></CanonRow>
              <CanonRow @title="Retry window" @detail="Minutes: failed, then worked within this" @form="flush"><CanonNumberField @value={{this.o.retry}} @min={{1}} @max={{1440}} @label="Retry window" @onChange={{fn this.setO "retry"}} /></CanonRow>
              <CanonRow @title="Burst window" @detail="Minutes: 3+ failures across reports" @form="flush"><CanonNumberField @value={{this.o.burst}} @min={{1}} @max={{240}} @label="Burst window" @onChange={{fn this.setO "burst"}} /></CanonRow>
              <CanonRow @title="Slow" @detail="Seconds" @form="flush"><CanonNumberField @value={{this.o.slow}} @min={{1}} @max={{3600}} @label="Slow" @onChange={{fn this.setO "slow"}} /></CanonRow>
            </CanonRows>
            <div class="acts2 even">
              <CanonButton @text="Load sample" @onClick={{this.loadSample}} />
              <CanonButton @text="Clear" @onClick={{this.clear}} />
            </div>
            <details>
              <summary>SQL for the SSRS execution log</summary>
              <p class="hint">Microsoft's <code>ExecutionLog3</code> view on the report server database. You need read access to it; ask your DBA if not.</p>
              <CanonCodeBlock @code={{this.sql}} @language="sql" />
            </details>
          </div>
          <div class="frame">
            <CanonHeading @text="Columns" />
            {{#if this.table}}
              <CanonRows>
                {{#each this.roleRows as |r|}}
                  <CanonRow @title={{r.t}} @form="flush"><CanonMenuCell @items={{this.colItems}} @selected={{r.i}} @label={{r.t}} @onChange={{fn this.setRole r.k}} /></CanonRow>
                {{/each}}
              </CanonRows>
            {{else}}
              <p class="hint">Paste some rows, or try <strong>Load sample</strong>.</p>
            {{/if}}
          </div>
        </div>

        {{#if this.R}}
          <div class="frame block" data-test-res>
            <CanonTiles @items={{this.tiles}} class="tiles-tone" />
          </div>

          <h2>What stands out</h2>
          {{#each this.finds as |f|}}
            <button type="button" class="frame ex {{f.cls}}b rl-find" data-test-find {{on "click" (fn this.pick f)}}>
              <span><span class="badge {{f.cls}}">{{f.label}}</span> <strong>{{f.title}}</strong></span>
              <span class="msg">{{f.msg}}</span>
            </button>
          {{else}}
            <div class="empty-note">Nothing stands out.</div>
          {{/each}}

          {{#if this.lanes}}
            <h2>Timeline</h2>
            <div class="frame rl-tl" data-test-timeline>
              {{#each this.lanes as |l|}}
                <div class="rl-lane"><span class="rl-name" title={{l.name}}>{{l.name}}</span><span class="rl-track">{{#each l.dots as |d|}}<i class={{d.cls}} style={{d.style}} title={{d.title}}></i>{{/each}}</span></div>
              {{/each}}
              <div class="rl-axis"><span></span><span class="rl-ends"><span>{{this.axis.a}}</span><span>{{this.axis.b}}</span></span></div>
              <p class="hint rl-key"><i class="rl-dot"></i> ok <i class="rl-dot bad retried"></i> failed, then ok on a retry <i class="rl-dot bad"></i> failed</p>
            </div>
          {{/if}}

          <h2>By report</h2>
          <div class="tablewrap" tabindex="0" role="region" aria-label="Runs by report">
            <table data-test-reports>
              <thead><tr><th>Report</th><th>Runs</th><th>Failed</th><th>Worked on retry</th><th>Last run</th><th>Last failure</th><th>Average time</th></tr></thead>
              <tbody>
                {{#each this.reportRows as |r|}}
                  <tr class={{r.cls}}><td title={{r.path}}>{{r.name}}</td><td class="num">{{r.runs}}</td><td class="num">{{r.fails}}</td><td class="num">{{r.retried}}</td><td class="nowrap">{{r.last}}</td><td class="nowrap">{{r.lastFail}}</td><td class="nowrap">{{r.avg}}</td></tr>
                {{/each}}
              </tbody>
            </table>
          </div>

          <h2 id="rl-runs">Runs</h2>
          <div class="acts2">
            {{#if this.hl}}<CanonButton @text="Show all runs again" @onClick={{this.unpick}} />{{else}}<CanonSegmented @items={{this.showItems}} @selected={{this.showIndex}} @onChange={{this.setShow}} />{{/if}}
          </div>
          {{#if this.runNote}}<p class="hint">{{this.runNote}}</p>{{/if}}
          <div class="tablewrap rl-runs" tabindex="0" role="region" aria-label="Runs">
            <table data-test-runs>
              <thead><tr><th>#</th><th>Time</th><th>Report</th><th>User</th><th>Format</th><th>Status</th><th>Result</th><th>Took</th><th>Message</th></tr></thead>
              <tbody>
                {{#each this.runRows as |x|}}
                  <tr class={{x.cls}}><td class="num">{{x.n}}</td><td class="nowrap">{{x.t}}</td><td>{{x.name}}</td><td>{{x.user}}</td><td>{{x.fmt}}</td><td class="mono">{{x.status}}</td><td><span class="badge {{x.badge}}">{{x.res}}</span></td><td class="nowrap">{{x.ms}}</td><td>{{x.msg}}</td></tr>
                {{/each}}
              </tbody>
            </table>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
