import { builtInTasks, findTasks } from './tasks.js';
import { forgetTask, saveTask } from './model.js';
import { icon, taskIcons } from './icons.js';

const dialog = document.querySelector('#library');
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function openLibrary({ audience, target, savedTasks, save, use }) {
  const selected = new Map();
  const multiple = target === 'routine' || target === 'list';
  const action = target === 'routine' ? 'Add to routine' : target === 'list' ? 'Add to list' : 'Use for chore';
  dialog.innerHTML = `<div class="library-top">
    <div class="section-heading"><h2 id="library-heading">Task library</h2>
      <button type="button" class="button quiet icon-button" aria-label="Close library" data-close>${icon('close')}</button>
    </div>
    <div class="segments" role="group" aria-label="Task groups">
      ${['Kids', 'Adults', 'Saved'].map(group => `<button type="button" data-group="${group}">${group}</button>`).join('')}
    </div>
    <div class="library-filters">
      <label>Search tasks<input type="search" placeholder="e.g. laundry"></label>
      <label>Category<select></select></label>
    </div>
  </div>
  <div class="library-body">
    <form data-custom>
      <h3>Save a task for reuse</h3>
      <label>Task name<input name="label" maxlength="80" required></label>
      <label>Note <span class="muted">(optional)</span><input name="detail" maxlength="120"></label>
      <button type="submit" class="button secondary">Save task</button>
    </form>
    <div class="library-results"></div>
  </div>
  <div class="library-bottom">
    <p role="status"></p>
    ${target ? '<button type="button" class="button primary" data-use disabled></button>' : ''}
  </div>`;
  const search = dialog.querySelector('input[type=search]');
  const category = dialog.querySelector('select');
  const custom = dialog.querySelector('[data-custom]');
  const results = dialog.querySelector('.library-results');
  const status = dialog.querySelector('[role=status]');
  const apply = dialog.querySelector('[data-use]');
  let visible = [];

  function updateSelection() {
    if (!apply) return;
    apply.disabled = selected.size === 0;
    apply.textContent = action + (multiple && selected.size ? ` (${selected.size})` : '');
  }

  function showResults() {
    visible = findTasks(savedTasks(), audience, category.value, search.value);
    results.innerHTML = visible.map((task, index) => {
      const pinned = savedTasks().some(saved => saved.label.toLowerCase() === task.label.toLowerCase() && saved.detail === task.detail);
      const label = `<span class="task-icon ${escape(task.icon)}" aria-hidden="true">${taskIcons[task.icon]?.[0] ?? '✨'}</span>
        <span class="task-copy"><strong>${escape(task.label)}</strong>
        ${task.detail ? `<small>${escape(task.detail)}</small>` : ''}</span>`;
      return `<div class="library-row">
        ${target ? `<label class="check-field"><input type="${multiple ? 'checkbox' : 'radio'}" name="pick"
          data-pick="${index}" ${selected.has(task.id) ? 'checked' : ''}>${label}</label>` : label}
        ${audience === 'Saved' ? `<button type="button" class="button quiet" data-forget="${index}" aria-label="Remove ${escape(task.label)} from Saved">Remove</button>` :
          `<button type="button" class="button quiet" data-save="${index}" aria-label="Save ${escape(task.label)}" ${pinned ? 'disabled' : ''}>${pinned ? 'Saved' : 'Save'}</button>`}
      </div>`;
    }).join('') || `<p class="empty">${audience === 'Saved' && !search.value ? 'Save a task here or choose Save next to a built-in task.' : 'No matching tasks. Try another search or category.'}</p>`;
    updateSelection();
  }

  function showGroup(group) {
    audience = group;
    search.value = '';
    status.textContent = '';
    for (const button of dialog.querySelectorAll('[data-group]')) {
      button.setAttribute('aria-pressed', button.dataset.group === audience);
    }
    custom.hidden = audience !== 'Saved';
    category.parentElement.hidden = audience === 'Saved';
    const categories = new Set(builtInTasks.filter(task => task.audience === audience).map(task => task.category));
    category.innerHTML = '<option value="">All categories</option>' +
      [...categories].map(name => `<option>${escape(name)}</option>`).join('');
    showResults();
    dialog.querySelector('.library-body').scrollTop = 0;
  }

  async function write(change, message) {
    const controls = [...dialog.querySelectorAll('button:not(:disabled)')];
    controls.forEach(button => { button.disabled = true; });
    try {
      await save(change);
      status.textContent = message;
      showResults();
      return true;
    } catch (error) {
      status.textContent = error.message;
      return false;
    } finally {
      controls.forEach(button => { button.disabled = false; });
    }
  }

  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  for (const button of dialog.querySelectorAll('[data-group]')) {
    button.onclick = () => showGroup(button.dataset.group);
  }
  search.oninput = category.onchange = () => {
    showResults();
    dialog.querySelector('.library-body').scrollTop = 0;
  };
  results.onchange = event => {
    const task = visible[event.target.dataset.pick];
    if (!task) return;
    if (!multiple) selected.clear();
    for (const [id, item] of selected) {
      if (item.label === task.label && item.detail === task.detail) selected.delete(id);
    }
    if (event.target.checked) selected.set(task.id, task);
    else selected.delete(task.id);
    updateSelection();
  };
  results.onclick = async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.save !== undefined) {
      const task = { ...visible[button.dataset.save], id: crypto.randomUUID() };
      await write(state => saveTask(state, task), 'Saved for reuse.');
    } else if (button.dataset.forget !== undefined) {
      const task = visible[button.dataset.forget];
      if (await write(state => forgetTask(state, task.id), 'Removed from Saved.')) {
        selected.delete(task.id);
        updateSelection();
      }
    }
  };
  custom.onsubmit = async event => {
    event.preventDefault();
    const values = new FormData(custom);
    const task = { id: crypto.randomUUID(), label: values.get('label'), detail: values.get('detail'), icon: 'sparkles' };
    if (await write(state => saveTask(state, task), 'Saved for reuse.')) {
      custom.reset();
      search.value = '';
      showResults();
    }
  };
  if (apply) apply.onclick = async () => {
    apply.disabled = true;
    try {
      await use([...selected.values()]);
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
      updateSelection();
    }
  };
  showGroup(audience);
  dialog.showModal();
}
