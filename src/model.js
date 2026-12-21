const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const routineTypes = ['school', 'weekend'];
const validIcons = ['shirt', 'dishes', 'tooth', 'snack', 'stuffy', 'basket', 'sparkles'];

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
    version: 1,
    children: [
      { id: 'milo', name: 'Milo', avatar: 'fox' },
      { id: 'juniper', name: 'Juniper', avatar: 'rabbit' },
    ].map(child => ({
      ...child,
      routines: { school: [{ from: '0001-01-01', tasks: school }], weekend: [{ from: '0001-01-01', tasks: weekend }] },
      goals: [{ from: '0001-01-01', target: 5, amount: 300 }],
    })),
    chores: [],
    days: {},
    rewards: {},
  };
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

export function assignChore(state, childId, today, task, dueDate) {
  childFor(state, childId);
  dateObject(today);
  if (dueDate) dateObject(dueDate);
  if (dueDate && dueDate < today) throw Error('Choose today or a future date.');
  if (!task.id.startsWith('extra-') || state.chores.some(chore => chore.id === task.id)) throw Error('This chore already exists.');
  state.chores.push({ ...cleanTask(task), childId, assignedOn: today, dueDate: dueDate || null });
}

export function removeChore(state, childId, id) {
  const index = state.chores.findIndex(chore => chore.childId === childId && chore.id === id);
  if (index === -1) return;
  const chore = state.chores[index];
  const record = state.days[dayKey(childId, chore.dueDate ?? chore.assignedOn)];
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
  return state.children.map(({ id, name, avatar }) => {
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
  return state.chores.filter(chore => chore.dueDate).map(chore => ({
    id: `my-lists:${chore.id}`, childId: chore.childId, date: chore.dueDate, title: chore.label,
    completed: state.days[dayKey(chore.childId, chore.dueDate)]?.completed.includes(chore.id) ?? false,
  }));
}
