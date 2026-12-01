// Study Planner Application — Vanilla JavaScript + Browser Local Storage

const STORAGE_KEYS = {
  TASKS: 'study_planner_tasks_v1',
  INITIALIZED: 'study_planner_initialized_v1',
};

const PRIORITY_WEIGHT = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const state = {
  tasks: [],
  statusFilter: 'all', // 'all' | 'pending' | 'completed'
  subjectFilter: 'all', // 'all' | string
  searchQuery: '',
  sortBy: 'dueDate', // 'dueDate' | 'priority' | 'newest'
  modalMode: 'edit', // 'add' | 'edit'
  pendingDeleteId: null,
};

let toastTimer = null;

// ============================================================================
// Date & Formatting Utilities
// ============================================================================

function getLocalISODate(offsetDays = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatHeaderDate() {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
}

function formatDueDateInfo(dueDateStr, isCompleted) {
  const [year, month, day] = dueDateStr.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(due);

  if (isCompleted) {
    return { label: `Due ${formatted}`, tone: 'normal' };
  }

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      label: `Overdue ${overdueDays}d (${formatted})`,
      tone: 'overdue',
    };
  }

  if (diffDays === 0) {
    return { label: `Due Today (${formatted})`, tone: 'today' };
  }

  if (diffDays === 1) {
    return { label: `Due Tomorrow (${formatted})`, tone: 'normal' };
  }

  return { label: `Due ${formatted}`, tone: 'normal' };
}

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// Local Storage Persistence
// ============================================================================

function getStarterTasks() {
  const now = Date.now();
  return [
    {
      id: generateId(),
      title: 'Complete Calculus Problem Set 4',
      subject: 'Calculus II',
      dueDate: getLocalISODate(1),
      priority: 'High',
      completed: false,
      createdAt: now - 300000,
    },
    {
      id: generateId(),
      title: 'Implement Binary Search Tree Lab',
      subject: 'Computer Science',
      dueDate: getLocalISODate(0),
      priority: 'High',
      completed: false,
      createdAt: now - 240000,
    },
    {
      id: generateId(),
      title: 'Review Chapter 6 Reaction Mechanisms',
      subject: 'Organic Chemistry',
      dueDate: getLocalISODate(4),
      priority: 'Medium',
      completed: false,
      createdAt: now - 180000,
    },
    {
      id: generateId(),
      title: 'Outline Macroeconomics Policy Brief',
      subject: 'Macroeconomics',
      dueDate: getLocalISODate(-1),
      priority: 'Low',
      completed: true,
      createdAt: now - 120000,
    },
  ];
}

function loadTasks() {
  try {
    const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    const raw = localStorage.getItem(STORAGE_KEYS.TASKS);

    if (!isInitialized) {
      const starter = getStarterTasks();
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(starter));
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      return starter;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.subject === 'string' &&
        typeof item.dueDate === 'string' &&
        ['High', 'Medium', 'Low'].includes(item.priority)
    );
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    showToast('Unable to save changes to browser storage.');
  }
}

// ============================================================================
// Filtering, Sorting & Computed Data
// ============================================================================

