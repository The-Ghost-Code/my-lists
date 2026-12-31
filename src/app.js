import {
  addDays, addListItem, approveReward, assignChore, choresFor, createPersonalList, createState,
  dayView, familyPeople, familyStorageKey, formatDate, getRoutine, listDue, listItems, localDate,
  markPaid, removeChore, removeListItem, rewardHistory, saveTask, setCompletion, setDayStatus,
  setGoal, setListItemDone, setListSchedule, setParentChoreDone, showExampleProfiles, updateRoutine,
  visibleChildren, weekStart, weekView,
} from './model.js';
import { readState, saveChange, storageKey } from './store.js';
import { avatars, icon, taskIcons } from './icons.js';
import { openLibrary } from './library.js';

const main = document.querySelector('#main');
const navigation = document.querySelector('#navigation');
const notice = document.querySelector('#notice');
const scheduleDialog = document.querySelector('#schedule');
const libraryDialog = document.querySelector('#library');
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let state;
let storageError;
let childId = 'milo';
let todayOwnerId;
let choreOwnerId;
let linkedChoreId;
let listOwnerId;
let listDate;
let linkedListId;
let parentTab = location.hash === '#family' ? 'family' : 'routines';
let routineType = 'school';
let editingRoutine;
let correctionDate = todayInBrowser();
let selectedWeek = weekStart(correctionDate);
let renderedDate;
let noticeTimer;

const isParent = () => ['#parents', '#family'].includes(location.hash.split('?')[0]);
const isLists = () => location.hash.split('?')[0] === '#lists';
const homeHubFamilyUrl = location.pathname.startsWith('/lists/')
  ? '/?view=family'
  : 'https://the-ghost-code.github.io/home-hub-app/?view=family';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const avatar = child => `<span class="avatar ${child.avatar}" aria-hidden="true">${avatars[child.avatar]}</span>`;
const money = cents => currency.format(cents / 100);
const inRange = week => `${formatDate(week.start)} – ${formatDate(week.end)}`;
const taskIcon = task => `<span class="task-icon ${task.icon}" aria-hidden="true">${taskIcons[task.icon]?.[0] ?? '✨'}</span>`;
const starIcon = (className = '') => icon('star', className);

function todayInBrowser() {
  if (globalThis.homeHubLists) return localDate();
  try {
    const timeZone = localStorage.getItem('my-calendar:household-zone:v1');
    if (timeZone) {
      const date = new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts();
      const fields = Object.fromEntries(date.map(part => [part.type, part.value]));
      return `${fields.year}-${fields.month}-${fields.day}`;
    }
  } catch {
    // An invalid time zone or unavailable storage leaves the device date in effect.
  }
  return localDate();
}

function load() {
  try {
    state = readState();
    storageError = '';
  } catch {
    state = createState();
    storageError = 'My Lists could not read its saved data. Reload to try again.';
  }
}

function announce(message, error = false) {
  clearTimeout(noticeTimer);
  notice.classList.toggle('error', error);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4200);
}

function personPicker(people, selected, action, label) {
  if (!people.length) return '';
  return `<div class="child-picker" role="group" aria-label="${label}">${people.map(person =>
    `<button type="button" data-action="${action}" data-id="${escape(person.id)}" aria-pressed="${person.id === selected}">${avatar(person)}<span>${escape(person.name)}</span></button>`
  ).join('')}</div>`;
}

function childPicker() {
  return personPicker(visibleChildren(state), childId, 'child', 'Choose a child');
}

function todayPicker() {
  return personPicker(familyPeople(state), todayOwnerId, 'today-person', 'Choose a family member');
}

function taskRow(task, date, correction = false) {
  const id = escape(task.id);
  return `<label class="task-row ${task.done ? 'is-done' : ''}">
    ${taskIcon(task)}
    <span class="task-copy"><span class="task-name" id="task-${id}">${escape(task.label)}</span>${task.detail ? `<span class="task-detail" id="note-${id}">${escape(task.detail)}</span>` : ''}</span>
    ${task.required ? `<span class="task-star" id="star-${id}">${starIcon()}<span class="sr-only">Counts toward the daily star</span></span>` : ''}
    <input type="checkbox" data-task="${id}" data-date="${date}" data-correction="${correction}" aria-labelledby="task-${id}"
      ${task.detail || task.required ? `aria-describedby="${[task.detail && `note-${id}`, task.required && `star-${id}`].filter(Boolean).join(' ')}"` : ''}
      ${task.done ? 'checked' : ''}>
  </label>`;
}

function starArt() {
  return `<div class="star-art" aria-hidden="true">
    <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div>
    <span class="art-sparkle sparkle-one">✦</span><span class="art-sparkle sparkle-two">✦</span>
    <span class="art-sparkle sparkle-three">✦</span><span class="art-dot dot-one"></span><span class="art-dot dot-two"></span>
    <div class="star-character">
      <svg viewBox="0 0 160 153" fill="none"><path d="M72 9c3-7 13-7 16 0l17 35c1 3 4 5 7 5l40 6c8 1 11 11 5 16l-29 28c-2 2-3 5-2 8l7 39c1 8-7 13-14 10l-35-19c-3-1-5-1-8 0l-35 19c-7 3-15-2-14-10l7-39c1-3 0-6-2-8L3 71c-6-5-3-15 5-16l40-6c3 0 6-2 7-5L72 9Z" fill="#FFCF57" transform="translate(5 1) scale(.94)"/><path d="M68 29 55 55 28 59" stroke="#FFE795" stroke-width="5" stroke-linecap="round"/></svg>
      <span class="star-eye eye-left"></span><span class="star-eye eye-right"></span>
      <span class="star-blush blush-left"></span><span class="star-blush blush-right"></span><span class="star-smile"></span>
    </div>
  </div>`;
}

