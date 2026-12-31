const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const routineTypes = ['school', 'weekend'];
const validIcons = ['shirt', 'dishes', 'tooth', 'snack', 'stuffy', 'basket', 'sparkles',
  'sun', 'moon', 'bag', 'bath', 'clean', 'bed', 'water', 'pet', 'plant', 'list'];
export const familyStorageKey = 'homehub.family.v1';

export function localDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateObject(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('Choose a valid date.');
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime()) || localDate(date) !== value) throw Error('Choose a valid date.');
  return date;
}

export function addDays(value, count) {
  const date = dateObject(value);
  date.setDate(date.getDate() + count);
  return localDate(date);
}

export function weekStart(value) {
  return addDays(value, -((dateObject(value).getDay() + 6) % 7));
}

export function weekDates(value) {
  const start = weekStart(value);
  return weekdays.map((_, index) => addDays(start, index));
}

export function dayType(value) {
  return [0, 6].includes(dateObject(value).getDay()) ? 'weekend' : 'school';
}

export function formatDate(value, options = { month: 'short', day: 'numeric' }) {
  return dateObject(value).toLocaleDateString('en-US', options);
}

function tasks(rows) {
  return rows.map(([id, label, icon, required = true]) => ({ id, label, icon, required }));
}

export function createState() {
  const school = tasks([
    ['dress', 'Get dressed', 'shirt'],
    ['dishes', 'Clear your dishes', 'dishes'],
    ['brush', 'Brush your teeth', 'tooth'],
    ['snack', 'Pack a snack', 'snack'],
    ['stuffy', 'Pack a stuffy', 'stuffy', false],
  ]);
  school[1].detail = 'Scrape leftover food into the trash.';
  const weekend = school.slice(0, 3);
  return {
    version: 2,
    family: null,
    showExamples: false,
    personalLists: [],
    savedTasks: [],
    children: [
      { id: 'milo', name: 'Milo', avatar: 'fox' },
      { id: 'juniper', name: 'Juniper', avatar: 'rabbit' },
    ].map(child => ({
      ...child,
      example: true,
      routines: { school: [{ from: '0001-01-01', tasks: school }], weekend: [{ from: '0001-01-01', tasks: weekend }] },
      goals: [{ from: '0001-01-01', target: 5, amount: 300 }],
    })),
    chores: [],
    days: {},
    rewards: {},
  };
}

export function migrateState(state) {
  if (![1, 2].includes(state?.version) || !Array.isArray(state.children) ||
      !Array.isArray(state.chores) || !state.days || !state.rewards) {
    throw Error('My Lists could not read the saved data.');
  }
  if (state.version === 2) {
    if (!Array.isArray(state.personalLists)) throw Error('My Lists could not read its saved lists.');
    state.savedTasks ??= [];
    if (!Array.isArray(state.savedTasks)) throw Error('My Lists could not read its saved tasks.');
    return state;
  }
  return {
    ...state, version: 2, family: null, personalLists: [], savedTasks: [], showExamples: false,
    children: state.children.map(child => ({ ...child, example: ['milo', 'juniper'].includes(child.id) })),
  };
}

export function visibleChildren(state) {
  if (!state.family) return state.children.filter(child => child.example);
  const ids = new Set(state.family.members.filter(member => member.role === 'child').map(member => member.id));
  return state.children.filter(child => child.example ? state.showExamples : ids.has(child.id));
}

export function familyPeople(state) {
  return [...(state.family?.members.filter(member => member.role === 'parent') ?? []), ...visibleChildren(state)];
}

function requiredText(value, max, label) {
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > max) throw Error(`Enter ${label} of up to ${max} characters.`);
  return cleaned;
}

