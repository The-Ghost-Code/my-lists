import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, createPersonalList, addListItem, setListSchedule, setListItemDone,
  listDue, listItems, calendarLists, dayView, removeListItem,
} from '../src/model.js';

const monday = '2026-12-21';
const url = 'https://example.test/my-lists/';

function fixture() {
  const state = createState();
  createPersonalList(state, 'milo', 'school', 'School');
  addListItem(state, 'milo', 'school', 'bag', 'Pack your backpack');
  return { state, list: state.personalLists[0] };
}

test('school dates respect weekday choices, term limits, and holidays', () => {
  const { state, list } = fixture();
  setListSchedule(state, 'milo', 'school', {
    repeat: 'weekly', start: monday, end: '2026-12-29', days: [1, 2, 3, 4, 5], skip: ['2026-12-25'],
  });
  for (const date of ['2026-12-18', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-30']) {
    assert.equal(listDue(list, date), false);
  }
  for (const date of [monday, '2026-12-22', '2026-12-29']) assert.equal(listDue(list, date), true);
  assert.throws(() => setListSchedule(state, 'milo', 'school', { repeat: 'weekly', start: monday, days: [] }), /at least one/);
  assert.throws(() => setListSchedule(state, 'milo', 'school', { repeat: 'once', start: '2026-02-30' }), /valid date/);
  assert.throws(() => setListSchedule(state, 'milo', 'school', { repeat: 'monthly', start: monday, end: '2026-12-20', days: [22] }), /end date/);
});

test('monthly dates skip short months and include leap days', () => {
  const { state, list } = fixture();
  setListSchedule(state, 'milo', 'school', { repeat: 'monthly', start: monday, days: [1, 29, 31] });
  assert.equal(listDue(list, '2027-02-28'), false);
  assert.equal(listDue(list, '2028-02-29'), true);
  assert.equal(listDue(list, '2027-03-31'), true);
  assert.equal(listDue(list, '2027-04-30'), false);
  assert.equal(listDue(list, '2027-05-01'), true);
});

test('each occurrence has its own checkmarks, separate from stars and unscheduled lists', () => {
  const { state, list } = fixture();
  setListItemDone(state, 'milo', 'school', 'bag', true);
  setListSchedule(state, 'milo', 'school', { repeat: 'weekly', start: monday, days: [1, 2] });
  assert.equal(listItems(list, monday)[0].done, false);
  for (let i = 0; i < 2; i++) setListItemDone(state, 'milo', 'school', 'bag', true, monday);
  assert.deepEqual(list.completedByDate[monday], ['bag']);
  assert.equal(listItems(list, '2026-12-22')[0].done, false);
  assert.equal(dayView(state, 'milo', monday).star, false);
  assert.throws(() => setListItemDone(state, 'milo', 'school', 'bag', true, '2026-12-23'), /not scheduled/);
  setListItemDone(state, 'milo', 'school', 'bag', false, monday);
  assert.equal(listItems(list, monday)[0].done, false);
  setListSchedule(state, 'milo', 'school', null);
  assert.equal(listItems(list, monday)[0].done, true);
  assert.deepEqual(calendarLists(state, monday, url), []);
});

test('the calendar gets one linked event per due list and no item text or reward data', () => {
  const { state, list } = fixture();
  createPersonalList(state, 'juniper', 'chores', 'Chores');
  setListSchedule(state, 'milo', 'school', { repeat: 'weekly', start: monday, days: [1, 2] });
  setListSchedule(state, 'juniper', 'chores', { repeat: 'once', start: monday });
  const entries = calendarLists(state, monday, url);
  assert.deepEqual(entries.map(entry => entry.title), ['Milo · School', 'Juniper · Chores']);
  assert.equal(entries[0].sourceUrl, url + '#lists?list=school&date=2026-12-21');
  assert.equal(entries[0].id, 'list-school-2026-12-21');
  assert.equal(calendarLists(state, '2026-12-22', url).length, 1);
  assert.doesNotMatch(JSON.stringify(entries), /backpack|amount|reward/);
  setListItemDone(state, 'milo', 'school', 'bag', true, monday);
  removeListItem(state, 'milo', 'school', 'bag');
  assert.deepEqual(list.completedByDate, {});
  assert.deepEqual(calendarLists(state, monday, url), entries);
});
