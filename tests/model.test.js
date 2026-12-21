import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  approveReward, assignChore, calendarChores, createState, dayView, homeHubSummary, localDate,
  markPaid, removeChore, rewardHistory, setCompletion, setDayStatus, setGoal, updateRoutine, weekStart, weekView,
} from '../src/model.js';

const monday = '2026-12-21';
const saturday = '2026-12-26';
const sunday = '2026-12-27';
const nextMonday = '2026-12-28';
const milo = 'milo';
const juniper = 'juniper';
const paidAt = '2026-12-23T14:00:00.000Z';

function finishRequired(state, child, date) {
  const day = dayView(state, child, date);
  for (const task of [...day.routine, ...day.extras]) {
    if (task.required) setCompletion(state, child, date, date, task.id, true);
  }
}

test('school days and weekends pick the right routine per child', () => {
  const state = createState();
  assert.equal(dayView(state, milo, monday).type, 'school');
  assert.deepEqual(dayView(state, milo, monday).routine.map(task => task.id), ['dress', 'dishes', 'brush', 'snack', 'stuffy']);
  for (const date of [saturday, sunday]) {
    assert.equal(dayView(state, milo, date).type, 'weekend');
    assert.deepEqual(dayView(state, milo, date).routine.map(task => task.id), ['dress', 'dishes', 'brush']);
  }
  updateRoutine(state, juniper, 'weekend', monday, []);
  assert.equal(dayView(state, juniper, saturday).routine.length, 0);
  assert.equal(dayView(state, juniper, saturday).star, false);
  assert.equal(dayView(state, milo, saturday).routine.length, 3);
});

test('a required task undo retracts the star and a repeated completion never duplicates it', () => {
  const state = createState();
  setCompletion(state, milo, monday, monday, 'stuffy', true);
  assert.equal(dayView(state, milo, monday).star, false);
  finishRequired(state, milo, monday);
  finishRequired(state, milo, monday);
  assert.equal(state.days[`${milo}/${monday}`].completed.length, 5);
  assert.equal(weekView(state, milo, monday, monday).stars, 1);
  assert.equal(weekView(state, juniper, monday, monday).stars, 0);
  setCompletion(state, milo, monday, monday, 'brush', false);
  assert.equal(weekView(state, milo, monday, monday).stars, 0);
  setCompletion(state, milo, monday, monday, 'brush', true);
  setCompletion(state, milo, monday, monday, 'stuffy', false);
  assert.equal(weekView(state, milo, monday, monday).stars, 1);
});

test('day corrections are reversible, with no automatic stars on excused days', () => {
  const state = createState();
  finishRequired(state, milo, monday);
  setDayStatus(state, milo, monday, saturday, 'excused');
  assert.equal(dayView(state, milo, monday).status, 'excused');
  assert.equal(weekView(state, milo, monday, saturday).stars, 0);
  setDayStatus(state, milo, monday, saturday, 'automatic');
  assert.equal(weekView(state, milo, monday, saturday).stars, 1);
  setDayStatus(state, milo, saturday, saturday, 'award');
  setDayStatus(state, milo, saturday, saturday, 'award');
  assert.equal(weekView(state, milo, monday, saturday).stars, 2);
  assert.throws(() => setDayStatus(state, milo, sunday, saturday, 'award'), /earlier day/);
});

test('weeks roll over on local Mondays, including across a year boundary', () => {
  const state = createState();
  finishRequired(state, milo, sunday);
  assert.equal(weekView(state, milo, sunday, sunday).start, monday);
  assert.equal(weekView(state, milo, sunday, sunday).stars, 1);
  assert.equal(weekView(state, milo, nextMonday, nextMonday).stars, 0);
  assert.equal(weekView(state, milo, sunday, nextMonday).stars, 1);
  assert.equal(weekStart('2021-01-01'), '2020-12-28');
  assert.equal(localDate(new Date(2026, 11, 27, 23, 59)), sunday);
});

test('reward approval and payment are idempotent across reloads and weeks', () => {
  let state = createState();
  setGoal(state, milo, monday, 1, 300);
  assert.throws(() => approveReward(state, milo, monday, monday, paidAt), /not been reached/);
  assert.throws(() => markPaid(state, milo, monday, paidAt), /Approve/);
  finishRequired(state, milo, monday);
  approveReward(state, milo, monday, monday, '2026-12-21T14:00:00.000Z');
  assert.equal(setGoal(state, milo, saturday, 2, 500), nextMonday);
  markPaid(state, milo, monday, paidAt);
  state = JSON.parse(JSON.stringify(state));
  approveReward(state, milo, sunday, nextMonday, '2026-12-28T14:00:00.000Z');
  markPaid(state, milo, saturday, '2026-12-28T14:00:00.000Z');
  assert.equal(rewardHistory(state, milo).length, 1);
  assert.equal(rewardHistory(state, milo)[0].approvedAt, '2026-12-21T14:00:00.000Z');
  assert.equal(rewardHistory(state, milo)[0].paidAt, paidAt);
  assert.equal(weekView(state, milo, monday, nextMonday).amount, 300);
  assert.equal(weekView(state, milo, nextMonday, nextMonday).amount, 500);
  assert.equal(rewardHistory(state, juniper).length, 0);
});

test('a reward without an amount can be approved and has no payment', () => {
  const state = createState();
  setGoal(state, juniper, monday, 1, null);
  finishRequired(state, juniper, monday);
  approveReward(state, juniper, monday, monday, paidAt);
  assert.equal(rewardHistory(state, juniper)[0].amount, null);
  assert.throws(() => markPaid(state, juniper, monday, paidAt), /no payment/);
});

test('routine edits preserve days with recorded activity', () => {
  const state = createState();
  finishRequired(state, milo, monday);
  updateRoutine(state, milo, 'school', monday, [{ id: 'towels', label: 'Fold towels', icon: 'basket', required: true }]);
  assert.equal(dayView(state, milo, monday).star, true);
  assert.equal(dayView(state, milo, '2026-12-22').routine[0].label, 'Fold towels');
  assert.equal(dayView(state, milo, '2026-12-18').routine[0].label, 'Get dressed');
});

test('explicitly dated chores project to Calendar and required extras affect only the assigned day', () => {
  const state = createState();
  finishRequired(state, milo, monday);
  assignChore(state, milo, monday, { id: 'extra-towels', label: 'Fold towels', icon: 'basket', required: true }, monday);
  assignChore(state, milo, monday, { id: 'extra-books', label: 'Put away books', icon: 'basket' });
  assert.equal(dayView(state, milo, monday).star, false);
  assert.equal(dayView(state, juniper, monday).extras.length, 0);
  assert.equal(dayView(state, milo, saturday).extras.length, 0);
  assert.deepEqual(calendarChores(state), [{ id: 'my-lists:extra-towels', childId: milo, date: monday, title: 'Fold towels', completed: false }]);
  setCompletion(state, milo, monday, monday, 'extra-towels', true);
  assert.equal(calendarChores(state)[0].completed, true);
  assert.equal(dayView(state, milo, monday).star, true);
  removeChore(state, milo, 'extra-towels');
  assert.deepEqual(calendarChores(state), []);
});

test('HomeHub projection omits reward settings, transaction history and task notes', () => {
  const state = createState();
  finishRequired(state, milo, monday);
  assert.deepEqual(homeHubSummary(state, monday)[0], {
    childId: milo, name: 'Milo', avatar: 'fox', date: monday, nextTask: 'Pack a stuffy',
    dailyStar: true, weekStart: monday, weeklyStars: 1, weeklyTarget: 5,
  });
});