export function useFamily(state, roster) {
  state.family = null;
  if (roster === null) return state;
  const { version, id, name, members } = roster;
  if (version !== 1 || typeof id !== 'string' || !id || typeof name !== 'string' || !name ||
      !Array.isArray(members) || !members.some(member => member?.role === 'parent') ||
      members.some(member => !/^person-[a-f0-9-]{36}$/.test(member?.id ?? '') ||
        typeof member.name !== 'string' || !member.name || !['parent', 'child'].includes(member.role)) ||
      new Set(members.map(member => member.id)).size !== members.length) {
    throw Error('My Lists could not read the HomeHub family.');
  }
  state.family = { id, name, members: members.map(member => ({ ...member, avatar: member.role })) };
  for (const member of state.family.members) {
    if (member.role !== 'child') continue;
    const child = state.children.find(profile => profile.id === member.id);
    if (child) child.name = member.name;
    else state.children.push({
      id: member.id, name: member.name, avatar: 'child',
      routines: { school: [{ from: '0001-01-01', tasks: [] }], weekend: [{ from: '0001-01-01', tasks: [] }] },
      goals: [{ from: '0001-01-01', target: 5, amount: null }],
    });
  }
  return state;
}

export function showExampleProfiles(state, show) {
  if (!state.family) throw Error('Set up a family first.');
  state.showExamples = Boolean(show);
}

function listFor(state, ownerId, listId) {
  const list = state.personalLists.find(list => list.id === listId && list.ownerId === ownerId);
  if (!list || !familyPeople(state).some(person => person.id === ownerId)) throw Error('This list is unavailable.');
  return list;
}

export function createPersonalList(state, ownerId, listId, title) {
  if (!familyPeople(state).some(person => person.id === ownerId)) throw Error('Choose a list owner.');
  if (!listId || state.personalLists.some(list => list.id === listId)) throw Error('This list already exists.');
  state.personalLists.push({ id: listId, ownerId, title: requiredText(title, 60, 'a list name'), items: [] });
}

export function addListItem(state, ownerId, listId, itemId, label) {
  const list = listFor(state, ownerId, listId);
  if (!itemId || list.items.some(item => item.id === itemId)) throw Error('This item already exists.');
  list.items.push({ id: itemId, label: requiredText(label, 100, 'an item'), done: false });
}

export function setListSchedule(state, ownerId, listId, schedule) {
  const list = listFor(state, ownerId, listId);
  if (schedule === null) {
    delete list.schedule;
    return;
  }
  const { repeat, start, end = '', days = [], skip = [] } = schedule;
  dateObject(start);
  if (end) dateObject(end);
  if (end && end < start) throw Error('The end date must be on or after the start date.');
  if (!['once', 'weekly', 'monthly'].includes(repeat)) throw Error('Choose a schedule.');
  if (repeat === 'once') {
    list.schedule = { repeat, start };
    return;
  }
  const min = repeat === 'weekly' ? 0 : 1;
  const max = repeat === 'weekly' ? 6 : 31;
  if (!days.length || !days.every(day => Number.isInteger(day) && day >= min && day <= max)) {
    throw Error('Choose at least one day.');
  }
  for (const date of skip) dateObject(date);
  list.schedule = {
    repeat, start, end, days: [...new Set(days)].sort((a, b) => a - b),
    skip: [...new Set(skip)].sort(),
  };
}

export function listDue(list, date) {
  const schedule = list.schedule;
  if (!schedule || date < schedule.start || (schedule.end && date > schedule.end)) return false;
  if (schedule.repeat === 'once') return date === schedule.start;
  if (schedule.skip.includes(date)) return false;
  const day = dateObject(date);
  return schedule.days.includes(schedule.repeat === 'weekly' ? day.getDay() : day.getDate());
}

export function listItems(list, date) {
  if (!list.schedule) return list.items;
  const completed = list.completedByDate?.[date] ?? [];
  return list.items.map(item => ({ ...item, done: completed.includes(item.id) }));
}

