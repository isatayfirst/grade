// Ядро прогноза: чистые функции, без DOM. Работает и в браузере, и в Node.
const W = { audi: 0.4, modules: 0.2, exam: 0.4 };
const MODULE_STEPS = [50, 60, 70, 80, 90, 100]; // строки таблицы вариантов
const EXAM_MIN = 0; // поставить 50, если в вузе экзамен < 50 = незачёт

const GRADE_SCALE = [
  [95, 'A', 4.0], [90, 'A-', 3.67], [85, 'B+', 3.33], [80, 'B', 3.0],
  [75, 'B-', 2.67], [70, 'C+', 2.33], [65, 'C', 2.0], [60, 'C-', 1.67],
  [55, 'D+', 1.33], [50, 'D', 1.0], [25, 'FX', 0], [0, 'F', 0],
];

const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const ceil2 = (x) => Math.ceil(round2(x * 100) - 1e-9) / 100; // «нужно не меньше» — вверх

function letterOf(score) {
  const [, letter, gpa] = GRADE_SCALE.find(([min]) => score >= min);
  return { letter, gpa };
}

// Итог: считаем точно, округляем ОДИН раз, буква — по округлённому числу
function finalScore(audi, m1, m2, exam) {
  const score = round2(audi * W.audi + ((m1 + m2) / 2) * W.modules + exam * W.exam);
  return { score, ...letterOf(score) };
}

// Сколько нужно на экзамене при данном среднем по модулям (сырое число)
const examNeeded = (audi, mAvg, target) => (target - audi * W.audi - mAvg * W.modules) / W.exam;
// Какое среднее по модулям нужно при данном экзамене
const avgNeeded = (audi, exam, target) => (target - audi * W.audi - exam * W.exam) / W.modules;

// need → { value, status: 'done' | 'ok' | 'impossible' }; floor — нижняя граница (правило экзамена)
function needView(raw, floor = 0) {
  if (raw > 100 + 1e-9) return { value: null, status: 'impossible' };
  if (raw <= floor) return { value: floor, status: floor > 0 ? 'ok' : 'done' };
  return { value: ceil2(raw), status: 'ok' };
}

function parse(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

const FIELDS = ['audi', 'm1', 'm2', 'exam', 'target'];

function forecast(input) {
  const v = {};
  for (const f of FIELDS) {
    v[f] = parse(input[f]);
    if (Number.isNaN(v[f]) || (v[f] !== null && (v[f] < 0 || v[f] > 100))) {
      return { kind: 'error', field: f, reason: 'range' };
    }
  }
  const { audi, m1, m2, exam, target } = v;
  if (audi === null) return { kind: 'error', field: 'audi', reason: 'required' };

  // 1) Всё известно → итог
  if (m1 !== null && m2 !== null && exam !== null) {
    const r = finalScore(audi, m1, m2, exam);
    if (exam < EXAM_MIN) r.examFailed = true;
    if (target !== null) r.reached = !r.examFailed && r.score >= target;
    return { kind: 'final', ...r };
  }
  if (target === null) return { kind: 'error', field: 'target', reason: 'required' };

  // Потолок: всё неизвестное = 100
  const best = finalScore(audi, m1 ?? 100, m2 ?? 100, exam ?? 100).score;
  if (best < target) return { kind: 'impossible', best };

  // 2) Неизвестен только экзамен
  if (exam === null && m1 !== null && m2 !== null) {
    return { kind: 'need', field: 'exam', ...needView(examNeeded(audi, (m1 + m2) / 2, target), EXAM_MIN) };
  }
  // 3) Экзамен известен, модули (один или оба) нет
  if (exam !== null) {
    if (exam < EXAM_MIN) return { kind: 'impossible', best, examFailed: true };
    const avg = avgNeeded(audi, exam, target);
    if (m1 === null && m2 === null) return { kind: 'need', field: 'modulesAvg', ...needView(avg) };
    const known = m1 ?? m2;
    return { kind: 'need', field: m1 === null ? 'm1' : 'm2', ...needView(2 * avg - known) };
  }
  // 4) Неизвестны экзамен и модуль(и) → таблица вариантов «модуль → экзамен»
  const rows = [];
  for (const x of MODULE_STEPS) {
    const mAvg = m1 === null && m2 === null ? x : ((m1 ?? m2) + x) / 2;
    const need = needView(examNeeded(audi, mAvg, target), EXAM_MIN);
    rows.push({ module: x, exam: need.value, status: need.status });
  }
  return {
    kind: 'table',
    vary: m1 === null && m2 === null ? 'modulesAvg' : m1 === null ? 'm1' : 'm2',
    rows,
  };
}

if (typeof module !== 'undefined') {
  module.exports = { forecast, finalScore, letterOf, needView, examNeeded, avgNeeded, parse, round2, ceil2, W, EXAM_MIN, GRADE_SCALE, FIELDS };
}