function weekCard(week, child) {
  return `<section class="week-card" aria-labelledby="week-heading">
    <div class="week-heading"><div class="week-emblem">${starIcon()}</div>
      <div><h2 id="week-heading">My stars</h2><p>${inRange(week)}</p></div>
    </div>
    <div class="week-total"><strong>${week.stars}</strong> <span>/ ${week.target} stars</span></div>
    <progress class="week-progress" value="${Math.min(week.stars, week.target)}" max="${week.target}" aria-label="${escape(child.name)}’s weekly star goal"></progress>
    <ol class="week-days" aria-label="Stars by day">${week.days.map(day => {
      const name = formatDate(day.date, { weekday: 'short' });
      const status = day.star ? 'star earned' : day.status === 'excused' ? 'excused' : day.future ? 'upcoming' : 'no star';
      return `<li ${day.star ? 'class="earned"' : ''} ${day.date === renderedDate ? 'aria-current="date"' : ''} aria-label="${name}, ${status}">
        <span class="day-star">${day.status === 'excused' ? '–' : starIcon()}</span><span>${name}</span></li>`;
    }).join('')}</ol>
    <p class="week-message">${week.earned ? 'You reached your goal!' : `${week.target - week.stars} more ${week.target - week.stars === 1 ? 'star' : 'stars'} to your weekly goal!`}</p>
    ${week.amount === null ? '' : `<p class="reward-amount"><span>Weekly reward</span><strong>${money(week.amount)}</strong></p>`}
  </section>`;
}

function renderToday(person, today) {
  if (!person) return `<section class="panel empty-today">
    <h1>Today</h1><p>Add a child to give them a daily checklist.</p>
    <a class="button primary" href="#family">Manage family</a>
  </section>`;
  const scheduled = state.personalLists.filter(list => list.ownerId === person.id && listDue(list, today));
  const dateLine = `<div class="page-top">
    <div class="date-line">${icon('today')} <span>${formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
    ${todayPicker()}
  </div>`;
  const lists = scheduled.map(list => `<section class="today-list">
    <h3 class="extra-heading">${escape(list.title)}</h3>
    ${listCheckboxes(list, today, false)}
    ${list.items.length ? '' : '<p class="empty">No items yet.</p>'}
  </section>`).join('');
  if (person.role === 'parent') {
    const chores = choresFor(state, person.id).filter(chore => chore.date === today);
    return `${dateLine}<section class="panel">
      <div class="section-heading"><h1>${escape(person.name)}’s chores</h1>
        <span class="done-count">${chores.filter(chore => chore.done).length} of ${chores.length} done</span>
      </div>
      <div class="task-stack">${chores.map(chore => parentChoreRow(chore, today)).join('')}</div>
      ${chores.length ? '' : '<p class="empty">No chores assigned for today.</p>'}
      ${lists}
      <button type="button" class="button secondary" data-action="manage-chores">Manage chores</button>
    </section>`;
  }
  const child = person;
  const day = dayView(state, child.id, today);
  const week = weekView(state, child.id, today, today);
  const taskCount = day.routine.length + day.extras.length;
  const doneCount = [...day.routine, ...day.extras].filter(task => task.done).length;
  const subheading = day.star ? 'You earned your star for today!' :
    day.status === 'excused' ? 'Today is excused. You can still check off your tasks.' :
    day.required ? 'Finish your star tasks to earn today’s star.' :
      taskCount || scheduled.length ? 'Check off your tasks as you go.' : 'Your parent can set up your routine in Parent view.';
  return `${dateLine}
  <section class="hero ${day.star ? 'star-earned' : ''}">
    <div class="hero-copy">
      <div class="day-badge">${icon(day.type === 'school' ? 'bag' : 'sun')} ${day.type === 'school' ? 'School day' : 'Weekend'}</div>
      <h1>Let’s do this, ${escape(child.name)}!</h1>
      <p>${subheading}</p>
    </div>
    ${starArt()}
  </section>
  ${state.family ? '' : '<div class="setup-banner"><div><strong>Ready for your own checklists?</strong><p>Add parents and kids to make My Lists yours.</p></div><a class="button secondary" href="#family">Set up your family</a></div>'}
  <div class="today-grid">
    <section class="checklist" aria-labelledby="task-heading">
      ${taskCount || !scheduled.length ? `<div class="section-heading">
        <div><h2 id="task-heading">Today’s tasks</h2><p class="task-key">${starIcon()} <span>Counts toward your daily star</span></p></div>
        <span class="done-count">${doneCount} of ${taskCount} done</span>
      </div>` : '<h2 id="task-heading">Today’s lists</h2>'}
      <div class="task-stack">${day.routine.map(task => taskRow(task, today)).join('')}
        ${!taskCount && !scheduled.length ? '<p class="empty">You have no tasks today.</p>' : ''}
      </div>
      ${day.extras.length ? `<h3 class="extra-heading">Extra chores</h3><div class="task-stack">${day.extras.map(task => taskRow(task, today)).join('')}</div>` : ''}
      ${lists}
    </section>
    ${weekCard(week, child)}
  </div>`;
}

const parentTabs = [
  ['family', 'Family'], ['routines', 'Routines'], ['chores', 'Extra chores'], ['rewards', 'Stars & rewards'],
];

function familyMemberRow(person) {
  const id = escape(person.id);
  return `<li class="person-row">${avatar(person)}<strong>${escape(person.name)}</strong>
    <button class="button secondary" type="button" data-action="open-lists" data-id="${id}">Lists<span class="sr-only"> for ${escape(person.name)}</span></button>
  </li>`;
}

function renderFamily() {
  if (!state.family) return `<section class="panel family-setup">
    <div class="panel-heading"><h2>Set up your family in HomeHub</h2><p>Add parents and kids there. Their profiles will appear here in the same browser.</p></div>
    <a class="button primary" href="${homeHubFamilyUrl}">Open HomeHub Family</a>
  </section>`;
  const children = visibleChildren(state);
  return `<section class="panel family-setup">
      <div class="panel-heading"><h2>${escape(state.family.name)}</h2><p>Open a family member’s lists or manage the roster in HomeHub.</p></div>
      <a class="button primary" href="${homeHubFamilyUrl}">Manage family in HomeHub</a>
      <h3>Parents</h3>
      <ul class="people-list">${state.family.members.filter(member => member.role === 'parent').map(familyMemberRow).join('')}</ul>
      <h3>Kids</h3>
      ${children.length ? `<ul class="people-list">${children.map(familyMemberRow).join('')}</ul>` : '<p class="empty">Add a child to set up their routines and rewards.</p>'}
      <label class="check-field example-setting"><input type="checkbox" data-example-profiles ${state.showExamples ? 'checked' : ''}> Show Milo and Juniper</label>
    </section>`;
}