export function setListItemDone(state, ownerId, listId, itemId, done, date) {
  const list = listFor(state, ownerId, listId);
  const item = list.items.find(item => item.id === itemId);
  if (!item) throw Error('This item is unavailable.');
  if (!list.schedule) {
    if (date) throw Error('This list’s schedule changed. Open it again.');
    item.done = Boolean(done);
    return;
  }
  if (!date || !listDue(list, date)) throw Error('This list is not scheduled for that day.');
  list.completedByDate ??= {};
  const completed = new Set(list.completedByDate[date]);
  if (done) completed.add(itemId);
  else completed.delete(itemId);
  if (completed.size) list.completedByDate[date] = [...completed];
  else delete list.completedByDate[date];
}

export function removeListItem(state, ownerId, listId, itemId) {
  const list = listFor(state, ownerId, listId);
  list.items = list.items.filter(item => item.id !== itemId);
  for (const [date, ids] of Object.entries(list.completedByDate ?? {})) {
    const remaining = ids.filter(id => id !== itemId);
    if (remaining.length) list.completedByDate[date] = remaining;
    else delete list.completedByDate[date];
  }
}

function childFor(state, id) {
  const child = state.children.find(profile => profile.id === id);
  if (!child) throw Error('Choose a child.');
  return child;
}

function versionAt(versions, date) {
  return versions.findLast(version => version.from <= date);
}

function setVersion(versions, version) {
  const index = versions.findIndex(entry => entry.from === version.from);
  if (index === -1) versions.push(version);
  else versions[index] = version;
  versions.sort((first, second) => first.from.localeCompare(second.from));
}

function dayKey(childId, date) {
  return `${childId}/${date}`;
}

export function getRoutine(state, childId, type, date) {
  if (!routineTypes.includes(type)) throw Error('Choose a routine.');
  return versionAt(childFor(state, childId).routines[type], date).tasks;
}

export function dayView(state, childId, date) {
  const type = dayType(date);
  const record = state.days[dayKey(childId, date)];
  const routine = record?.routine ?? getRoutine(state, childId, type, date);
  const extras = state.chores.filter(chore => chore.childId === childId && (chore.dueDate ?? chore.assignedOn) === date);
  const allTasks = [...routine, ...extras].map(task => ({
    ...task,
    done: record?.completed.includes(task.id) ?? false,
  }));
  const required = allTasks.filter(task => task.required);
  const doneRequired = required.filter(task => task.done).length;
  const status = record?.status ?? 'automatic';
  const star = status === 'award' || (status === 'automatic' && required.length > 0 && doneRequired === required.length);
  return { childId, date, type, routine: allTasks.slice(0, routine.length), extras: allTasks.slice(routine.length), required: required.length, doneRequired, status, star };
}

export function weekView(state, childId, date, today) {
  const start = weekStart(date);
  const scheduledGoal = versionAt(childFor(state, childId).goals, start);
  const reward = state.rewards[dayKey(childId, start)];
  const { target, amount } = reward ?? scheduledGoal;
  const days = weekDates(start).map(value => ({ ...dayView(state, childId, value), future: value > today }));
  const stars = days.filter(day => !day.future && day.star).length;
  return { start, end: days.at(-1).date, target, amount, days, stars, earned: stars >= target, reward };
}

export function updateRoutine(state, childId, type, today, rows) {
  dateObject(today);
  getRoutine(state, childId, type, today);
  const cleaned = rows.map(cleanTask);
  if (new Set(cleaned.map(task => task.id)).size !== cleaned.length) throw Error('Each routine task needs a unique ID.');
  setVersion(childFor(state, childId).routines[type], { from: today, tasks: cleaned });
}

function cleanTask(task) {
  const label = task.label.trim();
  const detail = (task.detail ?? '').trim();
  if (!task.id || !label || label.length > 80 || detail.length > 120 || !validIcons.includes(task.icon)) {
    throw Error('Add a task name of up to 80 characters and a note of up to 120 characters.');
  }
  return { id: task.id, label, detail, icon: task.icon, required: Boolean(task.required) };
}

