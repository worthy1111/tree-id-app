// Tree & Plant ID — Pl@ntNet-backed identifier
// API key is stored only in this browser's localStorage, never hardcoded here.

const KEY_STORAGE = 'plantid_api_key';
const HISTORY_STORAGE = 'plantid_history';
const MAX_HISTORY = 30;

const setupCard = document.getElementById('setup-card');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');
const changeKeyLink = document.getElementById('change-key-link');

const photoSlot = document.getElementById('photo-slot');
const photoInput = document.getElementById('photo-input');
const photoPreview = document.getElementById('photo-preview');
const photoPlaceholder = document.getElementById('photo-placeholder');
const organRow = document.getElementById('organ-row');
const identifyBtn = document.getElementById('identify-btn');

const resultsCard = document.getElementById('results-card');
const resultsInner = document.getElementById('results-inner');
const profileCard = document.getElementById('profile-card');
const profileInner = document.getElementById('profile-inner');
const historyCard = document.getElementById('history-card');
const historyInner = document.getElementById('history-inner');
const clearHistoryLink = document.getElementById('clear-history-link');

let selectedFile = null;
let selectedOrgan = 'auto';
let speciesData = [];

fetch('species-data.json')
  .then(r => r.ok ? r.json() : [])
  .then(data => { speciesData = data; })
  .catch(() => { speciesData = []; });

// Find a reference profile for a Pl@ntNet scientific name, e.g. "Thuja occidentalis".
// Tries an exact match first, then falls back to matching just the genus (first word),
// so "Thuja plicata" still finds the "Thuja occidentalis" arborvitae profile.
function findProfile(scientificName) {
  if (!scientificName || !speciesData.length) return null;
  const name = scientificName.trim().toLowerCase();
  const genus = name.split(' ')[0];

  const exact = speciesData.find(sp =>
    sp.matchNames.some(m => m.toLowerCase() === name)
  );
  if (exact) return exact;

  return speciesData.find(sp =>
    sp.matchNames.some(m => m.toLowerCase().split(' ')[0] === genus)
  ) || null;
}

function renderProfile(scientificName) {
  const profile = findProfile(scientificName);
  if (!profile) {
    profileCard.style.display = 'block';
    profileInner.innerHTML = `
      <div class="profile-missing">
        No reference profile yet for <em>${scientificName}</em>.
        Add one to species-data.json in the same format as the others to have it show up here next time.
      </div>
    `;
    return;
  }

  const sections = [
    ['Propagation', profile.propagation],
    ['Planting', profile.planting],
    ['Harvesting', profile.harvesting],
    ['Other uses', profile.otherUses],
    ['Wood', profile.wood ? `${profile.wood.density} ${profile.wood.woodworking}` : null],
    ['Spiritual & cultural symbolism', profile.symbolism],
  ];

  profileCard.style.display = 'block';
  profileInner.innerHTML = `
    <div class="profile-header">
      <h3>${profile.scientificName}</h3>
    </div>
    <div class="profile-common">${profile.commonNames.join(', ')}</div>
    ${sections.map(([label, text]) => text ? `
      <div class="profile-section">
        <h4>${label}</h4>
        <p>${text}</p>
      </div>
    ` : '').join('')}
    ${profile.confidenceNote ? `<div class="profile-confidence">⚠ ${profile.confidenceNote}</div>` : ''}
  `;
}

function getKey() {
  try { return localStorage.getItem(KEY_STORAGE) || ''; } catch (e) { return ''; }
}
function setKey(k) {
  try { localStorage.setItem(KEY_STORAGE, k); } catch (e) {}
}
function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_STORAGE) || '[]'); } catch (e) { return []; }
}
function saveHistory(list) {
  try { localStorage.setItem(HISTORY_STORAGE, JSON.stringify(list)); } catch (e) {}
}

function refreshSetupVisibility() {
  const key = getKey();
  if (key) {
    setupCard.classList.remove('show');
    changeKeyLink.style.display = 'block';
    identifyBtn.disabled = !selectedFile;
  } else {
    setupCard.classList.add('show');
    changeKeyLink.style.display = 'none';
    identifyBtn.disabled = true;
  }
}

saveKeyBtn.addEventListener('click', () => {
  const val = apiKeyInput.value.trim();
  if (!val) return;
  setKey(val);
  refreshSetupVisibility();
});

changeKeyLink.addEventListener('click', () => {
  apiKeyInput.value = getKey();
  setupCard.classList.add('show');
});

photoSlot.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  if (!file) return;
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    photoPreview.src = e.target.result;
    photoPreview.style.display = 'block';
    photoPlaceholder.style.display = 'none';
  };
  reader.readAsDataURL(file);
  refreshSetupVisibility();
});