function listCheckboxes(list, date, editable) {
  const id = escape(list.id);
  const disabled = list.schedule && (!listDue(list, date) || date > renderedDate);
  return `<ul class="personal-items">${listItems(list, date).map(item => `<li>
    <label class="check-field"><input type="checkbox" data-list-item="${escape(item.id)}" data-id="${id}"
      data-date="${list.schedule ? date : ''}" ${disabled ? 'disabled' : ''} ${item.done ? 'checked' : ''}>
      <span>${escape(item.label)}</span></label>
    ${editable ? `<button type="button" class="button quiet icon-button" data-action="remove-list-item" data-id="${id}" data-item="${escape(item.id)}" aria-label="Remove ${escape(item.label)}">${icon('close')}</button>` : ''}
  </li>`).join('')}</ul>`;
}

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayNumbers = [1, 2, 3, 4, 5, 6, 0];

function describeSchedule(schedule) {
  if (!schedule) return 'No schedule';
  if (schedule.repeat === 'once') return formatDate(schedule.start, { month: 'short', day: 'numeric', year: 'numeric' });
  const days = schedule.repeat === 'weekly'
    ? weekdays.filter((_, index) => schedule.days.includes(weekdayNumbers[index])).join(', ')
    : 'Monthly on ' + schedule.days.join(', ');
  return days + (schedule.end ? ' · Until ' + formatDate(schedule.end) : '');
}

function renderPersonalLists(person) {
  const lists = state.personalLists.filter(list => list.ownerId === person.id);
  const date = listDate ?? renderedDate;
  return `<div class="page-top parent-top">
    <div><h1>Personal lists</h1><p>Checklists for ${escape(person.name)}.</p></div>
    ${personPicker(familyPeople(state), person.id, 'list-owner', 'Choose a list owner')}
  </div>
  <section class="panel new-list">
    <h2>Create a list</h2>
    <form data-form="list">
      <label>List name<input name="title" placeholder="Library books" maxlength="60" required></label>
      <button class="button primary" type="submit">${icon('plus')} Create list</button>
    </form>
  </section>
  ${lists.some(list => list.schedule) ? `<div class="list-date">
    <label>List date <input type="date" data-list-date value="${date}" required></label>
    <button class="button secondary" type="button" data-action="list-today">Today</button>
  </div>` : ''}
  ${lists.length ? `<div class="parent-grid personal-lists">${lists.map(list => {
    const id = escape(list.id);
    const items = listItems(list, date);
    const due = !list.schedule || listDue(list, date);
    return `<section class="panel" data-list="${id}" tabindex="-1">
      <div class="panel-heading">
        <h2>${escape(list.title)}</h2>
        <div class="schedule-summary"><p>${describeSchedule(list.schedule)}</p>
          <button class="button secondary" type="button" data-action="schedule" data-id="${id}">${icon('today')} Schedule<span class="sr-only"> ${escape(list.title)}</span></button>
        </div>
        <p>${!due ? 'Not scheduled for this day' : date > renderedDate && list.schedule ? 'Upcoming' :
          `${items.filter(item => item.done).length} of ${items.length} items done`}</p>
      </div>
      ${listCheckboxes(list, date, true)}
      <button class="button secondary" type="button" data-action="library" data-target="list" data-id="${id}">${icon('list')} Browse tasks<span class="sr-only"> for ${escape(list.title)}</span></button>
      <form class="item-form" data-form="list-item" data-id="${id}">
        <label>New item<input name="label" maxlength="100" required></label>
        <button class="button secondary" type="submit">${icon('plus')} Add item</button>
        <label class="check-field"><input type="checkbox" name="reuse"> Save for reuse</label>
      </form>
    </section>`;
  }).join('')}</div>` : '<p class="empty">This person has no lists yet.</p>'}`;
}

function dayChoices(numbers, labels, selected) {
  return numbers.map((value, index) => `<label class="day-choice">
    <input type="checkbox" name="days" value="${value}" ${selected.includes(value) ? 'checked' : ''}>
    <span>${labels[index]}</span>
  </label>`).join('');
}

