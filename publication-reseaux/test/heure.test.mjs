import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateParis, jourParis, parisVersUtc } from '../lib/heure.js';

test('heure de Paris en hiver (UTC+1) et en été (UTC+2)', () => {
  assert.equal(parisVersUtc('2026-12-01 07:30'), '2026-12-01T06:30:00.000Z');
  assert.equal(parisVersUtc('2026-07-14 10:00'), '2026-07-14T08:00:00.000Z');
  assert.equal(parisVersUtc('2026-12-01T7:05'), '2026-12-01T06:05:00.000Z');
});

test('fin mars : passage à l\'heure d\'été le dimanche 29/03/2026', () => {
  assert.equal(parisVersUtc('2026-03-28 12:00'), '2026-03-28T11:00:00.000Z');
  assert.equal(parisVersUtc('2026-03-29 01:59'), '2026-03-29T00:59:00.000Z');
  assert.equal(parisVersUtc('2026-03-29 03:00'), '2026-03-29T01:00:00.000Z');
  assert.equal(parisVersUtc('2026-03-29 12:00'), '2026-03-29T10:00:00.000Z');
  assert.throws(() => parisVersUtc('2026-03-29 02:30'), /n'existe pas/);
});

test('fin octobre : passage à l\'heure d\'hiver le dimanche 25/10/2026', () => {
  assert.equal(parisVersUtc('2026-10-24 12:00'), '2026-10-24T10:00:00.000Z');
  assert.equal(parisVersUtc('2026-10-25 01:59'), '2026-10-24T23:59:00.000Z');
  assert.equal(parisVersUtc('2026-10-25 03:00'), '2026-10-25T02:00:00.000Z');
  assert.equal(parisVersUtc('2026-10-25 12:00'), '2026-10-25T11:00:00.000Z');
  assert.throws(() => parisVersUtc('2026-10-25 02:30'), /deux fois/);
});

test('date impossible ou illisible : refus clair', () => {
  assert.throws(() => parisVersUtc('2026-02-30 10:00'), /n'existe pas/);
  assert.throws(() => parisVersUtc('demain 8h'), /AAAA-MM-JJ HH:MM/);
  assert.throws(() => parisVersUtc('2026-12-01 25:00'), /n'existe pas/);
});

test('affichage en heure de Paris avec le jour de la semaine en français', () => {
  assert.equal(dateParis('2026-12-01T06:30:00.000Z'), 'mardi 01/12/2026 à 7 h 30');
  assert.equal(dateParis('2026-10-25T23:05:00.000Z'), 'lundi 26/10/2026 à 0 h 05');
  assert.equal(jourParis('2026-11-30T23:30:00.000Z'), '2026-12-01');
  assert.equal(jourParis('2026-07-01T21:59:00.000Z'), '2026-07-01');
});
