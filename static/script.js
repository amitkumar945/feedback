/* =========================================
   EduFeedback – script.js
   API-backed version (Flask backend)
   ========================================= */

// ── Rating Labels ─────────────────────────────
const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

// ── Star Rating Handlers ──────────────────────
const ratingValues = { teaching: 0, lab: 0, campus: 0, support: 0 };

document.querySelectorAll('.stars').forEach(starsEl => {
  const name  = starsEl.dataset.name;
  const icons = starsEl.querySelectorAll('i');
  const textEl = document.getElementById(`${name}-text`);

  icons.forEach((icon, idx) => {
    const val = idx + 1;
    icon.addEventListener('mouseenter', () => highlightStars(icons, val));
    icon.addEventListener('mouseleave', () => highlightStars(icons, ratingValues[name]));
    icon.addEventListener('click', () => {
      ratingValues[name] = val;
      highlightStars(icons, val);
      if (textEl) textEl.textContent = RATING_LABELS[val];
    });
  });
});

function highlightStars(icons, upTo) {
  icons.forEach((icon, idx) => {
    if (idx < upTo) {
      icon.classList.remove('fa-regular');
      icon.classList.add('fa-solid', 'active');
    } else {
      icon.classList.remove('fa-solid', 'active');
      icon.classList.add('fa-regular');
    }
  });
}

// ── Char Counter ──────────────────────────────
const feedbackTA = document.getElementById('feedback');
const charCount  = document.getElementById('charCount');
feedbackTA.addEventListener('input', () => {
  charCount.textContent = feedbackTA.value.length;
});

// ── Validation ────────────────────────────────
function validateForm() {
  let valid = true;
  clearErrors();

  const name     = document.getElementById('name');
  const email    = document.getElementById('email');
  const course   = document.getElementById('course');
  const feedback = document.getElementById('feedback');
  const syllabus = document.querySelector('input[name="syllabus"]:checked');

  if (!name.value.trim()) {
    showError('nameErr', 'Full name is required.', name); valid = false;
  }
  if (!email.value.trim()) {
    showError('emailErr', 'Email address is required.', email); valid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    showError('emailErr', 'Please enter a valid email address.', email); valid = false;
  }
  if (!course.value) {
    showError('courseErr', 'Please select your course.', course); valid = false;
  }
  if (!feedback.value.trim()) {
    showError('feedbackErr', 'Please write your feedback before submitting.', feedback); valid = false;
  } else if (feedback.value.trim().length < 10) {
    showError('feedbackErr', 'Feedback must be at least 10 characters.', feedback); valid = false;
  }
  if (!syllabus) {
    showError('syllabusErr', 'Please answer the syllabus question.'); valid = false;
  }
  return valid;
}

function showError(errId, msg, inputEl) {
  const el = document.getElementById(errId);
  if (el) el.textContent = msg;
  if (inputEl) inputEl.classList.add('error');
}

function clearErrors() {
  document.querySelectorAll('.err-msg').forEach(el => el.textContent = '');
  document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
}

// ── Collect Form Data ─────────────────────────
function collectFormData() {
  const isAnon     = document.getElementById('anonymous').checked;
  const learningVals = [...document.querySelectorAll('input[name="learning"]:checked')]
                        .map(cb => cb.value);
  const syllabusEl = document.querySelector('input[name="syllabus"]:checked');
  const internetEl = document.querySelector('input[name="internet"]:checked');

  return {
    name:        document.getElementById('name').value.trim(),
    email:       document.getElementById('email').value.trim(),
    rollNo:      document.getElementById('rollno').value.trim(),
    course:      document.getElementById('course').value,
    semester:    document.getElementById('semester').value,
    subject:     document.getElementById('subject').value.trim(),
    ratings:     { ...ratingValues },
    syllabus:    syllabusEl ? syllabusEl.value : '',
    internet:    internetEl ? internetEl.value : '',
    learning:    learningVals,
    improve:     document.getElementById('improve').value,
    feedback:    document.getElementById('feedback').value.trim(),
    positive:    document.getElementById('positive').value.trim(),
    isAnonymous: isAnon,
  };
}

// ── Reset Form ────────────────────────────────
function resetForm() {
  document.getElementById('feedbackForm').reset();
  charCount.textContent = '0';
  clearErrors();
  document.querySelectorAll('.stars').forEach(starsEl => {
    const name = starsEl.dataset.name;
    ratingValues[name] = 0;
    highlightStars(starsEl.querySelectorAll('i'), 0);
    const textEl = document.getElementById(`${name}-text`);
    if (textEl) textEl.textContent = 'Not rated';
  });
}

// ── API Helpers ───────────────────────────────
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  return res.json();
}