function openSchedule(id) {
  const list = state.personalLists.find(item => item.id === id);
  const schedule = list.schedule ?? { repeat: 'weekly', start: renderedDate };
  const selected = schedule.days ?? [1, 2, 3, 4, 5];
  const monthDays = Array.from({ length: 31 }, (_, index) => index + 1);
  const skipped = new Set(schedule.skip ?? []);
  scheduleDialog.innerHTML = `<form aria-labelledby="schedule-heading">
    <h2 id="schedule-heading">Schedule ${escape(list.title)}</h2>
    <label>Repeat<select name="repeat">
      <option value="none">No schedule</option><option value="once">One date</option>
      <option value="weekly">Weekly</option><option value="monthly">Monthly</option>
    </select></label>
    <div class="form-grid">
      <label>Start date<input type="date" name="start" value="${schedule.start}" required></label>
      <label>End date <span class="muted">(optional)</span><input type="date" name="end" value="${schedule.end ?? ''}"></label>
    </div>
    <fieldset data-repeat="weekly"><legend>Days of the week</legend>
      <div class="day-choices">${dayChoices(weekdayNumbers, weekdays, schedule.repeat === 'weekly' ? selected : [1, 2, 3, 4, 5])}</div>
    </fieldset>
    <fieldset data-repeat="monthly"><legend>Days of the month</legend>
      <div class="day-choices">${dayChoices(monthDays, monthDays, schedule.repeat === 'monthly' ? selected : [])}</div>
      <p class="hint">Shorter months skip dates they don’t have.</p>
    </fieldset>
    <div class="exceptions">
      <label>Skip a date<input type="date" name="skip"></label>
      <button class="button secondary" type="button" data-add-skip>Add date</button>
      <div class="skip-dates"></div>
    </div>
    <p class="hint">Scheduled lists appear in My Calendar and HomeHub. Each day starts with fresh checkmarks.</p>
    <p role="alert" class="schedule-error"></p>
    <div class="form-actions"><button type="submit" class="button primary">Save schedule</button>
      <button type="button" class="button quiet" data-cancel>Cancel</button></div>
  </form>`;
  const form = scheduleDialog.querySelector('form');
  const fields = form.elements;
  const error = form.querySelector('[role=alert]');
  const owner = listOwnerId;
  function showFields() {
    const repeat = fields.repeat.value;
    const recurring = ['weekly', 'monthly'].includes(repeat);
    fields.start.disabled = repeat === 'none';
    fields.start.parentElement.hidden = fields.start.disabled;
    fields.end.disabled = !recurring;
    fields.end.parentElement.hidden = !recurring;
    form.querySelector('.exceptions').hidden = !recurring;
    for (const group of form.querySelectorAll('[data-repeat]')) {
      group.disabled = group.hidden = group.dataset.repeat !== repeat;
    }
    error.textContent = '';
  }
  function showSkipped() {
    form.querySelector('.skip-dates').innerHTML = [...skipped].sort().map(date =>
      `<button class="button secondary" type="button" data-remove-skip="${date}" aria-label="Remove skipped date ${date}">${formatDate(date)} ${icon('close')}</button>`
    ).join('');
  }
  fields.repeat.value = schedule.repeat;
  fields.repeat.onchange = showFields;
  showFields();
  showSkipped();
  form.querySelector('[data-cancel]').onclick = () => scheduleDialog.close();
  form.querySelector('[data-add-skip]').onclick = () => {
    if (!fields.skip.value) return fields.skip.focus();
    skipped.add(fields.skip.value);
    fields.skip.value = '';
    showSkipped();
  };
  form.querySelector('.skip-dates').onclick = event => {
    const button = event.target.closest('[data-remove-skip]');
    if (button) {
      skipped.delete(button.dataset.removeSkip);
      showSkipped();
    }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const repeat = fields.repeat.value;
    const values = new FormData(form);
    const next = repeat === 'none' ? null : {
      repeat, start: fields.start.value, end: fields.end.value,
      days: values.getAll('days').map(Number), skip: [...skipped, fields.skip.value].filter(Boolean),
    };
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      const saved = await saveChange(draft => {
        const latest = draft.personalLists.find(item => item.id === id);
        if (JSON.stringify(latest?.schedule) !== JSON.stringify(list.schedule)) {
          throw Error('This schedule changed in another tab. Reopen it to see the latest schedule.');
        }
        setListSchedule(draft, owner, id, next);
      });
      state = saved.state;
      scheduleDialog.close();
      render();
      announce(next ? 'Schedule saved.' : 'Schedule removed.');
    } catch (problem) {
      error.textContent = problem.message;
      submit.disabled = false;
    }
  };
  scheduleDialog.showModal();
}

function routineFields(task, index) {
  return `<fieldset class="routine-item" data-routine-item data-id="${escape(task.id)}">
    <legend>Task ${index + 1}</legend>
    <div class="form-grid routine-fields">
      <label>Task name<input name="label" value="${escape(task.label)}" maxlength="80" required></label>
      <label>Icon<select name="icon">${Object.entries(taskIcons).map(([id, [symbol, label]]) =>
        `<option value="${id}" ${id === task.icon ? 'selected' : ''}>${symbol} ${label}</option>`).join('')}</select></label>
    </div>
    <label>Note <span class="muted">(optional)</span><input name="detail" value="${escape(task.detail)}" maxlength="120"></label>
    <div class="form-actions spread">
      <label class="check-field"><input name="required" type="checkbox" ${task.required ? 'checked' : ''}> Counts toward the daily star</label>
      <label class="check-field"><input name="reuse" type="checkbox" ${task.reuse ? 'checked' : ''}> Save for reuse</label>
      <button type="button" class="button quiet" data-action="remove-routine" data-index="${index}">Remove<span class="sr-only"> task ${index + 1}</span></button>
    </div>
  </fieldset>`;
}

function renderRoutines(today) {
  const tasks = getRoutine(state, childId, routineType, today);
  const heading = routineType === 'school' ? 'School-day routine' : 'Weekend routine';
  return `<section class="panel">
    <div class="panel-heading"><h2>Routines</h2><p>Set the tasks that appear each day. Check off which ones count toward the daily star.</p></div>
    <div class="segments" role="group" aria-label="Routine type">
      <button type="button" data-action="routine-type" data-id="school" aria-pressed="${routineType === 'school'}">School days</button>
      <button type="button" data-action="routine-type" data-id="weekend" aria-pressed="${routineType === 'weekend'}">Weekend</button>
    </div>
    <h3>${heading}</h3>
    ${editingRoutine ? `<form id="routine-form" data-form="routine">
      <button type="button" class="button secondary" data-action="library" data-target="routine">${icon('list')} Browse tasks</button>
      <div class="routine-items">${editingRoutine.tasks.map(routineFields).join('')}</div>
      <div class="form-actions">
        <button type="button" class="button secondary" data-action="add-routine">${icon('plus')} Add task</button>
        <button type="submit" class="button primary">Save routine</button>
        <button type="button" class="button quiet" data-action="cancel-routine">Cancel</button>
      </div>
    </form>` : `
      <ul class="parent-task-list">${tasks.map(task => `<li>${taskIcon(task)}<span><strong>${escape(task.label)}</strong>${task.detail ? `<small>${escape(task.detail)}</small>` : ''}</span>${task.required ? `<span class="task-star" aria-label="Counts toward the daily star">${starIcon()}</span>` : ''}</li>`).join('')}</ul>
      ${tasks.length ? '' : '<p class="empty">There are no tasks in this routine.</p>'}
      <button type="button" class="button primary" data-action="edit-routine">Edit routine</button>
    `}
    <p class="hint">School days are Monday–Friday. If today's checklist already has activity, routine changes apply on the next matching day.</p>
  </section>`;
}

