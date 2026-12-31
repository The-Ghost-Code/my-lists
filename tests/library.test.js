import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtInTasks, findTasks } from '../src/tasks.js';
import { taskIcons } from '../src/icons.js';
import { createState, migrateState, saveTask, forgetTask, updateRoutine, getRoutine, homeHubSummary, calendarChores } from '../src/model.js';

test('both audiences have a substantial, usable task library', () => {
  const kids = findTasks([], 'Kids', '', '');
  const adults = findTasks([], 'Adults', '', '');
  assert.ok(kids.length >= 70 && adults.length >= 120);
  assert.equal(new Set(builtInTasks.map(task => task.id)).size, builtInTasks.length);
  for (const task of builtInTasks) {
    assert.ok(taskIcons[task.icon], task.label);
    saveTask(createState(), task);
  }
  for (const label of ['Eat breakfast', 'Brush teeth in the morning', 'Brush teeth at night',
    'Get school snacks', 'Get water bottle', 'Get school lunch', 'Put on clothes', 'Get stuffy',
    'Clean up breakfast', 'Clean up dinner', 'Take vitamins with a grown-up', 'Take a bath',
    'Put away backpack and school things', 'Make bed', 'Pick up toys', 'Pick up bedroom',
    'Help with dishes', 'Help with laundry', 'Feed and water Reser', 'Feed and water the dog']) {
    assert.ok(kids.some(task => task.label === label), label);
  }
  for (const label of ['Make lunches', 'Make dinner', 'Give kids a bath or shower', 'Clean the toilet',
    'Wipe kitchen counters', 'Fold laundry', 'Vacuum the carpets', 'Walk the dog']) {
    assert.ok(adults.some(task => task.label === label), label);
  }
  assert.deepEqual(findTasks([], 'Kids', 'Bedtime', 'TEETH').map(task => task.label), ['Brush teeth at night', 'Floss teeth']);
  assert.equal(findTasks([], 'Adults', 'Kitchen', 'dishwasher').length, 3);
});

test('saved tasks survive reload, deduplicate, and remain independent of assignments and projections', () => {
  const state = createState();
  delete state.savedTasks;
  migrateState(state);
  const template = { id: 'custom', label: '  Pack swim bag  ', detail: 'Towel and goggles', icon: 'bag', required: true };
  saveTask(state, template);
  saveTask(state, { ...template, id: 'duplicate', label: 'pack swim bag' });
  const reloaded = migrateState(JSON.parse(JSON.stringify(state)));
  const saved = findTasks(reloaded.savedTasks, 'Saved', '', 'swim goggles');
  assert.deepEqual(saved, [{ id: 'custom', label: 'Pack swim bag', detail: 'Towel and goggles', icon: 'bag' }]);
  assert.doesNotMatch(JSON.stringify([homeHubSummary(reloaded, '2026-12-21'), calendarChores(reloaded)]), /swim bag|goggles/);
  updateRoutine(reloaded, 'milo', 'school', '2026-12-21', [{ ...saved[0], id: 'copy', required: true }]);
  forgetTask(reloaded, 'custom');
  assert.equal(reloaded.savedTasks.length, 0);
  assert.equal(getRoutine(reloaded, 'milo', 'school', '2026-12-21')[0].label, 'Pack swim bag');
  assert.throws(() => saveTask(reloaded, { ...template, label: '  ' }), /task name/);
});
