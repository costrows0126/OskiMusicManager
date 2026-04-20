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