function parentChoreRow(chore, today) {
  return `<label class="task-row ${chore.done ? 'is-done' : ''}">
    ${taskIcon(chore)}
    <span class="task-copy"><span class="task-name">${escape(chore.label)}</span>
      ${chore.detail ? `<span class="task-detail">${escape(chore.detail)}</span>` : ''}
    </span>
    <input type="checkbox" data-parent-chore="${escape(chore.id)}" data-owner="${escape(chore.parentId)}"
      aria-label="${escape(chore.label)}" ${chore.done ? 'checked' : ''} ${chore.date > today ? 'disabled' : ''}>
  </label>`;
}

function assignedChores(today) {
  const chores = choresFor(state, choreOwnerId).filter(chore => chore.date >= today || chore.id === linkedChoreId);
  return chores.length ? `<ul class="parent-task-list">${chores.map(chore => `<li data-chore="${escape(chore.id)}" tabindex="-1">
    ${chore.parentId ? parentChoreRow(chore, today) : `${taskIcon(chore)}<span><strong>${escape(chore.label)}</strong>
      <small>${chore.done ? 'Done · ' : ''}${chore.required ? 'Star task' : ''}</small></span>`}
    <small>${chore.date === today ? 'Today' : formatDate(chore.date)}</small>
    <button type="button" class="button quiet" data-action="remove-chore" data-id="${escape(chore.id)}">Remove<span class="sr-only"> ${escape(chore.label)}</span></button>
  </li>`).join('')}</ul>` : '<p class="empty">No extra chores are scheduled.</p>';
}

function renderChores(today) {
  const people = familyPeople(state);
  const parent = people.find(person => person.id === choreOwnerId)?.role === 'parent';
  return `<section class="panel">
    <div class="panel-heading"><h2>Extra chores</h2><p>Assign a one-time chore to a parent or child.</p></div>
    ${state.family ? '' : `<p class="hint">Add parents in <a href="${homeHubFamilyUrl}">HomeHub Family</a> to assign them chores.</p>`}
    <form data-form="chore">
      <label>Assign to<select name="assignee">${people.map(person =>
        `<option value="${escape(person.id)}" ${person.id === choreOwnerId ? 'selected' : ''}>${escape(person.name)} · ${person.role === 'parent' ? 'Parent' : 'Child'}</option>`
      ).join('')}</select></label>
      <button type="button" class="button secondary" data-action="library" data-target="chore">${icon('list')} Browse tasks</button>
      <input type="hidden" name="icon" value="basket">
      <div class="form-grid">
        <label>Chore name<input name="label" placeholder="Put away the laundry" maxlength="80" required></label>
        <label>Date <span class="muted">(optional)</span><input name="dueDate" type="date" min="${today}"></label>
      </div>
      <label>Note <span class="muted">(optional)</span><input name="detail" maxlength="120"></label>
      <p class="hint">Leave the date blank for Today only. Choose a date to show the chore in My Calendar and HomeHub’s calendar.</p>
      <label class="check-field" data-star-option ${parent ? 'hidden' : ''}><input type="checkbox" name="required" ${parent ? 'disabled' : ''}> Counts toward the daily star</label>
      <label class="check-field"><input type="checkbox" name="reuse"> Save for reuse</label>
      <button type="submit" class="button primary">${icon('plus')} Assign chore</button>
    </form>
    <h3>Today and upcoming</h3>
    <div id="assigned-chores">${assignedChores(today)}</div>
  </section>`;
}

function rewardStatus(reward) {
  if (reward.paidAt) return `Paid ${formatDate(localDate(new Date(reward.paidAt)))}`;
  return reward.amount > 0 ? 'Approved · awaiting payment' : 'Approved';
}

function renderRewards(today) {
  if (selectedWeek > today) selectedWeek = weekStart(today);
  const current = weekView(state, childId, today, today);
  const week = weekView(state, childId, selectedWeek, today);
  const settings = current.reward ? weekView(state, childId, addDays(current.start, 7), today) : current;
  const day = dayView(state, childId, correctionDate);
  const history = rewardHistory(state, childId);
  return `<div class="parent-grid">
    <section class="panel">
      <div class="panel-heading"><h2>Weekly reward</h2><p>Approve a reward once the weekly goal is reached.</p></div>
      <div class="week-picker">
        <button class="button secondary icon-button" type="button" data-action="previous-week" aria-label="Previous week">${icon('left')}</button>
        <strong>${inRange(week)}, ${week.start.slice(0, 4)}</strong>
        <button class="button secondary icon-button" type="button" data-action="next-week" aria-label="Next week" ${week.start >= current.start ? 'disabled' : ''}>${icon('right')}</button>
      </div>
      <p class="reward-summary">${starIcon()} <strong>${week.stars} / ${week.target} stars</strong> ${week.amount === null ? '' : `<span>· ${money(week.amount)}</span>`}</p>
      ${week.reward ? `<p class="reward-status">${rewardStatus(week.reward)}</p>` : ''}
      ${!week.reward && week.earned ? '<button type="button" class="button primary" data-action="approve">Approve reward</button>' : ''}
      ${week.reward?.amount > 0 && !week.reward.paidAt ? `<button type="button" class="button primary" data-action="paid" data-id="${week.start}">Mark paid</button><p class="hint">Record payment after you’ve paid outside My Lists.</p>` : ''}
    </section>
    <section class="panel">
      <div class="panel-heading"><h2>Reward settings</h2><p>${current.reward ? 'Changes apply starting next Monday.' : 'Changes apply starting this Monday.'}</p></div>
      <form data-form="goal">
        <div class="form-grid">
          <label>Stars per week<input name="target" type="number" min="1" max="7" step="1" value="${settings.target}" required></label>
          <label>USD amount <span class="muted">(optional)</span><input name="amount" type="number" min="0" max="999.99" step="0.01" inputmode="decimal" value="${settings.amount === null ? '' : (settings.amount / 100).toFixed(2)}"></label>
        </div>
        <button type="submit" class="button primary">Save reward settings</button>
      </form>
    </section>
    <section class="panel correction-panel">
      <div class="panel-heading"><h2>Correct a day</h2><p>Update a task, excuse the day, or award its star.</p></div>
      <form data-form="correction" class="correction-form">
        <div class="form-grid">
          <label>Day<input name="date" data-correction-date type="date" value="${correctionDate}" max="${today}" required></label>
          <label>Daily star<select name="status">
            <option value="automatic" ${day.status === 'automatic' ? 'selected' : ''}>Use checked tasks</option>
            <option value="excused" ${day.status === 'excused' ? 'selected' : ''}>Excused · no star</option>
            <option value="award" ${day.status === 'award' ? 'selected' : ''}>Award a star</option>
          </select></label>
        </div>
        <button type="submit" class="button primary">Save day status</button>
      </form>
      <div class="task-stack correction-tasks">${[...day.routine, ...day.extras].map(task => taskRow(task, correctionDate, true)).join('')}</div>
    </section>
    <section class="panel history-panel">
      <div class="panel-heading"><h2>Reward history</h2><p>Approved rewards and recorded payments.</p></div>
      ${history.length ? `<ul class="history-list">${history.map(reward => `<li>
        <div><strong>${inRange({ start: reward.week, end: addDays(reward.week, 6) })}, ${reward.week.slice(0, 4)}</strong>
        <p>${reward.starsAtApproval} ${reward.starsAtApproval === 1 ? 'star' : 'stars'} at approval${reward.amount === null ? '' : ` · ${money(reward.amount)}`}</p>
        <small>${rewardStatus(reward)}</small></div>
        ${reward.amount > 0 && !reward.paidAt && reward.week !== week.start ? `<button type="button" class="button secondary" data-action="paid" data-id="${reward.week}">Mark paid</button>` : ''}
      </li>`).join('')}</ul>` : '<p class="empty">No rewards have been approved yet.</p>'}
    </section>
  </div>`;
}

