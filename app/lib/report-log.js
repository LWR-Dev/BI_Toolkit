// Report Log Reader: paste rows from a report execution log (SSRS ExecutionLog3, or any log table
// with a time, a report name and a status or message) and see a timeline, failures per report,
// and patterns: failed-then-worked retries (deploy / recompile timing), bursts, slow runs.
import { parse as parseTable } from './result-diff';

// Which column is which. Each role lists header names to look for (lower case, no spaces/underscores).
export const ROLES = [
  ['time', 'Time', ['timestart', 'starttime', 'start', 'logdate', 'logtime', 'datetime', 'time', 'date', 'created', 'createddate', 'timestamp', 'runtime', 'executiontime', 'requested', 'printed', 'printeddate']],
  ['end', 'End time', ['timeend', 'endtime', 'end', 'finished', 'completed']],
  ['report', 'Report', ['itempath', 'reportpath', 'report', 'reportname', 'reportid', 'name', 'path', 'item', 'catalogpath']],
  ['status', 'Status', ['status', 'result', 'outcome', 'state', 'success', 'errorcode', 'resultcode']],
  ['message', 'Message', ['message', 'error', 'errormessage', 'errortext', 'exception', 'details', 'detail', 'additionalinfo', 'notes', 'description']],
  ['user', 'User', ['username', 'user', 'requestedby', 'person', 'login', 'staff', 'createdby']],
  ['ms', 'Duration (ms)', ['duration', 'durationms', 'elapsed', 'ms', 'timetaken', 'totaltime']],
  ['format', 'Format', ['format', 'renderformat', 'exportformat', 'output']],
];
const OK_WORDS = /^(rssuccess|success|succeeded|ok|done|complete|completed|printed|true|1|0 errors?)$/i;
const BAD_WORDS = /(fail|error|exception|timeout|timed out|rs[a-z]+(error|exception|notfound|unavailable|invalid|denied)|cannot|could not|unable|denied|invalid|not found|aborted|cancel)/i;
const DEPLOY_WORDS = /(compil|deploy|upload|publish|definition|rdl|not found|itemnotfound|does not exist|being processed|in use|locked|snapshot)/i;

function key(s) { return String(s || '').toLowerCase().replace(/[\s_\-.]/g, ''); }
export function guessRoles(head, rows) {
  var map = {}, used = {};
  ROLES.forEach(function (r) {
    var hit = -1;
    r[2].forEach(function (w) { if (hit < 0) head.forEach(function (h, i) { if (hit < 0 && !used[i] && key(h) === w) hit = i; }); });
    if (hit < 0) head.forEach(function (h, i) { if (hit < 0 && !used[i] && r[2].some(function (w) { return w.length > 3 && key(h).indexOf(w) >= 0; })) hit = i; });
    if (hit >= 0) { map[r[0]] = hit; used[hit] = 1; }
  });
  // No time column by name? Take the first column whose values read as dates.
  if (map.time == null) head.forEach(function (h, i) { if (map.time == null && !used[i] && rows.slice(0, 20).filter(function (x) { return toTime(x[i]) != null; }).length >= Math.min(3, rows.length)) { map.time = i; used[i] = 1; } });
  return map;
}