// ── Render All Entries ────────────────────────
async function renderEntries() {
  const list    = document.getElementById('entriesList');
  const emptyEl = document.getElementById('emptyState');
  const countEl = document.getElementById('entryCount');

  list.querySelectorAll('.entry-card').forEach(c => c.remove());

  let data;
  try {
    data = await apiFetch('/api/entries');
  } catch {
    if (emptyEl) emptyEl.style.display = '';
    return;
  }

  const entries = data.entries || [];
  countEl.textContent = entries.length;

  if (entries.length === 0) {
    if (emptyEl) emptyEl.style.display = '';
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';

  entries.forEach(entry => list.appendChild(buildEntryCard(entry)));
}

function buildEntryCard(entry) {
  const card = document.createElement('div');
  card.className = 'entry-card';
  card.dataset.id = entry.id;

  const initials = (entry.name || '?')
    .split(' ').slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '').join('');

  const ratingBadges = Object.entries(entry.ratings || {}).map(([key, val]) => {
    const labels = { teaching: 'Teaching', lab: 'Lab', campus: 'Campus', support: 'Support' };
    return val > 0
      ? `<span class="entry-rating-badge"><i class="fa-solid fa-star"></i>${labels[key]}: ${val}/5</span>`
      : '';
  }).join('');

  const infoPills = [
    entry.course   ? `<span class="entry-pill"><i class="fa-solid fa-book-open"></i>${entry.course}</span>` : '',
    entry.semester ? `<span class="entry-pill"><i class="fa-solid fa-layer-group"></i>${entry.semester}</span>` : '',
    entry.rollNo   ? `<span class="entry-pill"><i class="fa-regular fa-id-card"></i>${entry.rollNo}</span>` : '',
    entry.subject  ? `<span class="entry-pill"><i class="fa-solid fa-chalkboard-teacher"></i>${entry.subject}</span>` : '',
    entry.syllabus ? `<span class="entry-pill"><i class="fa-regular fa-thumbs-up"></i>Syllabus: ${entry.syllabus}</span>` : '',
    entry.internet ? `<span class="entry-pill"><i class="fa-solid fa-wifi"></i>Internet: ${entry.internet}</span>` : '',
    entry.improve  ? `<span class="entry-pill"><i class="fa-solid fa-lightbulb"></i>${entry.improve}</span>` : '',
    entry.learning?.length
      ? `<span class="entry-pill"><i class="fa-solid fa-brain"></i>${entry.learning.join(', ')}</span>` : '',
  ].filter(Boolean).join('');

  const positiveHTML = entry.positive
    ? `<div class="entry-positive"><i class="fa-solid fa-star"></i><span>Liked: ${entry.positive}</span></div>`
    : '';

  card.innerHTML = `
    <button class="delete-btn" title="Delete entry" data-id="${entry.id}">
      <i class="fa-solid fa-xmark"></i>
    </button>
    <div class="entry-header">
      <div style="display:flex;gap:.75rem;align-items:center;flex:1;min-width:0;">
        <div class="entry-avatar">${initials || '?'}</div>
        <div class="entry-meta">
          <div class="entry-name">
            ${escapeHTML(entry.name)}
            ${entry.isAnonymous ? '<span style="font-size:.7rem;background:#eee;padding:.1rem .5rem;border-radius:100px;font-weight:500;color:#666;">Anon</span>' : ''}
          </div>
          <div class="entry-email"><i class="fa-regular fa-envelope"></i>${escapeHTML(entry.email)}</div>
        </div>
      </div>
      <div class="entry-datetime"><i class="fa-regular fa-clock"></i>${entry.datetime}</div>
    </div>
    ${infoPills ? `<div class="entry-info-pills">${infoPills}</div>` : ''}
    ${ratingBadges ? `<div class="entry-ratings">${ratingBadges}</div>` : ''}
    <div class="entry-feedback">${escapeHTML(entry.feedback)}</div>
    ${positiveHTML}
  `;

  // Delete button (event-delegated on the card to avoid inline onclick)
  card.querySelector('.delete-btn').addEventListener('click', () => deleteEntry(entry.id));

  return card;
}

function escapeHTML(str) {
  return (str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── Delete Single Entry ───────────────────────
async function deleteEntry(id) {
  if (!confirm('Delete this feedback entry?')) return;
  try {
    await apiFetch(`/api/entries/${id}`, { method: 'DELETE' });
    renderEntries();
  } catch {
    alert('Could not delete entry. Please try again.');
  }
}

// ── Clear All ─────────────────────────────────
document.getElementById('clearAllBtn').addEventListener('click', async () => {
  if (!confirm('Delete ALL feedback entries? This cannot be undone.')) return;
  try {
    await apiFetch('/api/entries', { method: 'DELETE' });
    renderEntries();
  } catch {
    alert('Could not clear entries. Please try again.');
  }
});

// ── Clear Form Button ─────────────────────────
document.getElementById('clearBtn').addEventListener('click', () => {
  if (confirm('Clear all form fields?')) resetForm();
});

// ── Toast ─────────────────────────────────────
function showToast() {
  const toast = document.getElementById('toast');
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

// ── Form Submit ───────────────────────────────
document.getElementById('feedbackForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  if (!validateForm()) return;

  const submitBtn = document.getElementById('submitBtn');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting…';

  try {
    const payload = collectFormData();
    const res = await fetch('/api/submit', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      // Show server-side validation errors if any
      const msgs = data.errors || [data.error || 'Submission failed.'];
      alert('Please fix the following:\n\n' + msgs.join('\n'));
      return;
    }

    showToast();
    resetForm();
    await renderEntries();

    setTimeout(() => {
      document.querySelector('.entries-card')
        .scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 600);

  } catch {
    alert('Network error – could not reach the server.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Feedback';
  }
});

// ── Init ──────────────────────────────────────
renderEntries();
