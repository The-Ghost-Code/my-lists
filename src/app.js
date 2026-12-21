import {
  addDays, addListItem, approveReward, assignChore, createPersonalList, createState,
  dayView, familyPeople, familyStorageKey, formatDate, getRoutine, localDate,
  markPaid, removeChore, removeListItem, rewardHistory, setCompletion, setDayStatus,
  setGoal, setListItemDone, showExampleProfiles, updateRoutine,
  visibleChildren, weekStart, weekView,
} from './model.js';
import { readState, saveChange, storageKey } from './store.js';
import { avatars, icon, taskIcons } from './icons.js';

const main = document.querySelector('#main');
const navigation = document.querySelector('#navigation');
const notice = document.querySelector('#notice');
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let state;
let storageError;
let childId = 'milo';
let listOwnerId;
let parentTab = location.hash === '#family' ? 'family' : 'routines';
let routineType = 'school';
let editingRoutine;
let correctionDate = localDate();
let selectedWeek = weekStart(correctionDate);
let renderedDate;
let noticeTimer;

const isParent = () => ['#parents', '#family'].includes(location.hash);
const isLists = () => location.hash === '#lists';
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

function renderToday(child, today) {
  if (!child) return `<section class="panel empty-today">
    <h1>Today</h1><p>Add a child to give them a daily checklist.</p>
    <a class="button primary" href="#family">Manage family</a>
  </section>`;
  const day = dayView(state, child.id, today);
  const week = weekView(state, child.id, today, today);
  const taskCount = day.routine.length + day.extras.length;
  const doneCount = [...day.routine, ...day.extras].filter(task => task.done).length;
  const subheading = day.star ? 'You earned your star for today!' :
    day.status === 'excused' ? 'Today is excused. You can still check off your tasks.' :
    day.required ? 'Finish your star tasks to earn today’s star.' :
      taskCount ? 'Check off your tasks as you go.' : 'Your parent can set up your routine in Parent view.';
  return `<div class="page-top">
    <div class="date-line">${icon('today')} <span>${formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
    ${childPicker()}
  </div>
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
      <div class="section-heading">
        <div><h2 id="task-heading">Today’s tasks</h2><p class="task-key">${starIcon()} <span>Counts toward your daily star</span></p></div>
        <span class="done-count">${doneCount} of ${taskCount} done</span>
      </div>
      <div class="task-stack">${day.routine.map(task => taskRow(task, today)).join('')}
        ${!day.routine.length && !day.extras.length ? '<p class="empty">You have no tasks today.</p>' : ''}
      </div>
      ${day.extras.length ? `<h3 class="extra-heading">Extra chores</h3><div class="task-stack">${day.extras.map(task => taskRow(task, today)).join('')}</div>` : ''}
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

function renderPersonalLists(person) {
  const lists = state.personalLists.filter(list => list.ownerId === person.id);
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
  ${lists.length ? `<div class="parent-grid personal-lists">${lists.map(list => {
    const id = escape(list.id);
    return `<section class="panel">
      <div class="panel-heading"><h2>${escape(list.title)}</h2>
      <p>${list.items.filter(item => item.done).length} of ${list.items.length} items done</p></div>
      ${list.items.length ? `<ul class="personal-items">${list.items.map(item => `<li>
        <label class="check-field"><input type="checkbox" data-list-item="${escape(item.id)}" data-id="${id}" ${item.done ? 'checked' : ''}><span>${escape(item.label)}</span></label>
        <button type="button" class="button quiet icon-button" data-action="remove-list-item" data-id="${id}" data-item="${escape(item.id)}" aria-label="Remove ${escape(item.label)}">${icon('close')}</button>
      </li>`).join('')}</ul>` : ''}
      <form class="item-form" data-form="list-item" data-id="${id}">
        <label>New item<input name="label" maxlength="100" required></label>
        <button class="button secondary" type="submit">${icon('plus')} Add item</button>
      </form>
    </section>`;
  }).join('')}</div>` : '<p class="empty">This person has no lists yet.</p>'}`;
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

function renderChores(today) {
  const chores = state.chores.filter(chore => chore.childId === childId &&
    (chore.dueDate ?? chore.assignedOn) >= today)
    .sort((a, b) => (a.dueDate ?? a.assignedOn).localeCompare(b.dueDate ?? b.assignedOn));
  return `<section class="panel">
    <div class="panel-heading"><h2>Extra chores</h2><p>Assign a one-time chore to this child.</p></div>
    <form data-form="chore">
      <div class="form-grid">
        <label>Chore name<input name="label" placeholder="Put away the laundry" maxlength="80" required></label>
        <label>Date <span class="muted">(optional)</span><input name="dueDate" type="date" min="${today}"></label>
      </div>
      <label>Note <span class="muted">(optional)</span><input name="detail" maxlength="120"></label>
      <p class="hint">Leave the date blank to add the chore to Today. Choose a date to include it in the My Calendar export.</p>
      <label class="check-field"><input type="checkbox" name="required"> Counts toward the daily star</label>
      <button type="submit" class="button primary">${icon('plus')} Assign chore</button>
    </form>
    <h3>Today and upcoming</h3>
    ${chores.length ? `<ul class="parent-task-list">${chores.map(chore => `<li>${taskIcon(chore)}
      <span><strong>${escape(chore.label)}</strong><small>${chore.dueDate ? formatDate(chore.dueDate) : 'Today'}${chore.required ? ' · Star task' : ''}</small></span>
      <button type="button" class="button quiet" data-action="remove-chore" data-id="${escape(chore.id)}">Remove<span class="sr-only"> ${escape(chore.label)}</span></button></li>`).join('')}</ul>`
      : '<p class="empty">No extra chores are scheduled.</p>'}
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
  const tab = childId ? parentTab : 'family';
  const content = tab === 'family' ? renderFamily() : tab === 'routines' ? renderRoutines(today) :
    tab === 'chores' ? renderChores(today) : renderRewards(today);
  return `<div class="page-top parent-top"><div><h1>Parent view</h1><p>Manage routines, extra chores, and rewards.</p></div>${tab === 'family' ? '' : childPicker()}</div>
    <nav class="parent-nav" aria-label="Parent sections">${parentTabs.map(([id, label]) =>
      `<button type="button" data-action="parent-tab" data-id="${id}" aria-pressed="${tab === id}" ${!childId && id !== 'family' ? 'disabled' : ''}>${label}</button>`).join('')}</nav>
    ${content}
    <p class="local-note">${state.family ? '' : 'Example profiles · '}Saved in this browser</p>`;
}

function render() {
  const active = document.activeElement;
  const focusIdentity = ['task', 'listItem', 'action', 'correctionDate', 'exampleProfiles'].find(key => active?.dataset[key] !== undefined);
  const activeValue = active?.dataset[focusIdentity];
  const activeId = active?.dataset.id;
  const activeItem = active?.dataset.item;
  renderedDate = localDate();
  if (correctionDate > renderedDate) correctionDate = renderedDate;
  const children = visibleChildren(state);
  const child = children.find(item => item.id === childId) ?? children[0];
  childId = child?.id;
  const people = familyPeople(state);
  const person = people.find(item => item.id === listOwnerId) ?? child ?? people[0];
  listOwnerId = person?.id;
  navigation.innerHTML = `<a href="#today" ${isParent() || isLists() ? '' : 'aria-current="page"'}>${icon('today')} Today</a>
    <a href="#lists" ${isLists() ? 'aria-current="page"' : ''}>${icon('list')} Lists</a>
    <a href="#parents" ${isParent() ? 'aria-current="page"' : ''}>${icon('settings')} Parent view</a>`;
  main.innerHTML = storageError ? `<section class="panel"><h1>My Lists</h1><p role="alert">${storageError}</p></section>` :
    isParent() ? renderParent(renderedDate) : isLists() ? renderPersonalLists(person) : renderToday(child, renderedDate);
  if (focusIdentity && active !== document.activeElement) {
    [...main.querySelectorAll('[data-task], [data-list-item], [data-action], [data-correction-date], [data-example-profiles]')].find(element =>
      element.dataset[focusIdentity] === activeValue && element.dataset.id === activeId &&
      element.dataset.item === activeItem)?.focus({ preventScroll: true });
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
  if (renderedDate !== localDate()) {
    if (selectedWeek === weekStart(renderedDate)) selectedWeek = weekStart(localDate());
    if (correctionDate === renderedDate) correctionDate = localDate();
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
  }));
}

main.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id, index } = button.dataset;
  const today = localDate();
  const selectedChild = childId;
  const time = new Date().toISOString();
  if (action === 'child') { childId = id; listOwnerId = id; editingRoutine = undefined; }
  if (action === 'list-owner') listOwnerId = id;
  if (action === 'open-lists') {
    listOwnerId = id;
    location.hash = '#lists';
    return;
  }
  if (action === 'parent-tab') { parentTab = id; editingRoutine = undefined; }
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
  if (action === 'remove-chore') return commit(draft => removeChore(draft, selectedChild, id), 'Chore removed.');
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
  const today = localDate();
  if (input.matches('[data-example-profiles]')) {
    const show = input.checked;
    commit(draft => showExampleProfiles(draft, show));
    return;
  }
  if (input.matches('[data-list-item]')) {
    const owner = listOwnerId;
    const { id, listItem } = input.dataset;
    const done = input.checked;
    commit(draft => setListItemDone(draft, owner, id, listItem, done), done ? 'Item checked.' : 'Item unchecked.');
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
  const today = localDate();
  const selectedChild = childId;
  const owner = listOwnerId;
  if (form.dataset.form === 'list') {
    const id = crypto.randomUUID();
    return commit(draft => createPersonalList(draft, owner, id, values.get('title')), 'List created.');
  }
  if (form.dataset.form === 'list-item') {
    const id = crypto.randomUUID();
    return commit(draft => addListItem(draft, owner, form.dataset.id, id, values.get('label')), () => {
      render();
      [...main.querySelectorAll('.item-form')].find(item => item.dataset.id === form.dataset.id)?.querySelector('input').focus();
      announce('Item added.');
    });
  }
  if (form.dataset.form === 'routine') {
    captureRoutine();
    const { tasks, original } = editingRoutine;
    const type = routineType;
    commit(draft => {
      if (JSON.stringify(getRoutine(draft, selectedChild, type, today)) !== original) {
        throw Error('This routine changed in another tab. Cancel and reopen the editor.');
      }
      updateRoutine(draft, selectedChild, type, today, tasks);
    }, () => {
      editingRoutine = undefined;
      render();
      main.querySelector('[data-action=edit-routine]')?.focus();
      announce('Routine saved.');
    });
  }
  if (form.dataset.form === 'chore') {
    const task = {
      id: `extra-${crypto.randomUUID()}`, icon: 'basket', label: values.get('label'),
      detail: values.get('detail'), required: values.has('required'),
    };
    commit(draft => assignChore(draft, selectedChild, today, task, values.get('dueDate')), 'Chore assigned.');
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
  if (location.hash === '#family') parentTab = 'family';
  clearTimeout(noticeTimer);
  notice.textContent = '';
  render();
  main.focus();
  window.scrollTo(0, 0);
});
window.addEventListener('storage', event => {
  if (![familyStorageKey, storageKey, null].includes(event.key)) return;
  load();
  if (!isParent() || event.key === familyStorageKey) {
    if (event.key === familyStorageKey) editingRoutine = undefined;
    render();
  }
});
document.addEventListener('visibilitychange', refreshDay);
setInterval(refreshDay, 15000);
load();
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline shell unavailable.', error));
  });
}