// Dates as SQL Server / Excel / UK people write them
export function toTime(v) {
  v = String(v == null ? '' : v).trim();
  if (!v || /^null$/i.test(v)) return null;
  var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,7}))?)?/.exec(v);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), +(String(m[7] || 0) + '000').slice(0, 3)).getTime();
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i.exec(v); // dd/mm/yyyy hh:mm (UK)
  if (m) { var h = +m[4]; if (m[7]) h = (h % 12) + (/pm/i.test(m[7]) ? 12 : 0); var y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(y, +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)).getTime(); }
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(v); // 01-Sep-2026 10:00:00 (EBS)
  if (m) { var mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3; if (mo >= 0) return new Date(+m[3], mo, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime(); }
  return null;
}
export function fmt(t, withDate) {
  if (t == null) return '';
  var d = new Date(t), p = function (n) { return String(n).padStart(2, '0'); };
  return (withDate ? p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' : '') + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
export function dur(ms) {
  if (ms == null || isNaN(ms)) return '';
  if (ms < 1000) return Math.round(ms) + ' ms';
  if (ms < 60000) return (ms / 1000).toFixed(1) + ' s';
  if (ms < 3600000) return Math.floor(ms / 60000) + ' min ' + Math.round((ms % 60000) / 1000) + ' s';
  return (ms / 3600000).toFixed(1) + ' h';
}
function shortName(p) { p = String(p || '').trim(); var s = p.split(/[\\/]/).filter(Boolean); return s.length ? s[s.length - 1] : p || '(no name)'; }

// o: { header, retry (minutes), burst (minutes), slow (seconds) }
export function analyse(text, o, roles) {
  o = o || {};
  var T = parseTable(text, o.header !== false);
  if (!T || !T.rows.length) return null;
  var head = T.head, map = roles || guessRoles(head, T.rows);
  var col = function (r, k) { return map[k] == null ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim(); };
  var runs = [], noTime = 0;
  T.rows.forEach(function (r, i) {
    if (!r.some(function (x) { return String(x).trim(); })) return;
    var t = toTime(col(r, 'time')), te = toTime(col(r, 'end')), st = col(r, 'status'), msg = col(r, 'message');
    if (t == null) noTime++;
    var ms = map.ms != null && col(r, 'ms') !== '' && !isNaN(+col(r, 'ms')) ? +col(r, 'ms') : te != null && t != null ? te - t : null;
    var bad = st ? !OK_WORDS.test(st) && (BAD_WORDS.test(st) || /^-?[1-9]\d*$/.test(st) || /^false$/i.test(st)) : BAD_WORDS.test(msg) && !/^\s*(no errors?|0 errors?)\s*$/i.test(msg);
    if (st && /^rs[a-z]+$/i.test(st) && !OK_WORDS.test(st)) bad = true; // any SSRS status other than rsSuccess
    if (st && OK_WORDS.test(st)) bad = false;
    runs.push({ i: i + 1, t: t, ms: ms, report: col(r, 'report'), name: shortName(col(r, 'report')), status: st, msg: msg, user: col(r, 'user'), format: col(r, 'format'), bad: bad, row: r });
  });
  runs.sort(function (a, b) { return (a.t == null) - (b.t == null) || (a.t || 0) - (b.t || 0) || a.i - b.i; });

  var retryMs = (+o.retry || 30) * 60000, burstMs = (+o.burst || 5) * 60000, slowMs = (+o.slow || 30) * 1000;
  var byReport = {};
  runs.forEach(function (x) { (byReport[x.report || x.name] = byReport[x.report || x.name] || []).push(x); });

  var F = [];
  function add(sev, title, msg, runsIn) { F.push({ sev: sev, title: title, msg: msg, runs: (runsIn || []).map(function (x) { return x.i; }) }); }

  // Failed, then the same report worked a little later: timing (deploy/recompile, a lock, a nightly job)
  var retries = [];
  Object.keys(byReport).forEach(function (k) {
    var list = byReport[k];
    list.forEach(function (x, j) {
      if (!x.bad || x.t == null) return;
      for (var n = j + 1; n < list.length; n++) {
        var y = list[n]; if (y.t == null || y.t - x.t > retryMs) break;
        if (!y.bad) { retries.push({ fail: x, ok: y, gap: y.t - x.t }); x.retriedOk = y; break; }
      }
    });
  });
  var dep = retries.filter(function (r) { return DEPLOY_WORDS.test(r.fail.msg + ' ' + r.fail.status); }), oth = retries.filter(function (r) { return dep.indexOf(r) < 0; });
  function gaps(l) { return ' Gaps: ' + l.slice(0, 8).map(function (r) { return r.fail.name + ' ' + fmt(r.fail.t) + ' → ok ' + dur(r.gap) + ' later'; }).join('; ') + (l.length > 8 ? '…' : '') + '.'; }
  if (dep.length) add('warn', dep.length + ' failure' + (dep.length > 1 ? 's' : '') + ' during a deploy or recompile', 'The report failed with an error about compiling, publishing or loading its definition, then ran fine within ' + (+o.retry || 30) + ' minutes. That is timing, not the report: it was most likely still being published or recompiled (for example just after a deployment, before the report server had the new definition ready). Deploy outside busy times, or run the report once yourself straight after deploying.' + gaps(dep), dep.map(function (r) { return r.fail; }));
  if (oth.length) add('warn', oth.length + ' failure' + (oth.length > 1 ? 's' : '') + ' that worked on a retry', 'The same report failed and then ran fine within ' + (+o.retry || 30) + ' minutes. That points at timing rather than the report itself: for example the data source or server briefly unavailable, a table locked by an overnight job, or a report still recompiling after a deployment.' + gaps(oth), oth.map(function (r) { return r.fail; }));
  // Several different reports failing in the same few minutes
  var fails = runs.filter(function (x) { return x.bad && x.t != null; }), bursts = [];
  for (var a = 0; a < fails.length;) {
    var b = a; while (b + 1 < fails.length && fails[b + 1].t - fails[a].t <= burstMs) b++;
    var grp = fails.slice(a, b + 1), names = {}; grp.forEach(function (x) { names[x.report || x.name] = 1; });
    if (Object.keys(names).length >= 2 && grp.length >= 3) bursts.push(grp);
    a = b + 1;
  }
  bursts.forEach(function (g) {
    var n = {}; g.forEach(function (x) { n[x.name] = 1; });
    add('warn', 'Burst of failures at ' + fmt(g[0].t, true), g.length + ' failures across ' + Object.keys(n).length + ' reports between ' + fmt(g[0].t) + ' and ' + fmt(g[g.length - 1].t) + ' (' + Object.keys(n).slice(0, 6).join(', ') + '). When different reports fail together, look at what they share: the data source or server, a deployment, a database restore, or an overnight job running at that time.', g);
  });
  // Reports that never worked in this log
  Object.keys(byReport).forEach(function (k) {
    var list = byReport[k], bad = list.filter(function (x) { return x.bad; });
    if (!(bad.length && bad.length === list.length && list.length >= 2)) return;
    var gone = /itemnotfound|cannot be found|not found|does not exist/i.test(bad[0].status + ' ' + bad[0].msg);
    add('error', shortName(k) + ' failed every time', 'All ' + list.length + ' runs in this log failed' + (bad[0].msg ? ', first error: ' + bad[0].msg.slice(0, 220).replace(/[.\s]+$/, '') : '') + '. ' +
      (gone ? 'The report server can\'t find it: it was probably moved, renamed or deleted, and someone is still using an old link, bookmark, subscription or a screen button that points at the old path.' : 'That is a fault in the report, its parameters or its data source, not timing.'), bad);
  });
  // Same error text over and over
  var byMsg = {};
  fails.forEach(function (x) { var m = x.msg.replace(/\d+/g, '#').slice(0, 160); if (m) (byMsg[m] = byMsg[m] || []).push(x); });
  Object.keys(byMsg).forEach(function (m) { var l = byMsg[m]; if (l.length >= 3) add('info', 'Same error ' + l.length + ' times', '"' + l[0].msg.slice(0, 200) + '" in ' + Object.keys(l.reduce(function (a2, x) { a2[x.name] = 1; return a2; }, {})).join(', ') + '.', l); });
  // Slow runs
  var slow = runs.filter(function (x) { return x.ms != null && x.ms >= slowMs; });
  if (slow.length) add('info', slow.length + ' slow run' + (slow.length > 1 ? 's' : '') + ' (over ' + (+o.slow || 30) + ' s)', 'Slowest: ' + slow.slice().sort(function (p, q) { return q.ms - p.ms; }).slice(0, 5).map(function (x) { return x.name + ' ' + dur(x.ms) + ' at ' + fmt(x.t); }).join('; ') + '. Use the Query Plan Reader on the dataset SQL, or check what else ran at the same time.', slow);
  if (noTime) add('info', noTime + ' row' + (noTime > 1 ? 's' : '') + ' with no time I could read', 'Pick the right Time column, or check the date format (yyyy-mm-dd hh:mm:ss and dd/mm/yyyy hh:mm both work).', []);
  if (map.status == null && map.message == null) add('warn', 'No status or message column', "I can't tell which runs failed. Pick the Status or Message column under Columns.", []);
  F.sort(function (p, q) { var s = { error: 0, warn: 1, info: 2 }; return s[p.sev] - s[q.sev]; });

  var reports = Object.keys(byReport).map(function (k) {
    var l = byReport[k], b = l.filter(function (x) { return x.bad; }), ms = l.filter(function (x) { return x.ms != null; });
    return { key: k, name: shortName(k), path: k, runs: l.length, fails: b.length, retried: b.filter(function (x) { return x.retriedOk; }).length,
      last: l.reduce(function (m, x) { return x.t != null && (m == null || x.t > m) ? x.t : m; }, null), lastFail: b.reduce(function (m, x) { return x.t != null && (m == null || x.t > m) ? x.t : m; }, null),
      avg: ms.length ? ms.reduce(function (s, x) { return s + x.ms; }, 0) / ms.length : null };
  }).sort(function (p, q) { return q.fails - p.fails || q.runs - p.runs; });
  var ts = runs.filter(function (x) { return x.t != null; });
  return { head: head, map: map, runs: runs, reports: reports, F: F, first: ts.length ? ts[0].t : null, lastT: ts.length ? ts[ts.length - 1].t : null, fails: runs.filter(function (x) { return x.bad; }).length };
}

// Lanes for the timeline drawing: one per report, dots positioned by time
export function lanes(R, max) {
  if (!R || R.first == null) return null;
  var span = Math.max(60000, R.lastT - R.first);
  return R.reports.slice(0, max || 12).map(function (rp) {
    return { name: rp.name, dots: R.runs.filter(function (x) { return (x.report || x.name) === rp.key && x.t != null; }).map(function (x) { return { x: ((x.t - R.first) / span) * 100, bad: x.bad, retried: !!x.retriedOk, title: fmt(x.t, true) + ' · ' + (x.bad ? 'failed' : 'ok') + (x.msg ? ' · ' + x.msg.slice(0, 120) : '') }; }) };
  });
}

// Microsoft's documented ExecutionLog3 view on the report server database
export const EXEC_LOG_SQL = "-- SSRS: recent runs from the report server's own log (needs read access to ReportServer)\nSELECT TOP (5000)\n    el.TimeStart, el.TimeEnd, el.ItemPath, el.UserName, el.Format, el.Status,\n    el.TimeDataRetrieval + el.TimeProcessing + el.TimeRendering AS DurationMs,\n    el.ItemAction, el.Source, el.[RowCount]\nFROM ReportServer.dbo.ExecutionLog3 AS el\nWHERE el.TimeStart >= DATEADD(DAY, -7, GETDATE())\n--  AND el.ItemPath LIKE '%My report%'\nORDER BY el.TimeStart;";

// Made-up sample, shaped like ExecutionLog3
export function sample() {
  var L = ['TimeStart\tTimeEnd\tItemPath\tUserName\tFormat\tStatus\tDurationMs\tMessage'];
  function row(d, h, m, s, path, user, fmtx, st, ms, msg) {
    var t = new Date(2026, 9, d, h, m, s), e = new Date(t.getTime() + ms), p = function (n) { return String(n).padStart(2, '0'); }, f = function (x) { return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()) + ' ' + p(x.getHours()) + ':' + p(x.getMinutes()) + ':' + p(x.getSeconds()) + '.000'; };
    L.push([f(t), f(e), path, user, fmtx, st, ms, msg || ''].join('\t'));
  }
  row(12, 8, 55, 2, '/Demo/Learner List', 'DEMO\\staff01', 'RPL', 'rsSuccess', 2400);
  row(12, 9, 0, 14, '/Demo/Welcome Letter', 'DEMO\\staff02', 'PDF', 'rsSuccess', 3100);
  row(12, 9, 31, 40, '/Demo/Welcome Letter', 'DEMO\\staff02', 'PDF', 'rsProcessingAborted', 900, 'The report definition is being compiled; the item could not be loaded.');
  row(12, 9, 32, 5, '/Demo/Welcome Letter', 'DEMO\\staff03', 'PDF', 'rsProcessingAborted', 850, 'The report definition is being compiled; the item could not be loaded.');
  row(12, 9, 36, 50, '/Demo/Welcome Letter', 'DEMO\\staff02', 'PDF', 'rsSuccess', 3300);
  row(12, 10, 2, 0, '/Demo/Attendance by Course', 'DEMO\\staff04', 'EXCELOPENXML', 'rsSuccess', 41500);
  row(12, 10, 15, 30, '/Demo/Attendance by Course', 'DEMO\\staff05', 'RPL', 'rsSuccess', 38200);
  row(12, 13, 0, 1, '/Demo/Learner List', 'DEMO\\staff01', 'RPL', 'rsErrorOpeningConnection', 15000, 'Cannot create a connection to data source EBS_DEMO.');
  row(12, 13, 0, 40, '/Demo/Attendance by Course', 'DEMO\\staff04', 'RPL', 'rsErrorOpeningConnection', 15000, 'Cannot create a connection to data source EBS_DEMO.');
  row(12, 13, 1, 12, '/Demo/Welcome Letter', 'DEMO\\staff03', 'PDF', 'rsErrorOpeningConnection', 15000, 'Cannot create a connection to data source EBS_DEMO.');
  row(12, 13, 2, 30, '/Demo/Course Summary', 'DEMO\\staff06', 'RPL', 'rsErrorOpeningConnection', 15000, 'Cannot create a connection to data source EBS_DEMO.');
  row(12, 13, 20, 0, '/Demo/Learner List', 'DEMO\\staff01', 'RPL', 'rsSuccess', 2600);
  row(12, 14, 5, 9, '/Demo/Old Bursary Report', 'DEMO\\staff07', 'RPL', 'rsItemNotFound', 120, "The item '/Demo/Old Bursary Report' cannot be found.");
  row(12, 14, 6, 30, '/Demo/Old Bursary Report', 'DEMO\\staff07', 'RPL', 'rsItemNotFound', 110, "The item '/Demo/Old Bursary Report' cannot be found.");
  row(12, 15, 40, 0, '/Demo/Course Summary', 'DEMO\\staff06', 'PDF', 'rsSuccess', 5200);
  return L.join('\n');
}
