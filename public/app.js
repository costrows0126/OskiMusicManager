// ── State ─────────────────────────────────────────────────────────────────────
let allAlbums = [];
let filteredAlbums = [];
let currentPage = 1;
let sortColumn = '';
let sortDir = 'asc';
const PAGE_SIZE = 10;

// ── Tab switching ─────────────────────────────────────────────────────────────
function switchTab(tab) {
  document.getElementById('panel-input').classList.toggle('hidden', tab !== 'input');
  document.getElementById('panel-query').classList.toggle('hidden', tab !== 'query');
  document.getElementById('tab-input').className = tabClass(tab === 'input');
  document.getElementById('tab-query').className = tabClass(tab === 'query');
  if (tab === 'query') loadAlbums();
}

function tabClass(active) {
  return active
    ? 'px-6 py-2 text-sm font-medium border-b-2 border-indigo-600 text-indigo-600'
    : 'px-6 py-2 text-sm font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700';
}

// ── Dynamic track list ────────────────────────────────────────────────────────
function addTrack(value = '') {
  const list = document.getElementById('tracks-list');
  const row = document.createElement('div');
  row.className = 'flex items-center gap-2';
  row.innerHTML = `
    <input type="text" value="${escHtml(value)}" placeholder="Track name"
      class="flex-1 border border-gray-300 rounded px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
    <button type="button" onclick="this.parentElement.remove()"
      class="text-red-400 hover:text-red-600 text-lg leading-none">&times;</button>
  `;
  list.appendChild(row);
}

function getTracks() {
  return [...document.querySelectorAll('#tracks-list input')]
    .map(i => i.value.trim())
    .filter(Boolean);
}

function clearForm() {
  document.getElementById('f-artist').value = '';
  document.getElementById('f-album').value = '';
  document.getElementById('f-year').value = '';
  document.getElementById('f-rating').value = '';
  document.getElementById('tracks-list').innerHTML = '';
  setMsg('form-msg', '', '');
}

// ── Save album ────────────────────────────────────────────────────────────────
document.getElementById('album-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  setMsg('form-msg', 'Saving...', 'text-gray-500');

  const body = {
    Artist: document.getElementById('f-artist').value.trim(),
    Album_Title: document.getElementById('f-album').value.trim(),
    Year: parseInt(document.getElementById('f-year').value, 10),
    Rating: parseInt(document.getElementById('f-rating').value, 10),
    Tracks: getTracks()
  };

  try {
    const res = await fetch('/api/albums', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (res.ok) {
      setMsg('form-msg', `Saved! ID: ${data.Album_ID}`, 'text-green-600');
      clearForm();
    } else {
      setMsg('form-msg', data.error || 'Error saving album', 'text-red-600');
    }
  } catch {
    setMsg('form-msg', 'Network error', 'text-red-600');
  }
});

// ── CSV Import ────────────────────────────────────────────────────────────────
async function importCSV() {
  const fileInput = document.getElementById('import-file');
  if (!fileInput.files.length) {
    setMsg('import-msg', 'Select a CSV file first', 'text-red-600');
    return;
  }
  setMsg('import-msg', 'Importing...', 'text-gray-500');
  const formData = new FormData();
  formData.append('file', fileInput.files[0]);
  try {
    const res = await fetch('/api/import', { method: 'POST', body: formData });
    const data = await res.json();
    if (res.ok) {
      setMsg('import-msg', `Imported ${data.inserted} album(s), skipped ${data.skipped}`, 'text-green-600');
      fileInput.value = '';
    } else {
      setMsg('import-msg', data.error || 'Import failed', 'text-red-600');
    }
  } catch {
    setMsg('import-msg', 'Network error', 'text-red-600');
  }
}

// ── Utilities ─────────────────────────────────────────────────────────────────
function setMsg(id, text, colorClass) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.className = `text-sm ${colorClass}`;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Query Collection: load & render ──────────────────────────────────────────
async function loadAlbums() {
  try {
    const res = await fetch('/api/albums');
    allAlbums = await res.json();
    applyFilterAndRender();
  } catch {
    document.getElementById('album-tbody').innerHTML =
      '<tr><td colspan="6" class="text-center text-red-500 py-4">Failed to load albums</td></tr>';
  }
}