function renderParent(today) {
  const tab = childId || parentTab === 'chores' ? parentTab : 'family';
  const content = tab === 'family' ? renderFamily() : tab === 'routines' ? renderRoutines(today) :
    tab === 'chores' ? renderChores(today) : renderRewards(today);
  return `<div class="page-top parent-top"><div><h1>Parent view</h1><p>Manage routines, extra chores, and rewards.</p></div>${['routines', 'rewards'].includes(tab) ? childPicker() : ''}</div>
    <nav class="parent-nav" aria-label="Parent sections">${parentTabs.map(([id, label]) =>
      `<button type="button" data-action="parent-tab" data-id="${id}" aria-pressed="${tab === id}" ${!childId && ['routines', 'rewards'].includes(id) ? 'disabled' : ''}>${label}</button>`).join('')}
      <button type="button" data-action="library">Task library</button>
    </nav>
    ${content}
    <p class="local-note">${state.family ? '' : 'Example profiles · '}Saved in this browser</p>`;
}

function readLink() {
  listDate = undefined;
  linkedListId = undefined;
  linkedChoreId = undefined;
  const params = new URLSearchParams(location.hash.split('?')[1]);
  if (isParent() && ['chores', 'library'].includes(params.get('tab'))) parentTab = 'chores';
  if (isParent() && params.has('chore')) {
    const chore = state.chores.find(item => item.id === params.get('chore') && item.parentId);
    if (chore && familyPeople(state).some(person => person.id === chore.parentId)) {
      parentTab = 'chores';
      choreOwnerId = chore.parentId;
      linkedChoreId = chore.id;
    }
  }
  if (!isLists()) return;
  const list = state.personalLists.find(item => item.id === params.get('list'));
  if (!list || !familyPeople(state).some(person => person.id === list.ownerId)) return;
  listOwnerId = list.ownerId;
  linkedListId = list.id;
  const date = params.get('date');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date) listDate = date;
}

function render() {
  const active = document.activeElement;
  const focusIdentity = ['task', 'parentChore', 'listItem', 'action', 'correctionDate', 'exampleProfiles', 'listDate'].find(key => active?.dataset[key] !== undefined);
  const activeValue = active?.dataset[focusIdentity];
  const activeId = active?.dataset.id;
  const activeItem = active?.dataset.item;
  renderedDate = todayInBrowser();
  if (correctionDate > renderedDate) correctionDate = renderedDate;
  const children = visibleChildren(state);
  const child = children.find(item => item.id === childId) ?? children[0];
  childId = child?.id;
  const people = familyPeople(state);
  const todayPerson = people.find(item => item.id === todayOwnerId) ?? child ?? people[0];
  todayOwnerId = todayPerson?.id;
  if (!people.some(item => item.id === choreOwnerId)) choreOwnerId = childId ?? people[0]?.id;
  const person = people.find(item => item.id === listOwnerId) ?? child ?? people[0];
  listOwnerId = person?.id;
  navigation.innerHTML = `<a href="#today" ${isParent() || isLists() ? '' : 'aria-current="page"'}>${icon('today')} Today</a>
    <a href="#lists" ${isLists() ? 'aria-current="page"' : ''}>${icon('list')} Lists</a>
    <a href="#parents" ${isParent() ? 'aria-current="page"' : ''}>${icon('settings')} Parent view</a>`;
  main.innerHTML = storageError ? `<section class="panel"><h1>My Lists</h1><p role="alert">${storageError}</p></section>` :
    isParent() ? renderParent(renderedDate) : isLists() ? renderPersonalLists(person) : renderToday(todayPerson, renderedDate);
  if (focusIdentity && active !== document.activeElement) {
    [...main.querySelectorAll('[data-task], [data-parent-chore], [data-list-item], [data-action], [data-correction-date], [data-example-profiles], [data-list-date]')].find(element =>
      element.dataset[focusIdentity] === activeValue && element.dataset.id === activeId &&
      element.dataset.item === activeItem)?.focus({ preventScroll: true });
  }
  if (linkedListId && isLists()) {
    [...main.querySelectorAll('[data-list]')].find(element => element.dataset.list === linkedListId)?.focus();
    linkedListId = undefined;
  }
  if (linkedChoreId && isParent()) {
    [...main.querySelectorAll('[data-chore]')].find(element => element.dataset.chore === linkedChoreId)?.focus();
  }
}