function getUniqueSubjects() {
  const counts = new Map();
  for (const task of state.tasks) {
    const key = task.subject.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function getFilteredTasks() {
  const query = state.searchQuery.trim().toLowerCase();

  const filtered = state.tasks.filter((task) => {
    if (state.statusFilter === 'pending' && task.completed) return false;
    if (state.statusFilter === 'completed' && !task.completed) return false;
    if (state.subjectFilter !== 'all' && task.subject !== state.subjectFilter) return false;

    if (query) {
      const titleMatch = task.title.toLowerCase().includes(query);
      const subjectMatch = task.subject.toLowerCase().includes(query);
      if (!titleMatch && !subjectMatch) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    // Keep pending tasks above completed when viewing "All" and sorting by due date or priority
    if (state.statusFilter === 'all' && a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    if (state.sortBy === 'priority') {
      const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (weightDiff !== 0) return weightDiff;
      return a.dueDate.localeCompare(b.dueDate);
    }

    if (state.sortBy === 'newest') {
      return (b.createdAt || 0) - (a.createdAt || 0);
    }

    // Default: Due Date ascending, then higher priority
    const dateDiff = a.dueDate.localeCompare(b.dueDate);
    if (dateDiff !== 0) return dateDiff;
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });

  return filtered;
}

// ============================================================================
// DOM References
// ============================================================================

const els = {
  currentDate: document.getElementById('current-date'),
  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  openSidebarBtn: document.getElementById('open-sidebar-btn'),
  closeSidebarBtn: document.getElementById('close-sidebar-btn'),

  navFilterButtons: document.querySelectorAll('[data-nav-filter]'),
  navCountAll: document.getElementById('nav-count-all'),
  navCountPending: document.getElementById('nav-count-pending'),
  navCountCompleted: document.getElementById('nav-count-completed'),
  subjectNavList: document.getElementById('subject-nav-list'),
  clearSubjectBtn: document.getElementById('clear-subject-btn'),

  progressPercent: document.getElementById('progress-percent'),
  progressBarTrack: document.getElementById('progress-bar-track'),
  progressBarFill: document.getElementById('progress-bar-fill'),
  progressCaption: document.getElementById('progress-caption'),

  statTotal: document.getElementById('stat-total'),
  statTotalMeta: document.getElementById('stat-total-meta'),
  statCompleted: document.getElementById('stat-completed'),
  statCompletedMeta: document.getElementById('stat-completed-meta'),
  statPending: document.getElementById('stat-pending'),
  statPendingMeta: document.getElementById('stat-pending-meta'),

  headerAddBtn: document.getElementById('header-add-btn'),
  desktopComposerCard: document.getElementById('desktop-composer-card'),

  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  statusTabs: document.querySelectorAll('[data-status-filter]'),
  sortSelect: document.getElementById('sort-select'),

  activeFilterBar: document.getElementById('active-filter-bar'),
  activeFilterText: document.getElementById('active-filter-text'),
  resetAllFiltersBtn: document.getElementById('reset-all-filters-btn'),

  taskList: document.getElementById('task-list'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDescription: document.getElementById('empty-description'),
  emptyActionBtn: document.getElementById('empty-action-btn'),

  addForm: document.getElementById('add-task-form'),
  addTitle: document.getElementById('add-title'),
  addSubject: document.getElementById('add-subject'),
  addDueDate: document.getElementById('add-due-date'),
  addTitleError: document.getElementById('add-title-error'),
  addSubjectError: document.getElementById('add-subject-error'),
  addDueDateError: document.getElementById('add-due-date-error'),

  taskModal: document.getElementById('task-modal'),
  taskModalTitle: document.getElementById('task-modal-title'),
  closeTaskModalBtn: document.getElementById('close-task-modal-btn'),
  cancelTaskModalBtn: document.getElementById('cancel-task-modal-btn'),
  saveTaskModalBtn: document.getElementById('save-task-modal-btn'),
  modalForm: document.getElementById('modal-task-form'),
  modalTaskId: document.getElementById('modal-task-id'),
  modalTitle: document.getElementById('modal-title'),
  modalSubject: document.getElementById('modal-subject'),
  modalDueDate: document.getElementById('modal-due-date'),
  modalStatusField: document.getElementById('modal-status-field'),
  modalStatus: document.getElementById('modal-status'),
  modalTitleError: document.getElementById('modal-title-error'),
  modalSubjectError: document.getElementById('modal-subject-error'),
  modalDueDateError: document.getElementById('modal-due-date-error'),

  deleteModal: document.getElementById('delete-modal'),
  deleteTaskName: document.getElementById('delete-task-name'),
  closeDeleteModalBtn: document.getElementById('close-delete-modal-btn'),
  cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
  confirmDeleteBtn: document.getElementById('confirm-delete-btn'),

  subjectSuggestions: document.getElementById('subject-suggestions'),
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message'),
};

// ============================================================================
// Rendering
// ============================================================================

function renderStats() {
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const highPending = state.tasks.filter((t) => !t.completed && t.priority === 'High').length;
  const subjectsCount = getUniqueSubjects().length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  els.statTotal.textContent = String(total);
  els.statTotalMeta.textContent = `${subjectsCount} ${subjectsCount === 1 ? 'subject' : 'subjects'}`;

  els.statCompleted.textContent = String(completed);
  els.statCompletedMeta.textContent = `${percent}% complete`;

  els.statPending.textContent = String(pending);
  els.statPendingMeta.textContent =
    pending === 0
      ? 'All caught up'
      : `${highPending} high priority`;

  els.navCountAll.textContent = String(total);
  els.navCountPending.textContent = String(pending);
  els.navCountCompleted.textContent = String(completed);

  els.progressPercent.textContent = `${percent}%`;
  els.progressBarFill.style.width = `${percent}%`;
  els.progressBarTrack.setAttribute('aria-valuenow', String(percent));
  els.progressCaption.textContent = `${completed} of ${total} ${total === 1 ? 'task' : 'tasks'} completed`;
}

function renderSidebarSubjects() {
  const subjects = getUniqueSubjects();
  els.subjectNavList.innerHTML = '';

  if (state.subjectFilter !== 'all' && !subjects.some(([name]) => name === state.subjectFilter)) {
    state.subjectFilter = 'all';
  }

  els.clearSubjectBtn.hidden = state.subjectFilter === 'all';

  if (subjects.length === 0) {
    const emptyLi = document.createElement('li');
    const note = document.createElement('p');
    note.className = 'nav-empty-note';
    note.textContent = 'No subjects added yet';
    emptyLi.appendChild(note);
    els.subjectNavList.appendChild(emptyLi);
    return;
  }

  for (const [subjectName, count] of subjects) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `nav-item${state.subjectFilter === subjectName ? ' is-active' : ''}`;
    btn.dataset.subjectFilter = subjectName;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'nav-item-label';
    labelSpan.textContent = subjectName;

    const countSpan = document.createElement('span');
    countSpan.className = 'nav-count';
    countSpan.textContent = String(count);

    btn.append(labelSpan, countSpan);
    li.appendChild(btn);
    els.subjectNavList.appendChild(li);
  }

  // Keep datalist updated with user's custom subjects + defaults
  const defaultSubjects = [
    'Computer Science',
    'Calculus II',
    'Organic Chemistry',
    'Linear Algebra',
    'Macroeconomics',
    'World History',
    'Physics',
    'Academic Writing',
  ];
  const mergedSubjects = Array.from(new Set([...subjects.map(([s]) => s), ...defaultSubjects]));
  els.subjectSuggestions.innerHTML = '';
  for (const subject of mergedSubjects) {
    const opt = document.createElement('option');
    opt.value = subject;
    els.subjectSuggestions.appendChild(opt);
  }
}

function syncFilterControls() {
  els.navFilterButtons.forEach((btn) => {
    const isActive = btn.dataset.navFilter === state.statusFilter && state.subjectFilter === 'all';
    btn.classList.toggle('is-active', isActive);
  });

  els.statusTabs.forEach((tab) => {
    const isActive = tab.dataset.statusFilter === state.statusFilter;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  els.clearSearchBtn.hidden = state.searchQuery.trim().length === 0;

  const activeFilters = [];
  if (state.subjectFilter !== 'all') {
    activeFilters.push(`Subject: ${state.subjectFilter}`);
  }
  if (state.searchQuery.trim()) {
    activeFilters.push(`Search: "${state.searchQuery.trim()}"`);
  }

  if (activeFilters.length > 0) {
    els.activeFilterText.textContent = `Showing tasks filtered by ${activeFilters.join(' · ')}`;
    els.activeFilterBar.hidden = false;
  } else {
    els.activeFilterBar.hidden = true;
  }
}

function createTaskCard(task) {
  const card = document.createElement('article');
  card.className = `task-card${task.completed ? ' is-completed' : ''}`;
  card.setAttribute('role', 'listitem');
  card.dataset.taskId = task.id;

  const main = document.createElement('div');
  main.className = 'task-card-main';

  // Completion Toggle Button
  const checkBtn = document.createElement('button');
  checkBtn.type = 'button';
  checkBtn.className = `task-check-btn${task.completed ? ' is-checked' : ''}`;
  checkBtn.setAttribute(
    'aria-label',
    task.completed ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`
  );
  checkBtn.setAttribute('aria-pressed', String(task.completed));
  checkBtn.dataset.action = 'toggle';
  checkBtn.innerHTML = task.completed
    ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
    : '';

  const content = document.createElement('div');
  content.className = 'task-content';

  const titleEl = document.createElement('h3');
  titleEl.className = 'task-title';
  titleEl.textContent = task.title;

  // Unboxed Metadata Row with Typographic Separators
  const meta = document.createElement('div');
  meta.className = 'task-meta';

  const subjectSpan = document.createElement('span');
  subjectSpan.className = 'meta-subject';
  subjectSpan.textContent = task.subject;

  const dueInfo = formatDueDateInfo(task.dueDate, task.completed);
  const dateSpan = document.createElement('span');
  dateSpan.className = `meta-date${dueInfo.tone === 'overdue' ? ' is-overdue' : dueInfo.tone === 'today' ? ' is-today' : ''}`;
  dateSpan.textContent = dueInfo.label;

  const prioritySpan = document.createElement('span');
  prioritySpan.className = `meta-priority priority-${task.priority.toLowerCase()}`;
  prioritySpan.textContent = `${task.priority} priority`;

  const statusSpan = document.createElement('span');
  statusSpan.className = `meta-status${task.completed ? ' status-completed' : ''}`;
  statusSpan.textContent = task.completed ? 'Completed' : 'Pending';

  const createSep = () => {
    const sep = document.createElement('span');
    sep.className = 'meta-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';
    return sep;
  };

  meta.append(
    subjectSpan,
    createSep(),
    dateSpan,
    createSep(),
    prioritySpan,
    createSep(),
    statusSpan
  );

  content.append(titleEl, meta);
  main.append(checkBtn, content);

  // Actions
  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'task-action-btn';
  editBtn.dataset.action = 'edit';
  editBtn.setAttribute('aria-label', `Edit "${task.title}"`);
  editBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></svg><span>Edit</span>`;

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'task-action-btn is-delete';
  deleteBtn.dataset.action = 'delete';
  deleteBtn.setAttribute('aria-label', `Delete "${task.title}"`);
  deleteBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg><span>Delete</span>`;

  actions.append(editBtn, deleteBtn);
  card.append(main, actions);

  return card;
}

function renderTaskList() {
  const filteredTasks = getFilteredTasks();
  els.taskList.innerHTML = '';

  if (filteredTasks.length === 0) {
    els.taskList.hidden = true;
    els.emptyState.hidden = false;

    const hasTasksInStore = state.tasks.length > 0;
    const isFiltered =
      state.statusFilter !== 'all' ||
      state.subjectFilter !== 'all' ||
      state.searchQuery.trim().length > 0;

    if (hasTasksInStore && isFiltered) {
      els.emptyTitle.textContent = 'No matching tasks found';
      els.emptyDescription.textContent =
        'Try adjusting your search query, status tab, or subject filter.';
      els.emptyActionBtn.textContent = 'Reset Filters';
      els.emptyActionBtn.dataset.emptyAction = 'reset';
    } else {
      els.emptyTitle.textContent = 'No study tasks yet';
      els.emptyDescription.textContent =
        'Add your assignments, readings, or exam prep to keep your semester organized.';
      els.emptyActionBtn.textContent = 'Add First Task';
      els.emptyActionBtn.dataset.emptyAction = 'add';
    }
    return;
  }

  els.emptyState.hidden = true;
  els.taskList.hidden = false;

  const fragment = document.createDocumentFragment();
  for (const task of filteredTasks) {
    fragment.appendChild(createTaskCard(task));
  }
  els.taskList.appendChild(fragment);
}

function renderAll() {
  renderStats();
  renderSidebarSubjects();
  syncFilterControls();
  renderTaskList();
}

// ============================================================================
// Form Validation & CRUD Operations
// ============================================================================

function clearFieldError(inputEl, errorEl) {
  inputEl.classList.remove('is-invalid');
  inputEl.removeAttribute('aria-invalid');
  errorEl.textContent = '';
  errorEl.hidden = true;
}

function setFieldError(inputEl, errorEl, message) {
  inputEl.classList.add('is-invalid');
  inputEl.setAttribute('aria-invalid', 'true');
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function validateTaskFields({ titleEl, subjectEl, dueDateEl, titleErrorEl, subjectErrorEl, dueDateErrorEl }) {
  let isValid = true;
  const title = titleEl.value.trim();
  const subject = subjectEl.value.trim();
  const dueDate = dueDateEl.value.trim();

  clearFieldError(titleEl, titleErrorEl);
  clearFieldError(subjectEl, subjectErrorEl);
  clearFieldError(dueDateEl, dueDateErrorEl);

  if (!title) {
    setFieldError(titleEl, titleErrorEl, 'Please enter a task title.');
    isValid = false;
  } else if (title.length < 2) {
    setFieldError(titleEl, titleErrorEl, 'Task title must be at least 2 characters.');
    isValid = false;
  }

  if (!subject) {
    setFieldError(subjectEl, subjectErrorEl, 'Please enter a subject name.');
    isValid = false;
  }

  if (!dueDate) {
    setFieldError(dueDateEl, dueDateErrorEl, 'Please select a due date.');
    isValid = false;
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    setFieldError(dueDateEl, dueDateErrorEl, 'Please enter a valid date.');
    isValid = false;
  }

  if (!isValid) {
    const firstInvalid = [titleEl, subjectEl, dueDateEl].find((el) =>
      el.classList.contains('is-invalid')
    );
    if (firstInvalid) firstInvalid.focus();
  }

  return { isValid, title, subject, dueDate };
}

function createTask({ title, subject, dueDate, priority }) {
  const newTask = {
    id: generateId(),
    title,
    subject,
    dueDate,
    priority,
    completed: false,
    createdAt: Date.now(),
  };

  state.tasks.unshift(newTask);
  saveTasks();
  renderAll();
  showToast('Task added to your study planner.');
}

function updateTask(id, updates) {
  const index = state.tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  state.tasks[index] = {
    ...state.tasks[index],
    ...updates,
  };
  saveTasks();
  renderAll();
  showToast('Task updated.');
}

function toggleTaskStatus(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;

  task.completed = !task.completed;
  saveTasks();
  renderAll();
  showToast(task.completed ? 'Task marked as completed.' : 'Task marked as pending.');
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);
  saveTasks();
  renderAll();
  showToast('Task deleted.');
}

// ============================================================================
// Modals, Sidebar & Toast Feedback
// ============================================================================

function openSidebar() {
  els.sidebar.classList.add('is-open');
  els.sidebarBackdrop.hidden = false;
  els.openSidebarBtn.setAttribute('aria-expanded', 'true');
}

function closeSidebar() {
  els.sidebar.classList.remove('is-open');
  els.sidebarBackdrop.hidden = true;
  els.openSidebarBtn.setAttribute('aria-expanded', 'false');
}

function openTaskModal(mode, task = null) {
  state.modalMode = mode;

  clearFieldError(els.modalTitle, els.modalTitleError);
  clearFieldError(els.modalSubject, els.modalSubjectError);
  clearFieldError(els.modalDueDate, els.modalDueDateError);

  if (mode === 'edit' && task) {
    els.taskModalTitle.textContent = 'Edit Task';
    els.saveTaskModalBtn.textContent = 'Save Changes';
    els.modalTaskId.value = task.id;
    els.modalTitle.value = task.title;
    els.modalSubject.value = task.subject;
    els.modalDueDate.value = task.dueDate;
    els.modalStatus.value = task.completed ? 'completed' : 'pending';
    els.modalStatusField.hidden = false;

    const radio = els.modalForm.querySelector(
      `input[name="modalPriority"][value="${task.priority}"]`
    );
    if (radio) radio.checked = true;
  } else {
    els.taskModalTitle.textContent = 'Add New Task';
    els.saveTaskModalBtn.textContent = 'Add Task';
    els.modalTaskId.value = '';
    els.modalForm.reset();
    els.modalDueDate.value = getLocalISODate(0);
    els.modalStatus.value = 'pending';
    els.modalStatusField.hidden = true;
    const defaultRadio = els.modalForm.querySelector('input[name="modalPriority"][value="Medium"]');
    if (defaultRadio) defaultRadio.checked = true;
  }

  els.taskModal.hidden = false;
  els.modalTitle.focus();
}

function closeTaskModal() {
  els.taskModal.hidden = true;
}

function openDeleteModal(task) {
  state.pendingDeleteId = task.id;
  els.deleteTaskName.textContent = `"${task.title}"`;
  els.deleteModal.hidden = false;
  els.cancelDeleteBtn.focus();
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  els.deleteModal.hidden = true;
}

function showToast(message) {
  els.toastMessage.textContent = message;
  els.toast.hidden = false;
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2600);
}

function focusAddTask() {
  const isCompactViewport = window.matchMedia('(max-width: 1100px)').matches;
  if (isCompactViewport) {
    openTaskModal('add');
    return;
  }

  els.desktopComposerCard.classList.add('is-highlighted');
  els.addTitle.focus();
  setTimeout(() => {
    els.desktopComposerCard.classList.remove('is-highlighted');
  }, 900);
}

// ============================================================================
// Event Listeners
// ============================================================================

function bindEvents() {
  // Mobile Sidebar Controls
  els.openSidebarBtn.addEventListener('click', openSidebar);
  els.closeSidebarBtn.addEventListener('click', closeSidebar);
  els.sidebarBackdrop.addEventListener('click', closeSidebar);

  // Header Add Task CTA
  els.headerAddBtn.addEventListener('click', focusAddTask);

  // Sidebar Status Filter Navigation
  els.navFilterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.statusFilter = btn.dataset.navFilter || 'all';
      state.subjectFilter = 'all';
      renderAll();
      closeSidebar();
    });
  });

  // Sidebar Subject Filter Navigation
  els.subjectNavList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-subject-filter]');
    if (!target) return;
    const chosen = target.dataset.subjectFilter;
    state.subjectFilter = state.subjectFilter === chosen ? 'all' : chosen;
    renderAll();
    closeSidebar();
  });

  els.clearSubjectBtn.addEventListener('click', () => {
    state.subjectFilter = 'all';
    renderAll();
  });

  // Toolbar Search, Status Tabs & Sort
  els.searchInput.addEventListener('input', (event) => {
    state.searchQuery = event.target.value;
    syncFilterControls();
    renderTaskList();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    syncFilterControls();
    renderTaskList();
  });

  els.statusTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.statusFilter = tab.dataset.statusFilter || 'all';
      renderAll();
    });
  });

  els.sortSelect.addEventListener('change', (event) => {
    state.sortBy = event.target.value;
    renderTaskList();
  });

  els.resetAllFiltersBtn.addEventListener('click', () => {
    state.statusFilter = 'all';
    state.subjectFilter = 'all';
    state.searchQuery = '';
    els.searchInput.value = '';
    renderAll();
  });

  // Empty State CTA
  els.emptyActionBtn.addEventListener('click', () => {
    if (els.emptyActionBtn.dataset.emptyAction === 'reset') {
      state.statusFilter = 'all';
      state.subjectFilter = 'all';
      state.searchQuery = '';
      els.searchInput.value = '';
      renderAll();
    } else {
      focusAddTask();
    }
  });

  // Task Card Actions (Toggle Complete, Edit, Delete) via Event Delegation
  els.taskList.addEventListener('click', (event) => {
    const actionBtn = event.target.closest('[data-action]');
    if (!actionBtn) return;

    const card = actionBtn.closest('[data-task-id]');
    if (!card) return;

    const taskId = card.dataset.taskId;
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const action = actionBtn.dataset.action;
    if (action === 'toggle') {
      toggleTaskStatus(taskId);
    } else if (action === 'edit') {
      openTaskModal('edit', task);
    } else if (action === 'delete') {
      openDeleteModal(task);
    }
  });

  // Desktop Add Task Form Submission & Live Error Clearing
  els.addTitle.addEventListener('input', () => clearFieldError(els.addTitle, els.addTitleError));
  els.addSubject.addEventListener('input', () =>
    clearFieldError(els.addSubject, els.addSubjectError)
  );
  els.addDueDate.addEventListener('input', () =>
    clearFieldError(els.addDueDate, els.addDueDateError)
  );

  els.addForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const validation = validateTaskFields({
      titleEl: els.addTitle,
      subjectEl: els.addSubject,
      dueDateEl: els.addDueDate,
      titleErrorEl: els.addTitleError,
      subjectErrorEl: els.addSubjectError,
      dueDateErrorEl: els.addDueDateError,
    });

    if (!validation.isValid) return;

    const selectedPriority =
      els.addForm.querySelector('input[name="priority"]:checked')?.value || 'Medium';

    createTask({
      title: validation.title,
      subject: validation.subject,
      dueDate: validation.dueDate,
      priority: selectedPriority,
    });

    els.addForm.reset();
    els.addDueDate.value = getLocalISODate(0);
    const mediumRadio = els.addForm.querySelector('input[name="priority"][value="Medium"]');
    if (mediumRadio) mediumRadio.checked = true;
  });

  // Modal Task Form (Edit on all screens / Add on mobile)
  els.modalTitle.addEventListener('input', () =>
    clearFieldError(els.modalTitle, els.modalTitleError)
  );
  els.modalSubject.addEventListener('input', () =>
    clearFieldError(els.modalSubject, els.modalSubjectError)
  );
  els.modalDueDate.addEventListener('input', () =>
    clearFieldError(els.modalDueDate, els.modalDueDateError)
  );

  els.modalForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const validation = validateTaskFields({
      titleEl: els.modalTitle,
      subjectEl: els.modalSubject,
      dueDateEl: els.modalDueDate,
      titleErrorEl: els.modalTitleError,
      subjectErrorEl: els.modalSubjectError,
      dueDateErrorEl: els.modalDueDateError,
    });

    if (!validation.isValid) return;

    const selectedPriority =
      els.modalForm.querySelector('input[name="modalPriority"]:checked')?.value || 'Medium';

    if (state.modalMode === 'edit') {
      const taskId = els.modalTaskId.value;
      updateTask(taskId, {
        title: validation.title,
        subject: validation.subject,
        dueDate: validation.dueDate,
        priority: selectedPriority,
        completed: els.modalStatus.value === 'completed',
      });
    } else {
      createTask({
        title: validation.title,
        subject: validation.subject,
        dueDate: validation.dueDate,
        priority: selectedPriority,
      });
    }

    closeTaskModal();
  });

  els.closeTaskModalBtn.addEventListener('click', closeTaskModal);
  els.cancelTaskModalBtn.addEventListener('click', closeTaskModal);
  els.taskModal.addEventListener('click', (event) => {
    if (event.target === els.taskModal) closeTaskModal();
  });

  // Delete Confirmation Modal
  els.closeDeleteModalBtn.addEventListener('click', closeDeleteModal);
  els.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
  els.deleteModal.addEventListener('click', (event) => {
    if (event.target === els.deleteModal) closeDeleteModal();
  });

  els.confirmDeleteBtn.addEventListener('click', () => {
    if (state.pendingDeleteId) {
      deleteTask(state.pendingDeleteId);
    }
    closeDeleteModal();
  });

  // Global Escape Key Handler for Modals & Mobile Sidebar
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!els.deleteModal.hidden) {
      closeDeleteModal();
    } else if (!els.taskModal.hidden) {
      closeTaskModal();
    } else if (els.sidebar.classList.contains('is-open')) {
      closeSidebar();
    }
  });
}

// ============================================================================
// Initialization
// ============================================================================

function init() {
  els.currentDate.textContent = formatHeaderDate();
  els.currentDate.setAttribute('datetime', getLocalISODate(0));
  els.addDueDate.value = getLocalISODate(0);

  state.tasks = loadTasks();
  bindEvents();
  renderAll();
}

init();