organRow.addEventListener('click', (e) => {
  const btn = e.target.closest('.organ-btn');
  if (!btn) return;
  document.querySelectorAll('.organ-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedOrgan = btn.dataset.organ;
});

function renderError(message) {
  resultsCard.style.display = 'block';
  resultsInner.innerHTML = `<div class="error">${message}</div>`;
  profileCard.style.display = 'none';
}

function renderLoading() {
  resultsCard.style.display = 'block';
  resultsInner.innerHTML = `<div class="status">Identifying&hellip;</div>`;
  profileCard.style.display = 'none';
}

function renderResults(results) {
  if (!results || results.length === 0) {
    resultsInner.innerHTML = `<div class="status">No confident matches. Try a clearer photo of a single leaf, flower, fruit or bark close-up.</div>`;
    return;
  }
  const top = results.slice(0, 5);
  resultsInner.innerHTML = top.map(r => {
    const sci = r.species && r.species.scientificNameWithoutAuthor || 'Unknown';
    const common = (r.species && r.species.commonNames && r.species.commonNames.length)
      ? r.species.commonNames.slice(0, 3).join(', ')
      : '';
    const pct = Math.round((r.score || 0) * 100);
    const thumb = (r.images && r.images[0] && r.images[0].url && (r.images[0].url.s || r.images[0].url.m))
      ? (r.images[0].url.s || r.images[0].url.m)
      : '';
    return `
      <div class="result">
        ${thumb ? `<img src="${thumb}" alt="">` : ''}
        <div class="names">
          <div class="sci">${sci}</div>
          ${common ? `<div class="common">${common}</div>` : ''}
        </div>
        <div class="score">${pct}%</div>
      </div>
    `;
  }).join('');

  // Save the top match to history
  const topMatch = top[0];
  if (topMatch) {
    const sci = topMatch.species && topMatch.species.scientificNameWithoutAuthor || 'Unknown';
    const common = (topMatch.species && topMatch.species.commonNames && topMatch.species.commonNames[0]) || '';
    const thumb = (topMatch.images && topMatch.images[0] && topMatch.images[0].url && (topMatch.images[0].url.s || topMatch.images[0].url.m)) || '';
    const list = getHistory();
    list.unshift({ sci, common, thumb, score: Math.round((topMatch.score || 0) * 100), date: new Date().toISOString() });
    saveHistory(list.slice(0, MAX_HISTORY));
    renderHistory();
    renderProfile(sci);
  }
}

function renderHistory() {
  const list = getHistory();
  if (!list.length) {
    historyCard.style.display = 'none';
    return;
  }
  historyCard.style.display = 'block';
  historyInner.innerHTML = list.map(item => {
    const d = new Date(item.date);
    const dateStr = isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `
      <div class="history-item">
        ${item.thumb ? `<img src="${item.thumb}" alt="">` : '<div style="width:44px;height:44px;border-radius:6px;background:#eee;"></div>'}
        <div>
          <div class="sci">${item.sci}</div>
          <div class="date">${item.common ? item.common + ' · ' : ''}${item.score}% · ${dateStr}</div>
        </div>
      </div>
    `;
  }).join('');
}

clearHistoryLink.addEventListener('click', () => {
  saveHistory([]);
  renderHistory();
});

identifyBtn.addEventListener('click', async () => {
  const key = getKey();
  if (!key || !selectedFile) return;

  identifyBtn.disabled = true;
  renderLoading();

  try {
    const formData = new FormData();
    formData.append('images', selectedFile);
    formData.append('organs', selectedOrgan);

    const url = `https://my-api.plantnet.org/v2/identify/all?api-key=${encodeURIComponent(key)}`;
    const resp = await fetch(url, { method: 'POST', body: formData });

    if (!resp.ok) {
      let detail = '';
      try {
        const errJson = await resp.json();
        detail = errJson.message || JSON.stringify(errJson);
      } catch (e) {
        detail = `HTTP ${resp.status}`;
      }
      if (resp.status === 401 || resp.status === 403) {
        renderError('Your API key was rejected. Check it on the Pl&eacute;NetT account page and re-enter it with "Change API key" below.');
      } else if (resp.status === 429) {
        renderError('Pl&#257;ntNet rate limit reached for today. Free keys have a daily request cap — try again tomorrow, or request a higher quota from Pl&#257;ntNet.');
      } else {
        renderError(`Identification failed: ${detail}`);
      }
      return;
    }

    const data = await resp.json();
    renderResults(data.results);
  } catch (err) {
    renderError(`Network error: ${err.message}. Check your internet connection and try again.`);
  } finally {
    identifyBtn.disabled = !selectedFile;
  }
});

// Init
refreshSetupVisibility();
renderHistory();

// Register a minimal service worker for "Add to Home Screen" installability, if supported.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
