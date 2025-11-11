function getCookie(name) {
  return document.cookie
    .split('; ')
    .find(row => row.startsWith(name + '='))
    ?.split('=')[1];
}

async function ensureCsrf() {
  await fetch('/sanctum/csrf-cookie', {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
}

async function requireAuthOrRedirect() {
  const res = await fetch('/api/user', {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
  console.log('GET /api/user status:', res.status);
  if (!res.ok) {
    window.location.href = '/';
    return false;
  }
  return true;
}

(async function init() {
  await fetch('/sanctum/csrf-cookie', { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' }});
  const ok = await requireAuthOrRedirect();
  if (!ok) return;

  loadTasks();
})();

function jsonHeaders(includeCsrf = false) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (includeCsrf) {
    const xsrf = decodeURIComponent(getCookie('XSRF-TOKEN') || '');
    headers['Content-Type'] = 'application/json';
    headers['X-XSRF-TOKEN'] = xsrf;
  }
  return headers;
}

const list = document.getElementById('taskList');
const filter = document.getElementById('statusFilter');

let currentPage = 1;

// load tasks
async function loadTasks(status = '', page = 1) {
  currentPage = page;

  let url = `/api/tasks?page=${page}`;
  if (status) url += `&status=${encodeURIComponent(status)}`;

  const res = await fetch(url, {
    credentials: 'include',
    headers: jsonHeaders(false)
  });

  if (res.status === 401) {
    alert('Session expired. Please log in again.');
    window.location.href = '/';
    return;
  }

  const data = await res.json();
  const tasks = data.data || [];
  list.innerHTML = '';

  if (!Array.isArray(tasks)) {
    list.innerHTML = '<li>Something went wrong loading tasks.</li>';
    return;
  }

  tasks.forEach(t => {
    const li = document.createElement('li');
    const statusColor = {
      'pending': 'gray',
      'in-progress': 'orange',
      'completed': 'green'
    }[t.status] || 'gray';

    li.innerHTML = `
      <div class="task-card">
        <div class="task-title">${t.title}</div>
        <div class="task-desc">${t.description || ''}</div>
        <span style="color:${statusColor};">[${t.status || 'pending'}]</span><br>
        <div class="taskButtons">
          <button onclick="viewTask(${t.id})">View</button>
          <button onclick="openEditModal(${t.id}, '${t.title.replace(/'/g, "\\'")}', \`${t.description || ''}\`)">Edit</button>
          <button onclick="changeStatus(${t.id}, 'pending')">Set Pending</button>
          <button onclick="changeStatus(${t.id}, 'in-progress')">In Progress</button>
          <button onclick="changeStatus(${t.id}, 'completed')">Mark Done</button>
          <button onclick="deleteTask(${t.id})">Delete</button>
        </div>
      </div>
    `;
    list.appendChild(li);
  });

  renderPagination(data);
}

function renderPagination(data) {
  const paginationContainer = document.getElementById('pagination') || document.createElement('div');
  paginationContainer.id = 'pagination';
  paginationContainer.style.marginTop = '15px';
  paginationContainer.innerHTML = '';

  if (data.prev_page_url) {
    const prevBtn = document.createElement('button');
    prevBtn.textContent = 'Previous';
    prevBtn.onclick = () => loadTasks(filter.value, data.current_page - 1);
    paginationContainer.appendChild(prevBtn);
  }

  const pageInfo = document.createElement('span');
  pageInfo.textContent = ` Page ${data.current_page} of ${data.last_page} `;
  paginationContainer.appendChild(pageInfo);

  if (data.next_page_url) {
    const nextBtn = document.createElement('button');
    nextBtn.textContent = 'Next';
    nextBtn.onclick = () => loadTasks(filter.value, data.current_page + 1);
    paginationContainer.appendChild(nextBtn);
  }

  list.parentNode.appendChild(paginationContainer);
}

// create task
document.getElementById('taskForm').addEventListener('submit', async e => {
  e.preventDefault();
  await ensureCsrf();

  const data = {
    title: e.target.title.value,
    description: e.target.description.value
  };

  const res = await fetch('/api/tasks', {
    method: 'POST',
    credentials: 'include',
    headers: jsonHeaders(true),
    body: JSON.stringify(data)
  });

  if (res.ok) {
    e.target.reset();
    loadTasks(filter.value, currentPage);
  } else if (res.status === 422) {
    const err = await res.json();
    alert('Validation error: ' + JSON.stringify(err.errors || err));
  } else if (res.status === 401) {
    alert('Please log in again.');
    window.location.href = '/';
  } else {
    alert('Error creating task');
  }
});

// change status
async function changeStatus(id, newStatus) {
  await ensureCsrf();
  const res = await fetch(`/api/tasks/${id}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: jsonHeaders(true),
    body: JSON.stringify({ status: newStatus })
  });

  if (res.status === 401) {
    alert('Please log in again.');
    window.location.href = '/';
    return;
  }
  loadTasks(filter.value, currentPage);
}

// delete task
async function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  await ensureCsrf();

  const res = await fetch(`/api/tasks/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: jsonHeaders(true)
  });

  if (res.status === 401) {
    alert('Please log in again.');
    window.location.href = '/';
    return;
  }
  loadTasks(filter.value, currentPage);
}

// filter
filter.addEventListener('change', e => loadTasks(e.target.value));

// logout
document.getElementById('logoutBtn').addEventListener('click', async () => {
  await ensureCsrf();
  await fetch('/api/logout', {
    method: 'POST',
    credentials: 'include',
    headers: jsonHeaders(true)
  });

  window.location.href = '/';
});

// view single task
async function viewTask(id) {
  const res = await fetch(`/api/tasks/${id}`, {
    credentials: 'include',
    headers: jsonHeaders(false)
  });

  if (!res.ok) {
    if (res.status === 401) {
      alert('Please log in again.');
      window.location.href = '/';
    } else {
      alert('Error loading task');
    }
    return;
  }

  const task = await res.json();
  document.getElementById('boxTitle').textContent = task.title;
  document.getElementById('boxDescription').textContent = task.description || 'No description';
  document.getElementById('boxStatus').textContent = task.status;

  document.getElementById('taskBox').style.display = 'flex';
}

function closeModal() {
  document.getElementById('taskBox').style.display = 'none';
}

// edit
let editingTaskId = null;

function openEditModal(id, title, description) {
  editingTaskId = id;
  document.getElementById('editTitle').value = title;
  document.getElementById('editDescription').value = description || '';
  document.getElementById('editBox').style.display = 'flex';
}

function closeEditModal() {
  document.getElementById('editBox').style.display = 'none';
  editingTaskId = null;
}

document.getElementById('editForm').addEventListener('submit', async e => {
  e.preventDefault();
  await ensureCsrf();

  const newTitle = document.getElementById('editTitle').value;
  const newDescription = document.getElementById('editDescription').value;

  const res = await fetch(`/api/tasks/${editingTaskId}`, {
    method: 'PUT',
    credentials: 'include',
    headers: jsonHeaders(true),
    body: JSON.stringify({
      title: newTitle,
      description: newDescription
    })
  });

  if (res.ok) {
    closeEditModal();
    loadTasks(filter.value, currentPage);
  } else if (res.status === 401) {
    alert('Please log in again.');
    window.location.href = '/';
  } else {
    const data = await res.json().catch(() => ({}));
    alert(data.message || 'Error updating task');
  }
});

(async function init() {
  await ensureCsrf();
  const ok = await requireAuthOrRedirect();
  if (!ok) return;

  loadTasks();
})();
