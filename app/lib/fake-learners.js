// Fake Learner Generator: made-up FE learners for testing, demos, interview exercises and example data.
// Everything is invented: names from short common-name lists, ULNs that pass the check digit, reserved
// example emails (example.com) and drama phone numbers (07700 900xxx). Same seed = same learners.
import { uln as checkUln, ni as checkNi, pc as checkPc } from './digits';

// Small seeded random generator (mulberry32)
export function rng(seed) {
  var a = hashSeed(seed);
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(s) { s = String(s == null ? '' : s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const FIRST_F = ['Amelia', 'Olivia', 'Isla', 'Ava', 'Mia', 'Ivy', 'Lily', 'Isabella', 'Rosie', 'Sophia', 'Grace', 'Freya', 'Poppy', 'Evie', 'Ella', 'Willow', 'Daisy', 'Emily', 'Chloe', 'Maya', 'Zara', 'Aisha', 'Hana', 'Leah', 'Ruby', 'Erin', 'Holly', 'Megan', 'Jessica', 'Lucy', 'Niamh', 'Ania', 'Julia', 'Elena', 'Priya', 'Sienna', 'Harriet', 'Phoebe', 'Imogen', 'Esme'];
const FIRST_M = ['Oliver', 'George', 'Noah', 'Arthur', 'Leo', 'Muhammad', 'Harry', 'Oscar', 'Archie', 'Henry', 'Jack', 'Theo', 'Freddie', 'Charlie', 'Alfie', 'Jacob', 'Thomas', 'Ethan', 'Isaac', 'Joshua', 'Mason', 'Lucas', 'Max', 'Finley', 'Reuben', 'Kai', 'Ryan', 'Adam', 'Daniel', 'Tyler', 'Callum', 'Kacper', 'Jakub', 'Mateo', 'Ravi', 'Owen', 'Lewis', 'Dylan', 'Samuel', 'Elliot'];
const LAST = ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Patel', 'Robinson', 'Wright', 'Thompson', 'Evans', 'Walker', 'White', 'Roberts', 'Green', 'Hall', 'Thomas', 'Clarke', 'Jackson', 'Wood', 'Harris', 'Edwards', 'Turner', 'Martin', 'Cooper', 'Hill', 'Ward', 'Hughes', 'Moore', 'Clark', 'King', 'Harrison', 'Lewis', 'Baker', 'Lee', 'Allen', 'Morris', 'Khan', 'Scott', 'Watson', 'Davis', 'Parker', 'James', 'Bennett', 'Young', 'Phillips', 'Richardson', 'Mitchell', 'Bailey', 'Carter', 'Cook', 'Singh', 'Shaw', 'Bell', 'Collins', 'Morgan', 'Kelly', 'Begum', 'Nowak', 'Kowalski', 'Ali', 'Murphy', 'Price', 'Fisher'];

// Made-up courses (titles and codes are invented; codes are not real learning aim references)
export const COURSES = [
  { code: 'ZBUS3EXD', title: 'Level 3 Extended Diploma in Business', level: '3', ssa: 'Business' },
  { code: 'ZHSC3DIP', title: 'Level 3 Diploma in Health and Social Care', level: '3', ssa: 'Health' },
  { code: 'ZCMP3EXD', title: 'Level 3 Extended Diploma in Computing', level: '3', ssa: 'ICT' },
  { code: 'ZSPT3DIP', title: 'Level 3 Diploma in Sport', level: '3', ssa: 'Sport' },
  { code: 'ZCON2DIP', title: 'Level 2 Diploma in Site Carpentry', level: '2', ssa: 'Construction' },
  { code: 'ZELE2DIP', title: 'Level 2 Diploma in Electrical Installation', level: '2', ssa: 'Construction' },
  { code: 'ZMVM2DIP', title: 'Level 2 Diploma in Light Vehicle Maintenance', level: '2', ssa: 'Engineering' },
  { code: 'ZHAB2DIP', title: 'Level 2 Diploma in Hairdressing', level: '2', ssa: 'Hair and Beauty' },
  { code: 'ZCAT1DIP', title: 'Level 1 Diploma in Professional Cookery', level: '1', ssa: 'Hospitality' },
  { code: 'ZPUB2DIP', title: 'Level 2 Diploma in Public Services', level: '2', ssa: 'Public Services' },
  { code: 'ZART3EXD', title: 'Level 3 Extended Diploma in Art and Design', level: '3', ssa: 'Creative' },
  { code: 'ZEDU1STD', title: 'Entry Level Study Programme', level: 'E', ssa: 'Foundation' },
  { code: 'ZACC3AAT', title: 'Level 3 Diploma in Accounting', level: '3', ssa: 'Business', adult: true },
  { code: 'ZESL1ESO', title: 'ESOL Entry 3 Reading, Writing and Speaking', level: 'E', ssa: 'ESOL', adult: true },
  { code: 'ZACC0ACS', title: 'Access to HE Diploma (Nursing)', level: '3', ssa: 'Access', adult: true },
];
const MATHS = { code: 'ZMATGCSE', title: 'GCSE Mathematics (resit)' };
const ENG = { code: 'ZENGGCSE', title: 'GCSE English Language (resit)' };
const FS_MATHS = { code: 'ZMATFS1', title: 'Functional Skills Maths Level 1' };
const FS_ENG = { code: 'ZENGFS1', title: 'Functional Skills English Level 1' };

export const AGE_MIXES = [
  ['1618', '16-18 only'],
  ['mixed', 'Mostly 16-18, some adults'],
  ['adult', 'Adults (19+) only'],
];

// Columns that can be switched on and off (key, heading, on by default)
export const COLUMNS = [
  ['ref', 'LearnerRef', true], ['uln', 'ULN', true], ['first', 'FirstName', true], ['last', 'LastName', true], ['dob', 'DOB', true],
  ['age', 'AgeAt31Aug', true], ['sex', 'Sex', true], ['pc', 'Postcode', true], ['email', 'Email', true], ['phone', 'Mobile', false], ['ni', 'NINumber', false],
  ['course', 'CourseCode', true], ['title', 'CourseTitle', true], ['level', 'Level', true], ['start', 'StartDate', true], ['end', 'PlannedEndDate', true],
  ['maths', 'MathsAim', false], ['eng', 'EnglishAim', false], ['att', 'AttendancePct', true], ['punc', 'PunctualityPct', true],
  ['ehcp', 'EHCP', false], ['hn', 'HighNeeds', false], ['fsm', 'FreeMeals', false], ['bursary', 'Bursary', false], ['care', 'CareLeaver', false], ['status', 'Status', false],
];

// Academic year that starts in Aug/Sep of `y` (e.g. 2026 for 2026/27)
export function currentYear(d) { d = d || new Date(); return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; }
export function yearLabel(y) { return y + '/' + String((y + 1) % 100).padStart(2, '0'); }

function pick(r, a) { return a[Math.floor(r() * a.length)]; }
function intIn(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

export function makeUln(r) {
  for (;;) {
    var s = String(intIn(r, 1, 9));
    for (var i = 0; i < 8; i++) s += intIn(r, 0, 9);
    var sum = 0;
    for (var j = 0; j < 9; j++) sum += +s[j] * (10 - j);
    var rem = sum % 11;
    if (rem === 0 || rem === 1) continue; // 10 - rem must be a single digit 1-9
    return s + String(10 - rem);
  }
}
const NI_A = 'ABCEGHJKLMNPRSTWXYZ', NI_B = 'ABCEGHJKLMNPRSTWXYZ', NI_BAD = ['BG', 'GB', 'KN', 'NK', 'NT', 'TN', 'ZZ'];
function makeNi(r) {
  for (;;) {
    var p = pick(r, NI_A.split('')) + pick(r, NI_B.split(''));
    if (NI_BAD.indexOf(p) >= 0) continue;
    var n = p; for (var i = 0; i < 6; i++) n += intIn(r, 0, 9);
    return n + pick(r, ['A', 'B', 'C', 'D']);
  }
}
const INWARD = 'ABDEFGHJLNPQRSTUWXYZ';
function makePc(r) {
  // Made-up areas in a valid format. They may or may not exist; nothing links them to anyone.
  var area = pick(r, ['ZB', 'ZD', 'ZL', 'ZN', 'ZS', 'ZW']); // ZZ is the ILR "unknown"; these Z areas don't exist in the UK (ZE is Shetland, so it's left out)
  return area + intIn(r, 1, 29) + ' ' + intIn(r, 0, 9) + INWARD[intIn(r, 0, INWARD.length - 1)] + INWARD[intIn(r, 0, INWARD.length - 1)];
}
function skewPct(r, mean, spread) {
  // roughly normal around mean, capped 0-100, one decimal place
  var x = (r() + r() + r() + r() - 2) * spread + mean;
  return Math.max(0, Math.min(100, Math.round(x * 10) / 10));
}

// o: { count, seed, year, mix, prefix, startNo, dupes }
export function generate(o) {
  var r = rng(o.seed), y = +o.year || currentYear(), out = [], usedUln = {};
  var startDay = new Date(y, 8, 1);
  while (startDay.getDay() !== 1) startDay = addDays(startDay, 1); // first Monday in September
  var n = Math.max(1, Math.min(10000, +o.count || 1)), width = Math.max(4, String((+o.startNo || 1) + n).length);
  for (var i = 0; i < n; i++) {
    var adult = o.mix === 'adult' || (o.mix === 'mixed' && r() < 0.18);
    var age = adult ? pick(r, [19, 19, 20, 21, 22, 24, 26, 29, 33, 38, 41, 46, 52]) : pick(r, [16, 16, 16, 17, 17, 18]);
    // DOB: age on 31 August of the academic year
    var dob = addDays(new Date(y - age - 1, 8, 1), intIn(r, 0, 364));
    if (dob > new Date(y - age, 7, 31)) dob = new Date(y - age, 7, 31);
    var female = r() < 0.5, first = pick(r, female ? FIRST_F : FIRST_M), last = pick(r, LAST);
    var cs = COURSES.filter(function (c) { return adult ? true : !c.adult; }), c = pick(r, cs);
    var late = r() < 0.12, start = late ? addDays(startDay, intIn(r, 7, 70)) : startDay;
    var years = c.level === '3' && !adult && /Extended/.test(c.title) ? 2 : 1;
    var end = new Date(y + years, 5, intIn(r, 20, 30));
    var u; do { u = makeUln(r); } while (usedUln[u]); usedUln[u] = 1;
    var needMaths = !adult && r() < 0.42, needEng = !adult && r() < 0.36;
    var gcse = r() < 0.7;
    var att = skewPct(r, adult ? 86 : 88, 9), punc = skewPct(r, 91, 7);
    var withdrawn = r() < 0.06;
    var ehcp = !adult ? r() < 0.08 : age <= 24 && r() < 0.04;
    var row = {
      ref: (o.prefix || 'TST') + String((+o.startNo || 1) + i).padStart(width, '0'),
      uln: u, first: first, last: last, dob: iso(dob), age: age, sex: female ? 'F' : 'M',
      pc: makePc(r),
      email: (first + '.' + last + (r() < 0.4 ? intIn(r, 1, 99) : '')).toLowerCase().replace(/[^a-z0-9.]/g, '') + '@example.com',
      phone: '07700 900' + String(intIn(r, 0, 999)).padStart(3, '0'),
      ni: age >= 16 && r() < 0.9 ? makeNi(r) : '',
      course: c.code, title: c.title, level: c.level, start: iso(start), end: iso(end),
      maths: needMaths ? (gcse ? MATHS.code : FS_MATHS.code) : '', eng: needEng ? (gcse ? ENG.code : FS_ENG.code) : '',
      att: att, punc: punc,
      ehcp: ehcp ? 'Y' : 'N', hn: ehcp && r() < 0.35 ? 'Y' : 'N',
      fsm: !adult && r() < 0.22 ? 'Y' : 'N',
      bursary: r() < (adult ? 0.12 : 0.2) ? pick(r, adult ? ['Hardship', 'Childcare'] : ['Vulnerable', 'Discretionary', 'Discretionary']) : '',
      care: !adult && r() < 0.03 ? 'Y' : 'N',
      status: withdrawn ? 'Withdrawn' : 'Continuing',
    };
    out.push(row);
  }
  return out;
}

// Self-check used by the tool and tests: every ULN / NI / postcode should pass the Learner Digit Checker rules
export function verify(rows) {
  var bad = 0;
  rows.forEach(function (x) {
    if (checkUln(x.uln).st !== 'ok') bad++;
    if (x.ni && checkNi(x.ni).st !== 'ok') bad++;
    if (checkPc(x.pc).st !== 'ok') bad++;
  });
  return bad;
}

function heads(cols) { return COLUMNS.filter(function (c) { return cols[c[0]]; }); }
function csvCell(v, sep) { v = v == null ? '' : String(v); return v.indexOf(sep) >= 0 || /["\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
export function toCsv(rows, cols, sep) {
  sep = sep || ',';
  var h = heads(cols);
  return [h.map(function (c) { return c[1]; }).join(sep)].concat(rows.map(function (x) { return h.map(function (c) { return csvCell(x[c[0]], sep); }).join(sep); })).join('\r\n');
}
export function toJson(rows, cols) {
  var h = heads(cols);
  return JSON.stringify(rows.map(function (x) { var o = {}; h.forEach(function (c) { o[c[1]] = x[c[0]]; }); return o; }), null, 2);
}
const SQLTYPE = { dob: 'DATE', start: 'DATE', end: 'DATE', age: 'TINYINT', att: 'DECIMAL(5,1)', punc: 'DECIMAL(5,1)', uln: 'CHAR(10)', sex: 'CHAR(1)', ehcp: 'CHAR(1)', hn: 'CHAR(1)', fsm: 'CHAR(1)', care: 'CHAR(1)' };
export function toSql(rows, cols, table) {
  var h = heads(cols), t = (table || '#FakeLearners').trim() || '#FakeLearners';
  var q = function (k, v) { return v === '' || v == null ? 'NULL' : /^(age|att|punc)$/.test(k) ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; };
  var lines = ['-- Made-up learners from the BI Toolkit Fake Learner Generator. Not real people.', "IF OBJECT_ID('tempdb.." + t.replace(/^#/, '#') + "') IS NOT NULL DROP TABLE " + t + ';'];
  if (t[0] !== '#') lines[1] = "-- DROP TABLE " + t + ';  -- uncomment to rebuild';
  lines.push('CREATE TABLE ' + t + ' (\n' + h.map(function (c) { return '    ' + c[1] + ' ' + (SQLTYPE[c[0]] || 'VARCHAR(' + (c[0] === 'title' ? 120 : c[0] === 'email' ? 80 : 30) + ')') + (c[0] === 'ref' ? ' NOT NULL PRIMARY KEY' : ' NULL'); }).join(',\n') + '\n);');
  for (var i = 0; i < rows.length; i += 1000) {
    var part = rows.slice(i, i + 1000);
    lines.push('INSERT INTO ' + t + ' (' + h.map(function (c) { return c[1]; }).join(', ') + ')\nVALUES\n' + part.map(function (x) { return '    (' + h.map(function (c) { return q(c[0], x[c[0]]); }).join(', ') + ')'; }).join(',\n') + ';');
  }
  lines.push('SELECT * FROM ' + t + ';');
  return lines.join('\n\n');
}