function openLinkedLibrary() {
  if (isParent() && new URLSearchParams(location.hash.split('?')[1]).get('tab') === 'library' && !storageError) {
    history.replaceState(null, '', '#parents?tab=chores');
    browseTasks('chore');
  }
}

async function commit(change, success) {
  try {
    const saved = await saveChange(change);
    state = saved.state;
    if (typeof success === 'function') success(saved.result);
    else {
      render();
      if (success) announce(success);
    }
  } catch (error) {
    load();
    if (!isParent()) render();
    announce(error.message || 'My Lists could not save this change.', true);
  }
}

function refreshDay() {
  const today = todayInBrowser();
  if (renderedDate !== today) {
    if (selectedWeek === weekStart(renderedDate)) selectedWeek = weekStart(today);
    if (correctionDate === renderedDate) correctionDate = today;
    render();
  }
}

function captureRoutine() {
  editingRoutine.tasks = [...main.querySelectorAll('[data-routine-item]')].map(item => ({
    id: item.dataset.id,
    label: item.querySelector('[name=label]').value,
    icon: item.querySelector('[name=icon]').value,
    detail: item.querySelector('[name=detail]').value,
    required: item.querySelector('[name=required]').checked,
    reuse: item.querySelector('[name=reuse]').checked,
  }));
}

function browseTasks(target, listId) {
  const owner = target === 'list' ? listOwnerId : target === 'chore' ? choreOwnerId : childId;
  const person = familyPeople(state).find(person => person.id === owner);
  const save = async change => {
    state = (await saveChange(change)).state;
  };
  openLibrary({
    audience: person?.role === 'parent' ? 'Adults' : 'Kids',
    target, savedTasks: () => state.savedTasks, save,
    async use(tasks) {
      if (target === 'routine') {
        captureRoutine();
        editingRoutine.tasks.push(...tasks.map(task => ({
          id: crypto.randomUUID(), label: task.label, detail: task.detail, icon: task.icon, required: true,
        })));
        render();
        main.querySelector('#routine-form [type=submit]')?.focus();
      } else if (target === 'chore') {
        const form = main.querySelector('[data-form=chore]');
        const task = tasks[0];
        form.elements.label.value = task.label;
        form.elements.detail.value = task.detail;
        form.elements.icon.value = task.icon;
        form.elements.label.focus();
      } else if (target === 'list') {
        const rows = tasks.map(task => ({ id: crypto.randomUUID(), label: task.label }));
        await save(draft => {
          for (const row of rows) addListItem(draft, owner, listId, row.id, row.label);
        });
        render();
        announce(`${rows.length} ${rows.length === 1 ? 'item' : 'items'} added.`);
      }
    },
  });
}

main.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id, index } = button.dataset;
  const today = todayInBrowser();
  const selectedChild = childId;
  const time = new Date().toISOString();
  if (action === 'child' || action === 'today-person') {
    todayOwnerId = listOwnerId = choreOwnerId = id;
    if (visibleChildren(state).some(child => child.id === id)) childId = id;
    editingRoutine = undefined;
  }
  if (action === 'manage-chores') {
    parentTab = 'chores';
    choreOwnerId = todayOwnerId;
    location.hash = '#parents';
    return;
  }
  if (action === 'list-owner') {
    listOwnerId = id;
    history.replaceState(null, '', '#lists');
  }
  if (action === 'list-today') {
    listDate = undefined;
    history.replaceState(null, '', '#lists');
  }
  if (action === 'schedule') return openSchedule(id);
  if (action === 'library') return browseTasks(button.dataset.target, id);
  if (action === 'open-lists') {
    listOwnerId = id;
    location.hash = '#lists';
    return;
  }
  if (action === 'parent-tab') {
    parentTab = id;
    editingRoutine = undefined;
    linkedChoreId = undefined;
    history.replaceState(null, '', '#parents');
  }
  if (action === 'routine-type') { routineType = id; editingRoutine = undefined; }
  if (action === 'edit-routine') {
    const tasks = getRoutine(state, childId, routineType, today);
    editingRoutine = { tasks: structuredClone(tasks), original: JSON.stringify(tasks) };
  }
  if (action === 'cancel-routine') editingRoutine = undefined;
  if (action === 'add-routine' || action === 'remove-routine') {
    captureRoutine();
    if (action === 'add-routine') editingRoutine.tasks.push({ id: crypto.randomUUID(), label: '', icon: 'sparkles', required: true });
    else editingRoutine.tasks.splice(Number(index), 1);
  }
  if (action === 'previous-week') selectedWeek = addDays(selectedWeek, -7);
  if (action === 'next-week') selectedWeek = addDays(selectedWeek, 7);
  const week = selectedWeek;
  if (action === 'approve') return commit(draft => approveReward(draft, selectedChild, week, today, time), 'Reward approved.');
  if (action === 'paid') return commit(draft => markPaid(draft, selectedChild, id, time), 'Payment recorded.');
  if (action === 'remove-chore') {
    const assignee = choreOwnerId;
    return commit(draft => removeChore(draft, assignee, id), 'Chore removed.');
  }
  if (action === 'remove-list-item') {
    const owner = listOwnerId;
    return commit(draft => removeListItem(draft, owner, id, button.dataset.item), 'Item removed.');
  }
  render();
  if (action === 'add-routine' || action === 'edit-routine') {
    const fields = main.querySelectorAll('[data-routine-item] [name=label]');
    (action === 'edit-routine' ? fields[0] : fields[fields.length - 1])?.focus();
  }
});