export function saveTask(state, task) {
  const { id, label, detail, icon } = cleanTask(task);
  const existing = state.savedTasks.find(item => item.label.toLowerCase() === label.toLowerCase() && item.detail === detail);
  if (existing) return existing.id;
  if (state.savedTasks.some(item => item.id === id)) throw Error('This task already exists.');
  state.savedTasks.push({ id, label, detail, icon });
  return id;
}

export function forgetTask(state, id) {
  state.savedTasks = state.savedTasks.filter(task => task.id !== id);
}

export function assignChore(state, assigneeId, today, task, dueDate) {
  const person = familyPeople(state).find(person => person.id === assigneeId);
  if (!person) throw Error('Choose a family member.');
  dateObject(today);
  if (dueDate) dateObject(dueDate);
  if (dueDate && dueDate < today) throw Error('Choose today or a future date.');
  if (!task.id.startsWith('extra-') || state.chores.some(chore => chore.id === task.id)) throw Error('This chore already exists.');
  const chore = { ...cleanTask(task), assignedOn: today, dueDate: dueDate || null };
  if (person.role === 'parent') {
    chore.parentId = assigneeId;
    chore.required = false;
    chore.completed = false;
  } else chore.childId = assigneeId;
  state.chores.push(chore);
}

export function choresFor(state, assigneeId) {
  return state.chores.filter(chore => (chore.parentId ?? chore.childId) === assigneeId)
    .map(chore => {
      const date = chore.dueDate ?? chore.assignedOn;
      const done = chore.parentId ? chore.completed : state.days[dayKey(assigneeId, date)]?.completed.includes(chore.id);
      return { ...chore, date, done: Boolean(done) };
    }).sort((a, b) => a.date.localeCompare(b.date));
}

export function setParentChoreDone(state, parentId, id, today, done) {
  const chore = state.chores.find(item => item.parentId === parentId && item.id === id);
  if (!chore || !state.family?.members.some(person => person.role === 'parent' && person.id === parentId)) {
    throw Error('This parent chore is unavailable.');
  }
  if ((chore.dueDate ?? chore.assignedOn) > today) throw Error('This chore is scheduled for a later date.');
  chore.completed = Boolean(done);
}

export function removeChore(state, assigneeId, id) {
  const index = state.chores.findIndex(chore => (chore.parentId ?? chore.childId) === assigneeId && chore.id === id);
  if (index === -1) return;
  const chore = state.chores[index];
  const record = chore.childId && state.days[dayKey(chore.childId, chore.dueDate ?? chore.assignedOn)];
  if (record) record.completed = record.completed.filter(taskId => taskId !== id);
  state.chores.splice(index, 1);
}

function changeDay(state, childId, date, today) {
  if (date > today) throw Error('Choose today or an earlier day.');
  const key = dayKey(childId, date);
  return state.days[key] ??= {
    routine: getRoutine(state, childId, dayType(date), date).map(task => ({ ...task })),
    completed: [],
    status: 'automatic',
  };
}

export function setCompletion(state, childId, date, today, taskId, done) {
  const day = dayView(state, childId, date);
  const task = [...day.routine, ...day.extras].find(item => item.id === taskId);
  if (!task) throw Error('This task has changed. Open the checklist again.');
  const record = changeDay(state, childId, date, today);
  if (done && !record.completed.includes(taskId)) record.completed.push(taskId);
  if (!done) record.completed = record.completed.filter(id => id !== taskId);
}

export function setDayStatus(state, childId, date, today, status) {
  if (!['automatic', 'excused', 'award'].includes(status)) throw Error('Choose a day status.');
  changeDay(state, childId, date, today).status = status;
}

export function setGoal(state, childId, today, target, amount) {
  if (!Number.isInteger(target) || target < 1 || target > 7 ||
      (amount !== null && (!Number.isSafeInteger(amount) || amount < 0 || amount > 99999))) {
    throw Error('Enter 1–7 stars and an optional amount up to $999.99.');
  }
  const start = weekStart(today);
  const from = state.rewards[dayKey(childId, start)] ? addDays(start, 7) : start;
  setVersion(childFor(state, childId).goals, { from, target, amount });
  return from;
}

