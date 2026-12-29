import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, PATHS, PICKING, SHAPES, STRUMMING, dampened, groupLessons, pathsOf, readPicks, strummingSteps, wayTo, writePicking, writeStrumming } from '../src/lessons.js';
import { nameNotes } from '../src/chords.js';
import { inBar, readPattern } from '../src/strum-patterns.js';
import { findKey } from '../src/key.js';
import { FINGERS, SIGNATURES, tabInstrument, withoutFingers } from '../src/tab.js';
import { bars, columnBeats, barBeats } from '../src/tab-time.js';
import { tabSteps } from '../src/tab-steps.js';

const OPEN = [64, 59, 55, 50, 45, 40];

test('holds every chord as its name says', () => {
  for (const name of Object.keys(SHAPES)) {
    const midis = wayTo(name).frets.flatMap((fret, string) => (fret === null ? [] : [OPEN[string] + fret]));
    assert.equal(nameNotes(midis)?.name, name);
  }
});

test('has lessons of every level, each with a name of its own', () => {
  for (const lessons of [PICKING, STRUMMING]) {
    assert.equal(new Set(lessons.map(({ id }) => id)).size, lessons.length);
    assert.deepEqual([...new Set(lessons.map(({ level }) => level))], LEVELS);
    for (const { id, chords, signature, key, about } of lessons) {
      assert.ok(chords.every((chord) => chord in SHAPES) && SIGNATURES.includes(signature) && findKey(key) && about, id);
    }
  }
});

test('writes every fingerpicking lesson as a tab that fills its bars', () => {
  for (const lesson of PICKING) {
    const tab = writePicking(lesson);
    const all = bars(tab);
    assert.equal(all.length, lesson.chords.length, lesson.id);
    const beats = Number(lesson.signature.split('/')[0]);
    const lengths = columnBeats(tab);
    for (const { columns } of all) {
      assert.equal(columns.length, beats * lesson.parts, lesson.id);
      assert.ok(Math.abs(columns.reduce((sum, i) => sum + lengths[i], 0) - barBeats(tab)) < 1e-6, lesson.id);
    }
    // Each finger plays one string at a time, and no string has two
    lesson.chords.forEach((chord) => {
      for (const word of lesson.pattern.split(/[\s|]+/)) {
        const picks = readPicks(word, wayTo(chord).frets);
        assert.ok(word === '.' || picks.length, `${lesson.id} ${word}`);
        assert.equal(new Set(picks.map(({ string }) => string)).size, picks.length, `${lesson.id} ${chord} ${word}`);
        assert.equal(new Set(picks.map(({ finger }) => finger)).size, picks.length, `${lesson.id} ${word}`);
      }
    });
    assert.equal(tabInstrument(tab).strings.length, 6);
    assert.ok(withoutFingers(tab).columns.every(({ above }) => !above?.some((sign) => FINGERS.includes(sign))));
  }
});

test('lets nothing ring on into the next chord', () => {
  const lesson = PICKING.find(({ name }) => name === 'One Finger at a Time');
  let bar = 0;
  const tab = writePicking(lesson);
  const chordAt = tab.columns.map((column) => (column.bar ? bar++ : bar));
  for (const backwards of [false, true]) {
    const steps = dampened(tabSteps(tab, null, backwards), (column) => chordAt[column]);
    steps.forEach(({ notes }, i) => notes.forEach(({ length }) => assert.ok(length <= 4 - (i % 4) + 1e-6)));
  }
});

const midisOf = (chord) => wayTo(chord).frets.map((fret, string) => (fret === null ? null : OPEN[string] + fret));

test('strums every lesson, a chord to a bar', () => {
  for (const lesson of STRUMMING) {
    const pattern = writeStrumming(lesson);
    assert.equal(pattern.slots.length, inBar(lesson) * lesson.chords.length, lesson.id);
    for (const bar of lesson.pattern.split('|')) assert.ok(readPattern({ ...lesson, genre: '', slots: bar }), lesson.id);
    const steps = strummingSteps(lesson, midisOf);
    assert.deepEqual(steps.map(({ column }) => column), pattern.slots.map((_, i) => i));
    assert.ok(steps.every(({ notes }) => notes.every(({ length }) => length > 0 && length < Infinity)), lesson.id);
    assert.equal(strummingSteps(lesson, midisOf, true)[0].column, pattern.slots.length - 1);
  }
});

test('has lessons of every level on each path, which use only its fingers', () => {
  const fingers = { four: /^[pima]$/, three: /^[pim]$/, hybrid: /^[nVma]$/ };
  for (const path of Object.keys(PATHS)) {
    const groups = groupLessons(PICKING, { path });
    assert.deepEqual(groups.map(([level]) => level), LEVELS);
    for (const lesson of groups.flatMap(([, lessons]) => lessons)) {
      assert.ok(pathsOf(lesson).includes(path));
      for (const { above = [] } of writePicking(lesson).columns) assert.ok(above.every((sign) => fingers[path].test(sign)), lesson.id);
    }
  }
});

test('lists lessons by level and name', () => {
  assert.deepEqual(groupLessons(PICKING).map(([level]) => level), LEVELS);
  assert.deepEqual(groupLessons(PICKING, { typed: 'travis' }).map(([level]) => level), ['Intermediate', 'Advanced']);
  assert.deepEqual(groupLessons(STRUMMING, { level: 'Basic', typed: 'waltz' }), []);
});
