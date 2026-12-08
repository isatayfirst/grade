const test = require('node:test');
const assert = require('node:assert/strict');
const { forecast, finalScore } = require('../grade-core.js');

test('всё известно → итог и буква', () => {
  const r = forecast({ audi: 90, m1: 80, m2: 70, exam: 85, target: 80 });
  assert.equal(r.kind, 'final');
  assert.equal(r.score, 85); // 36 + 15 + 34
  assert.equal(r.letter, 'B+');
  assert.equal(r.reached, true);
});

test('округление один раз: 94.996 → 95.00 и буква A', () => {
  // 0.4*99.99 + 0.2*95 + 0.4*89.9999 = 39.996+19+35.99996 ≈ 94.996
  const r = finalScore(99.99, 95, 95, 89.9999);
  assert.equal(r.score, 95);
  assert.equal(r.letter, 'A');
});

test('итог без желаемой оценки — без reached', () => {
  const r = forecast({ audi: 70, m1: 70, m2: 70, exam: 70, target: '' });
  assert.equal(r.kind, 'final');
  assert.equal(r.reached, undefined);
});

test('нет только экзамена → одно число', () => {
  const r = forecast({ audi: 80, m1: 70, m2: 90, exam: '', target: 70 });
  // 70 - 32 - 16 = 22 / 0.4 = 55
  assert.deepEqual(r, { kind: 'need', field: 'exam', value: 55, status: 'ok' });
});

test('нужно с дробью → округляем вверх', () => {
  const r = forecast({ audi: 81, m1: 70, m2: 90, target: 70 });
  // (70 - 32.4 - 16)/0.4 = 54
  assert.equal(r.value, 54);
  const r2 = forecast({ audi: 80.3, m1: 70, m2: 90, target: 70 });
  // (70 - 32.12 - 16)/0.4 = 54.7
  assert.equal(r2.value, 54.7);
});

test('уже набрано → done', () => {
  const r = forecast({ audi: 100, m1: 100, m2: 100, target: 50 });
  assert.equal(r.status, 'done');
  assert.equal(r.value, 0);
});

test('недостижимо → потолок', () => {
  const r = forecast({ audi: 40, m1: 50, m2: 50, target: 90 });
  // 16 + 10 + 40 = 66
  assert.deepEqual(r, { kind: 'impossible', best: 66 });
});

test('экзамен известен, нет одного модуля', () => {
  const r = forecast({ audi: 80, m1: 60, exam: 70, target: 70 });
  // avg нужно (70-32-28)/0.2 = 50 → m2 = 100-60 = 40
  assert.deepEqual(r, { kind: 'need', field: 'm2', value: 40, status: 'ok' });
});

test('экзамен известен, нет обоих модулей → среднее', () => {
  const r = forecast({ audi: 80, exam: 70, target: 70 });
  assert.deepEqual(r, { kind: 'need', field: 'modulesAvg', value: 50, status: 'ok' });
});

test('нет экзамена и модулей → таблица вариантов', () => {
  const r = forecast({ audi: 80, target: 80 });
  assert.equal(r.kind, 'table');
  assert.equal(r.vary, 'modulesAvg');
  // модули 50 → (80-32-10)/0.4 = 95; 100 → (80-32-20)/0.4 = 70
  assert.deepEqual(r.rows[0], { module: 50, exam: 95, status: 'ok' });
  assert.deepEqual(r.rows.at(-1), { module: 100, exam: 70, status: 'ok' });
});

test('таблица помечает недостижимые строки', () => {
  const r = forecast({ audi: 70, target: 85 });
  // модули 50: (85-28-10)/0.4=117.5 ✗; 80: (85-28-16)/0.4=102.5 ✗; 90: 97.5 ✓
  const reachable = r.rows.filter((x) => x.status !== 'impossible').map((x) => x.module);
  assert.deepEqual(reachable, [90, 100]);
});

test('один модуль известен, экзамена нет → таблица по второму модулю', () => {
  const r = forecast({ audi: 80, m1: 100, target: 80 });
  assert.equal(r.vary, 'm2');
  // m2=50 → avg 75 → (80-32-15)/0.4 = 82.5
  assert.deepEqual(r.rows[0], { module: 50, exam: 82.5, status: 'ok' });
});

test('ошибки ввода', () => {
  assert.deepEqual(forecast({ audi: '', target: 70 }), { kind: 'error', field: 'audi', reason: 'required' });
  assert.deepEqual(forecast({ audi: 120, target: 70 }), { kind: 'error', field: 'audi', reason: 'range' });
  assert.deepEqual(forecast({ audi: 'abc' }), { kind: 'error', field: 'audi', reason: 'range' });
  assert.deepEqual(forecast({ audi: 80, m1: 70 }), { kind: 'error', field: 'target', reason: 'required' });
});

test('запятая как разделитель', () => {
  const r = forecast({ audi: '80,3', m1: 70, m2: 90, target: 70 });
  assert.equal(r.value, 54.7);
});