function applyFilterAndRender() {
  const q = document.getElementById('search').value.toLowerCase();
  filteredAlbums = allAlbums.filter(a => {
    const tracks = (a.Tracks || []).join(' ').toLowerCase();
    return (
      (a.Artist || '').toLowerCase().includes(q) ||
      (a.Album_Title || '').toLowerCase().includes(q) ||
      String(a.Year).includes(q) ||
      String(a.Rating).includes(q) ||
      tracks.includes(q)
    );
  });

  if (sortColumn) {
    filteredAlbums.sort((a, b) => {
      const av = a[sortColumn] ?? '';
      const bv = b[sortColumn] ?? '';
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }

  currentPage = 1;
  renderPage();
}

function renderPage() {
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filteredAlbums.slice(start, start + PAGE_SIZE);
  const tbody = document.getElementById('album-tbody');

  if (pageItems.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-gray-400 py-6">No albums found</td></tr>';
  } else {
    tbody.innerHTML = pageItems.map(a => `
      <tr class="border-t border-gray-100 hover:bg-gray-50">
        <td class="px-3 py-2">
          <input type="checkbox" data-id="${escHtml(a.Album_ID)}" class="album-check" />
        </td>
        <td class="px-3 py-2">${escHtml(a.Artist)}</td>
        <td class="px-3 py-2">${escHtml(a.Album_Title)}</td>
        <td class="px-3 py-2">${escHtml(String(a.Year))}</td>
        <td class="px-3 py-2">${escHtml(String(a.Rating))}</td>
        <td class="px-3 py-2 text-xs text-gray-500">${escHtml((a.Tracks || []).join(' | '))}</td>
      </tr>
    `).join('');
  }

  renderPagination();
}

function renderPagination() {
  const total = filteredAlbums.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  document.getElementById('pagination').innerHTML = `
    <span>${total} album(s) — Page ${currentPage} of ${totalPages}</span>
    <div class="flex gap-2">
      <button onclick="changePage(-1)" ${currentPage <= 1 ? 'disabled' : ''}
        class="px-3 py-1 rounded border border-gray-300 disabled:opacity-40 hover:bg-gray-100">Prev</button>
      <button onclick="changePage(1)" ${currentPage >= totalPages ? 'disabled' : ''}
        class="px-3 py-1 rounded border border-gray-300 disabled:opacity-40 hover:bg-gray-100">Next</button>
    </div>
  `;
}

function changePage(delta) {
  const totalPages = Math.ceil(filteredAlbums.length / PAGE_SIZE);
  currentPage = Math.min(Math.max(1, currentPage + delta), totalPages);
  renderPage();
}

// ── Sort ──────────────────────────────────────────────────────────────────────
function sortBy(col) {
  if (sortColumn === col) {
    sortDir = sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    sortColumn = col;
    sortDir = 'asc';
  }
  updateSortIndicators();
  applyFilterAndRender();
}

function updateSortIndicators() {
  ['Artist', 'Album_Title', 'Year', 'Rating'].forEach(col => {
    const el = document.getElementById(`sort-${col}`);
    if (el) el.textContent = sortColumn === col ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';
  });
}

function onSearch() {
  applyFilterAndRender();
}

function toggleCheckAll(checkbox) {
  document.querySelectorAll('.album-check').forEach(cb => { cb.checked = checkbox.checked; });
}

// ── Export ────────────────────────────────────────────────────────────────────
function getCheckedAlbums() {
  const checkedIds = new Set(
    [...document.querySelectorAll('.album-check:checked')].map(cb => cb.dataset.id)
  );
  return filteredAlbums.filter(a => checkedIds.has(String(a.Album_ID)));
}

function exportSelection() {
  const selected = getCheckedAlbums();
  if (!selected.length) { alert('No albums selected'); return; }
  downloadAlbums(selected);
}

function exportAll() {
  if (!filteredAlbums.length) { alert('No albums to export'); return; }
  downloadAlbums(filteredAlbums);
}

function downloadAlbums(albums) {
  const format = document.getElementById('export-format').value;
  let content, type, ext;

  if (format === 'json') {
    content = JSON.stringify(albums, null, 2);
    type = 'application/json';
    ext = 'json';
  } else {
    const header = 'Artist,Album_Title,Year,Rating,Tracks';
    const rows = albums.map(a => [
      csvCell(a.Artist),
      csvCell(a.Album_Title),
      csvCell(String(a.Year)),
      csvCell(String(a.Rating)),
      csvCell((a.Tracks || []).join('|'))
    ].join(','));
    content = [header, ...rows].join('\n');
    type = 'text/csv';
    ext = 'csv';
  }

  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `oski-music-export.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
