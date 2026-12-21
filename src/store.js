import { createState, familyStorageKey, migrateState, useFamily } from './model.js';

export const storageKey = 'my-lists.v1';

export function readState(storage = localStorage) {
  const raw = storage.getItem(storageKey);
  const state = raw === null ? createState() : migrateState(JSON.parse(raw));
  return useFamily(state, JSON.parse(storage.getItem(familyStorageKey)));
}

export function saveChange(change) {
  if (!navigator.locks) throw Error('Open My Lists on localhost or HTTPS in a browser that supports Web Locks.');
  return navigator.locks.request(storageKey, () => {
    const state = readState();
    const result = change(state);
    const { family, ...lists } = state;
    localStorage.setItem(storageKey, JSON.stringify(lists));
    return { state, result };
  });
}