main.addEventListener('change', event => {
  const input = event.target;
  const today = todayInBrowser();
  if (input.matches('[name=assignee]')) {
    choreOwnerId = input.value;
    linkedChoreId = undefined;
    history.replaceState(null, '', '#parents');
    const parent = familyPeople(state).find(person => person.id === choreOwnerId)?.role === 'parent';
    const option = main.querySelector('[data-star-option]');
    option.hidden = option.firstElementChild.disabled = parent;
    main.querySelector('#assigned-chores').innerHTML = assignedChores(today);
    return;
  }
  if (input.matches('[data-parent-chore]')) {
    const { owner, parentChore } = input.dataset;
    const done = input.checked;
    return commit(draft => setParentChoreDone(draft, owner, parentChore, today, done), done ? 'Chore completed.' : 'Chore unchecked.');
  }
  if (input.matches('[data-list-date]')) {
    if (!input.validity.valid || !input.value) return;
    listDate = input.value;
    history.replaceState(null, '', '#lists');
    render();
    return;
  }
  if (input.matches('[data-example-profiles]')) {
    const show = input.checked;
    commit(draft => showExampleProfiles(draft, show));
    return;
  }
  if (input.matches('[data-list-item]')) {
    const owner = isLists() ? listOwnerId : todayOwnerId;
    const { id, listItem, date } = input.dataset;
    if (date && (date > today || (!isLists() && date !== today))) return refreshDay();
    const done = input.checked;
    commit(draft => setListItemDone(draft, owner, id, listItem, done, date), done ? '✓ Nice work!' : 'Item unchecked.');
    return;
  }
  if (input.matches('[data-correction-date]')) {
    if (!input.validity.valid || !input.value) return;
    correctionDate = input.value;
    render();
    return;
  }
  if (!input.matches('[data-task]')) return;
  const { task, date, correction } = input.dataset;
  if (date !== today && correction === 'false') {
    refreshDay();
    return;
  }
  const done = input.checked;
  const selectedChild = childId;
  commit(draft => {
    const before = dayView(draft, selectedChild, date);
    const wasDone = [...before.routine, ...before.extras].find(item => item.id === task)?.done;
    setCompletion(draft, selectedChild, date, today, task, done);
    return { earned: !before.star && dayView(draft, selectedChild, date).star, changed: done !== wasDone };
  }, ({ earned, changed }) => {
    render();
    if (!changed) return;
    if (correction === 'true') return announce('Task updated.');
    if (!done) return announce('Task unchecked.');
    const row = [...main.querySelectorAll('[data-task]')].find(item => item.dataset.task === task)?.closest('label');
    if (selectedChild === childId) row?.classList.add('just-done');
    announce(earned ? '⭐ You earned today’s star!' : '✓ Nice work!');
  });
});

main.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const values = new FormData(form);
  const today = todayInBrowser();
  const selectedChild = childId;
  const owner = listOwnerId;
  if (form.dataset.form === 'list') {
    const id = crypto.randomUUID();
    return commit(draft => createPersonalList(draft, owner, id, values.get('title')), 'List created.');
  }
  if (form.dataset.form === 'list-item') {
    const id = crypto.randomUUID();
    return commit(draft => {
      addListItem(draft, owner, form.dataset.id, id, values.get('label'));
      if (values.has('reuse')) saveTask(draft, { id: 'saved-' + id, label: values.get('label'), icon: 'sparkles' });
    }, () => {
      render();
      [...main.querySelectorAll('.item-form')].find(item => item.dataset.id === form.dataset.id)?.querySelector('input').focus();
      announce('Item added.');
    });
  }
  if (form.dataset.form === 'routine') {
    captureRoutine();
    const { tasks, original } = editingRoutine;
    const templates = tasks.filter(task => task.reuse).map(task => ({ ...task, id: crypto.randomUUID() }));
    const type = routineType;
    commit(draft => {
      if (JSON.stringify(getRoutine(draft, selectedChild, type, today)) !== original) {
        throw Error('This routine changed in another tab. Cancel and reopen the editor.');
      }
      updateRoutine(draft, selectedChild, type, today, tasks);
      for (const template of templates) saveTask(draft, template);
    }, () => {
      editingRoutine = undefined;
      render();
      main.querySelector('[data-action=edit-routine]')?.focus();
      announce('Routine saved.');
    });
  }
  if (form.dataset.form === 'chore') {
    const task = {
      id: `extra-${crypto.randomUUID()}`, icon: values.get('icon'), label: values.get('label'),
      detail: values.get('detail'), required: values.has('required'),
    };
    commit(draft => {
      assignChore(draft, values.get('assignee'), today, task, values.get('dueDate'));
      if (values.has('reuse')) saveTask(draft, { ...task, id: 'saved-' + task.id });
    }, 'Chore assigned.');
  }
  if (form.dataset.form === 'goal') {
    const amount = values.get('amount') === '' ? null : Math.round(Number(values.get('amount')) * 100);
    commit(draft => setGoal(draft, selectedChild, today, Number(values.get('target')), amount), 'Reward settings saved.');
  }
  if (form.dataset.form === 'correction') {
    commit(draft => setDayStatus(draft, selectedChild, values.get('date'), today, values.get('status')), 'Day status saved.');
  }
});

window.addEventListener('hashchange', () => {
  editingRoutine = undefined;
  if (scheduleDialog.open) scheduleDialog.close();
  if (libraryDialog.open) libraryDialog.close();
  readLink();
  if (location.hash === '#family') parentTab = 'family';
  clearTimeout(noticeTimer);
  notice.textContent = '';
  render();
  openLinkedLibrary();
  if (!document.activeElement.matches('[data-list], [data-chore]')) {
    main.focus();
    window.scrollTo(0, 0);
  }
});
window.addEventListener('storage', event => {
  if (event.key === 'my-calendar:household-zone:v1') return refreshDay();
  if (![familyStorageKey, storageKey, null].includes(event.key)) return;
  load();
  if (!isParent() || event.key === familyStorageKey || (parentTab === 'chores' && !main.querySelector('[data-form=chore] input:focus'))) {
    if (event.key === familyStorageKey) editingRoutine = undefined;
    render();
  }
});
document.addEventListener('visibilitychange', refreshDay);
setInterval(refreshDay, 15000);
load();
readLink();
render();
openLinkedLibrary();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline shell unavailable.', error));
  });
}
