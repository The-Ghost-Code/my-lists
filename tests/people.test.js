import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addListItem, assignChore, calendarChoreEvents, choresFor, createPersonalList, createState,
  dayView, familyPeople, familyStorageKey, parentChoresToday, removeChore, removeListItem,
  setCompletion, setListItemDone, setParentChoreDone, showExampleProfiles, updateRoutine, useFamily,
  visibleChildren, weekView,
} from '../src/model.js';
import { readState, storageKey } from '../src/store.js';

const parent = 'person-10000000-0000-4000-8000-000000000001';
const child = 'person-10000000-0000-4000-8000-000000000002';
const today = '2026-12-21';
const roster = {
  version: 1, id: 'river-family', name: 'River family',
  members: [{ id: parent, name: 'Sam', role: 'parent' }, { id: child, name: 'Robin', role: 'child' }],
};

test('parent chores are individually assigned and never enter the child star ledger', () => {
  const other = 'person-10000000-0000-4000-8000-000000000003';
  const state = useFamily(createState(), { ...roster, members: [...roster.members, { id: other, name: 'Taylor', role: 'parent' }] });
  const task = { id: 'extra-laundry', label: 'Fold laundry', icon: 'basket', required: true };
  assignChore(state, parent, today, task, '');
  assert.equal(choresFor(state, parent)[0].required, false);
  assert.deepEqual(choresFor(state, other), []);
  assert.throws(() => setParentChoreDone(state, other, task.id, today, true), /unavailable/);
  setParentChoreDone(state, parent, task.id, today, true);
  setParentChoreDone(state, parent, task.id, today, true);
  assert.equal(choresFor(state, parent)[0].done, true);
  assert.deepEqual(state.days, {});
  assert.equal(dayView(state, child, today).star, false);
  assert.deepEqual(dayView(state, child, today).extras, []);
  setParentChoreDone(state, parent, task.id, today, false);
  assert.equal(choresFor(state, parent)[0].done, false);
  removeChore(state, other, task.id);
  assert.equal(choresFor(state, parent).length, 1);
  removeChore(state, parent, task.id);
  assert.equal(choresFor(state, parent).length, 0);
});

test('parent chores link to the assignee and only dated chores appear in calendars', () => {
  const state = useFamily(createState(), roster);
  const url = 'https://example.test/my-lists/';
  const task = { id: 'extra-laundry', label: 'Fold laundry', icon: 'basket', detail: 'Private note' };
  assignChore(state, parent, today, task, '');
  assignChore(state, parent, today, { ...task, id: 'extra-towels' }, '2026-12-22');
  assert.throws(() => setParentChoreDone(state, parent, 'extra-towels', today, true), /later date/);
  assert.deepEqual(parentChoresToday(state, today, url), [
    { title: 'Sam · Fold laundry', done: false, sourceUrl: url + '#parents?chore=extra-laundry' },
  ]);
  assert.deepEqual(calendarChoreEvents(state, url), [
    { id: 'extra-towels', title: 'Sam · Fold laundry', date: '2026-12-22', sourceApp: 'my-lists', sourceUrl: url + '#parents?chore=extra-towels', kind: 'all-day' },
  ]);
  useFamily(state, { ...roster, members: [{ ...roster.members[0], name: 'Sandy' }] });
  assert.equal(calendarChoreEvents(state, url)[0].title, 'Sandy · Fold laundry');
  assert.equal(choresFor(state, parent).length, 2);
});

test('HomeHub roster replaces the visible examples and gives kids their own routine', () => {
  const state = useFamily(createState(), roster);
  assert.deepEqual(familyPeople(state).map(person => person.id), [parent, child]);
  assert.deepEqual(visibleChildren(state).map(person => person.id), [child]);
  assert.equal(weekView(state, child, today, today).amount, null);
  assert.equal(dayView(state, child, today).required, 0);
  updateRoutine(state, child, 'school', today, [{ id: 'feed', label: 'Feed the fish', icon: 'sparkles', required: true }]);
  setCompletion(state, child, today, today, 'feed', true);
  const renamed = { ...roster, members: roster.members.map(member => member.id === child ? { ...member, name: 'River' } : member) };
  useFamily(state, renamed);
  assert.equal(visibleChildren(state)[0].name, 'River');
  assert.equal(dayView(state, child, today).star, true);
  showExampleProfiles(state, true);
  assert.deepEqual(visibleChildren(state).map(person => person.id), ['milo', 'juniper', child]);
});

test('personal lists belong to the chosen person and have independent completion', () => {
  const state = useFamily(createState(), roster);
  createPersonalList(state, parent, 'library-parent', 'Library');
  createPersonalList(state, child, 'library-child', 'Library');
  addListItem(state, parent, 'library-parent', 'book', 'Return book');
  addListItem(state, child, 'library-child', 'book', 'Read a chapter');
  setListItemDone(state, child, 'library-child', 'book', true);
  assert.deepEqual(state.personalLists.map(list => [list.ownerId, list.items[0].done]), [[parent, false], [child, true]]);
  assert.throws(() => setListItemDone(state, parent, 'library-child', 'book', true), /unavailable/);
  removeListItem(state, child, 'library-child', 'book');
  assert.equal(state.personalLists[1].items.length, 0);
  assert.equal(dayView(state, child, today).star, false);
});

test('existing example progress survives the family upgrade and remains recoverable', () => {
  const legacy = createState();
  legacy.version = 1;
  delete legacy.personalLists;
  delete legacy.family;
  for (const child of legacy.children) delete child.example;
  setCompletion(legacy, 'milo', today, today, 'dress', true);
  const storage = new Map([[storageKey, JSON.stringify(legacy)], [familyStorageKey, JSON.stringify(roster)]]);
  const migrated = readState({ getItem: key => storage.get(key) ?? null });
  assert.equal(migrated.version, 2);
  showExampleProfiles(migrated, true);
  assert.equal(dayView(migrated, 'milo', today).routine.find(task => task.id === 'dress').done, true);
});