export function approveReward(state, childId, date, today, time) {
  const week = weekView(state, childId, date, today);
  const key = dayKey(childId, week.start);
  if (state.rewards[key]) return;
  if (!week.earned) throw Error('The weekly target has not been reached.');
  state.rewards[key] = {
    childId, week: week.start, target: week.target, amount: week.amount,
    starsAtApproval: week.stars, approvedAt: time, paidAt: null,
  };
}

export function markPaid(state, childId, date, time) {
  const reward = state.rewards[dayKey(childId, weekStart(date))];
  if (!reward) throw Error('Approve the reward before recording payment.');
  if (reward.amount === null || reward.amount === 0) throw Error('This reward has no payment amount.');
  reward.paidAt ??= time;
}

export function rewardHistory(state, childId) {
  return Object.values(state.rewards)
    .filter(reward => reward.childId === childId)
    .sort((first, second) => second.week.localeCompare(first.week));
}

export function homeHubSummary(state, today) {
  return visibleChildren(state).map(({ id, name, avatar }) => {
    const day = dayView(state, id, today);
    const week = weekView(state, id, today, today);
    const next = [...day.routine, ...day.extras].find(task => !task.done);
    return {
      childId: id, name, avatar, date: today, nextTask: next?.label ?? null,
      dailyStar: day.star, weekStart: week.start, weeklyStars: week.stars, weeklyTarget: week.target,
    };
  });
}

export function calendarChores(state) {
  const children = new Set(visibleChildren(state).map(child => child.id));
  const parents = new Map((state.family?.members ?? []).filter(person => person.role === 'parent').map(person => [person.id, person.name]));
  return state.chores.filter(chore => chore.dueDate && (children.has(chore.childId) || parents.has(chore.parentId))).map(chore => chore.parentId ? {
    id: `my-lists:${chore.id}`, parentId: chore.parentId, date: chore.dueDate,
    title: `${parents.get(chore.parentId)} · ${chore.label}`.slice(0, 120), completed: chore.completed,
  } : {
    id: `my-lists:${chore.id}`, childId: chore.childId, date: chore.dueDate, title: chore.label,
    completed: state.days[dayKey(chore.childId, chore.dueDate)]?.completed.includes(chore.id) ?? false,
  });
}

export function calendarChoreEvents(state, sourceUrl) {
  return calendarChores(state).map(chore => {
    const id = chore.id.slice('my-lists:'.length);
    const url = new URL(sourceUrl);
    if (chore.parentId) url.hash = 'parents?' + new URLSearchParams({ chore: id });
    return { id, title: chore.title, date: chore.date, sourceApp: 'my-lists', sourceUrl: url.href, kind: 'all-day' };
  });
}

export function parentChoresToday(state, today, sourceUrl) {
  return (state.family?.members ?? []).filter(person => person.role === 'parent').flatMap(person =>
    choresFor(state, person.id).filter(chore => chore.date === today).map(chore => {
      const url = new URL(sourceUrl);
      url.hash = 'parents?' + new URLSearchParams({ chore: chore.id });
      return { title: `${person.name} · ${chore.label}`, done: chore.done, sourceUrl: url.href };
    })
  );
}

export function calendarLists(state, date, sourceUrl) {
  const people = new Map(familyPeople(state).map(person => [person.id, person.name]));
  return state.personalLists.filter(list => people.has(list.ownerId) && listDue(list, date)).map(list => {
    const url = new URL(sourceUrl);
    url.hash = 'lists?' + new URLSearchParams({ list: list.id, date });
    return {
      id: `list-${list.id}-${date}`, sourceApp: 'my-lists', kind: 'all-day', date,
      title: `${people.get(list.ownerId)} · ${list.title}`, sourceUrl: url.href,
    };
  });
}
