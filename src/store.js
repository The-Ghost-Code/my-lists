import { createState } from './model.js';

export const storageKey = 'my-lists.v1';

export function readState() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return createState();
  const state = JSON.parse(raw);
  if (state.version !== 1 || !Array.isArray(state.children) || !Array.isArray(state.chores) || !state.days || !state.rewards) {
    throw Error('My Lists could not read the saved data.');
  }
  return state;
}

export function saveChange(change) {
  if (!navigator.locks) throw Error('Open My Lists on localhost or HTTPS in a browser that supports Web Locks.');
  return navigator.locks.request(storageKey, () => {
    const state = readState();
    const result = change(state);
    localStorage.setItem(storageKey, JSON.stringify(state));
    return { state, result };
  });
}
