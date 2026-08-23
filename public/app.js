// State Management
const state = {
  token: localStorage.getItem('resuscore_token') || null,
  user: null,
  history: [],
  currentReview: null,
  apiKey: localStorage.getItem('resuscore_gemini_key') || null
};

// --- DOM ELEMENTS ---
const elements = {
  authScreen: document.getElementById('auth-screen'),
  appScreen: document.getElementById('app-screen'),
  loginForm: document.getElementById('login-form'),
  signupForm: document.getElementById('signup-form'),
  toggleToSignup: document.getElementById('toggle-to-signup'),
  toggleToLogin: document.getElementById('toggle-to-login'),
  authError: document.getElementById('auth-error'),
  authSubtitle: document.getElementById('auth-subtitle'),
  
  userDisplayEmail: document.getElementById('user-display-email'),
  logoutBtn: document.getElementById('logout-btn'),
  navButtons: document.querySelectorAll('.nav-btn'),
  tabPanes: document.querySelectorAll('.tab-pane'),
  toast: document.getElementById('toast-message'),
  
  // Upload elements
  dropZone: document.getElementById('drop-zone'),
  fileInput: document.getElementById('file-input'),
  uploadProgressContainer: document.getElementById('upload-progress-container'),
  uploadProgressBar: document.getElementById('upload-progress-bar'),
  uploadFilename: document.getElementById('upload-filename'),
  uploadPercentage: document.getElementById('upload-percentage'),
  uploadError: document.getElementById('upload-error'),
  uploadSuccess: document.getElementById('upload-success'),
  
  // Review results elements
  resultsContainer: document.getElementById('review-results-container'),
  resultsPlaceholder: document.querySelector('#review-results-container .results-placeholder'),
  resultsContent: document.querySelector('#review-results-container .results-content'),
  resultFilenameTitle: document.getElementById('result-filename-title'),
  aiModeBadge: document.getElementById('ai-mode-badge'),
  downloadPdfBtn: document.getElementById('download-pdf-btn'),
  
  scoreValue: document.getElementById('score-value'),
  scoreLevel: document.getElementById('score-level'),
  scoreRingFg: document.getElementById('score-ring-fg'),
  
  scoreGrammarLbl: document.getElementById('score-grammar-lbl'),
  scoreGrammarBar: document.getElementById('score-grammar-bar'),
  scoreFormattingLbl: document.getElementById('score-formatting-lbl'),
  scoreFormattingBar: document.getElementById('score-formatting-bar'),
  scoreStructureLbl: document.getElementById('score-structure-lbl'),
  scoreStructureBar: document.getElementById('score-structure-bar'),
  scoreKeywordsLbl: document.getElementById('score-keywords-lbl'),
  scoreKeywordsBar: document.getElementById('score-keywords-bar'),
  
  suggestionsList: document.getElementById('suggestions-list'),
  parsedEmail: document.getElementById('parsed-email'),
  parsedPhone: document.getElementById('parsed-phone'),
  parsedExperience: document.getElementById('parsed-experience'),
  parsedEducation: document.getElementById('parsed-education'),
  extractedSkillsContainer: document.getElementById('extracted-skills-container'),
  
  // Job Match elements
  jobmatchForm: document.getElementById('jobmatch-form'),
  jmResumeSelect: document.getElementById('jm-resume-select'),
  jmTextarea: document.getElementById('jm-textarea'),
  jmSubmitBtn: document.getElementById('jm-submit-btn'),
  jmError: document.getElementById('jm-error'),
  jmResultsContainer: document.getElementById('jm-results-container'),
  jmResultsPlaceholder: document.querySelector('#jm-results-container .results-placeholder'),
  jmResultsContent: document.querySelector('#jm-results-container .jm-results-content'),
  jmFitLevel: document.getElementById('jm-fit-level'),
  jmPercentage: document.getElementById('jm-percentage'),
  jmMatchCount: document.getElementById('jm-match-count'),
  jmMissingCount: document.getElementById('jm-missing-count'),
  jmMatchingPills: document.getElementById('jm-matching-pills'),
  jmMissingPills: document.getElementById('jm-missing-pills'),
  jmSuggestionsList: document.getElementById('jm-suggestions-list'),
  
  // History elements
  navHistoryBtn: document.getElementById('nav-history-btn'),
  refreshHistoryBtn: document.getElementById('refresh-history-btn'),
  historyError: document.getElementById('history-error'),
  historyEmpty: document.getElementById('history-empty'),
  historyTableContainer: document.getElementById('history-table-container'),
  historyTbody: document.getElementById('history-tbody'),
  
  // Settings elements
  settingsApiKey: document.getElementById('settings-api-key'),
  settingsSaveApiKeyBtn: document.getElementById('save-api-key-btn'),
  settingsClearApiKeyBtn: document.getElementById('clear-api-key-btn'),
  settingsAccountEmail: document.getElementById('settings-account-email'),
  apiStatusIndicator: document.getElementById('api-status-indicator')
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNavigation();
  initSettings();
  initUpload();
  initJobMatching();
});

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
  elements.toast.textContent = message;
  elements.toast.className = 'toast';
  if (type === 'error') {
    elements.toast.style.borderColor = 'rgba(239, 68, 68, 0.4)';
  } else {
    elements.toast.style.borderColor = 'rgba(16, 185, 129, 0.4)';
  }
  elements.toast.classList.remove('hidden');
  
  setTimeout(() => {
    elements.toast.classList.add('hidden');
  }, 4000);
}

// --- AUTHENTICATION LOGIC ---
function initAuth() {
  // Toggle screens
  elements.toggleToSignup.addEventListener('click', () => {
    elements.loginForm.classList.add('hidden');
    elements.signupForm.classList.remove('hidden');
    elements.authSubtitle.textContent = 'Create a secure account to scan your resumes.';
    elements.authError.classList.add('hidden');
  });

  elements.toggleToLogin.addEventListener('click', () => {
    elements.signupForm.classList.add('hidden');
    elements.loginForm.classList.remove('hidden');
    elements.authSubtitle.textContent = 'Review, score, and match your resume with artificial intelligence.';
    elements.authError.classList.add('hidden');
  });

  // Login Form Submit
  elements.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    elements.authError.classList.add('hidden');
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Login failed.');

      loginSuccess(data.token, data.user);
    } catch (err) {
      elements.authError.textContent = err.message;
      elements.authError.classList.remove('hidden');
    }
  });

  // Signup Form Submit
  elements.signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    elements.authError.classList.add('hidden');

    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Sign up failed.');

      showToast('Account created successfully!');
      loginSuccess(data.token, data.user);
    } catch (err) {
      elements.authError.textContent = err.message;
      elements.authError.classList.remove('hidden');
    }
  });

  // Logout Click
  elements.logoutBtn.addEventListener('click', logout);

  // Auto Login Check
  if (state.token) {
    checkTokenValidity();
  }
}

async function checkTokenValidity() {
  try {
    const response = await fetch('/api/auth/me', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error('Token invalid');
    
    loginSuccess(state.token, data.user);
  } catch (err) {
    logout();
  }
}

function loginSuccess(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('resuscore_token', token);
  
  elements.userDisplayEmail.textContent = user.email;
  elements.settingsAccountEmail.textContent = user.email;
  
  elements.authScreen.classList.add('hidden');
  elements.appScreen.classList.remove('hidden');
  
  // Clear forms
  elements.loginForm.reset();
  elements.signupForm.reset();
  
  // Fetch history list
  loadHistory();
}

function logout() {
  state.token = null;
  state.user = null;
  state.history = [];
  state.currentReview = null;
  localStorage.removeItem('resuscore_token');
  
  elements.appScreen.classList.add('hidden');
  elements.authScreen.classList.remove('hidden');
}

// --- NAVIGATION LOGIC ---
function initNavigation() {
  elements.navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      
      // Update nav active
      elements.navButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // Update tab pane active
      elements.tabPanes.forEach(pane => {
        if (pane.id === tabId) {
          pane.classList.add('active');
        } else {
          pane.classList.remove('active');
        }
      });

      // Special actions on tab load
      if (tabId === 'tab-history') {
        loadHistory();
      } else if (tabId === 'tab-jobmatch') {
        populateResumeSelect();
      }
    });
  });

  elements.refreshHistoryBtn.addEventListener('click', loadHistory);
}

// --- UPLOAD LOGIC ---
function initUpload() {
  // Click drop zone triggers file input
  elements.dropZone.addEventListener('click', () => {
    elements.fileInput.click();
  });

  elements.fileInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  });

  // Drag and Drop listeners
  ['dragenter', 'dragover'].forEach(eventName => {
    elements.dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      elements.dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    elements.dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      elements.dropZone.classList.remove('dragover');
    }, false);
  });

  elements.dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  });
}

function handleFileUpload(file) {
  // Clear alerts
  elements.uploadError.classList.add('hidden');
  elements.uploadSuccess.classList.add('hidden');
  
  // Extension check
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext !== 'pdf' && ext !== 'docx') {
    showUploadError('Invalid file format. Only PDF and DOCX documents are allowed.');
    return;
  }

  // Size check (5MB)
  if (file.size > 5 * 1024 * 1024) {
    showUploadError('File size too large. Resume must be smaller than 5 MB.');
    return;
  }

  // Show progress bar
  elements.uploadFilename.textContent = file.name;
  elements.uploadPercentage.textContent = '0%';
  elements.uploadProgressBar.style.width = '0%';
  elements.uploadProgressContainer.classList.remove('hidden');

  // FormData setup
  const formData = new FormData();
  formData.append('resume', file);

  // XHR request to capture progress percentage
  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/resume/upload', true);
  
  // Add authentication headers
  xhr.setRequestHeader('Authorization', `Bearer ${state.token}`);
  if (state.apiKey) {
    xhr.setRequestHeader('x-gemini-key', state.apiKey);
  }

  // Track upload progress
  xhr.upload.addEventListener('progress', (e) => {
    if (e.lengthComputable) {
      const percentage = Math.round((e.loaded / e.total) * 100);
      // Give a little scale room for server processing delay
      const displayPercentage = Math.round(percentage * 0.9);
      elements.uploadProgressBar.style.width = `${displayPercentage}%`;
      elements.uploadPercentage.textContent = `${displayPercentage}%`;
    }
  });

  xhr.onload = () => {
    if (xhr.status === 200) {
      elements.uploadProgressBar.style.width = '100%';
      elements.uploadPercentage.textContent = '100%';
      
      setTimeout(() => {
        elements.uploadProgressContainer.classList.add('hidden');
        elements.uploadSuccess.classList.remove('hidden');
        
        const data = JSON.parse(xhr.responseText);
        showToast('Resume parsed and reviewed successfully!');
        displayReviewResults(data.resume);
        loadHistory(); // Refresh history
      }, 500);
    } else {
      elements.uploadProgressContainer.classList.add('hidden');
      const errorMsg = JSON.parse(xhr.responseText).error || 'Upload failed.';
      showUploadError(errorMsg);
    }
  };

  xhr.onerror = () => {
    elements.uploadProgressContainer.classList.add('hidden');
    showUploadError('Connection error during upload.');
  };

  xhr.send(formData);
}

function showUploadError(msg) {
  elements.uploadError.textContent = msg;
  elements.uploadError.classList.remove('hidden');
  showToast(msg, 'error');
}

// --- DISPLAY REVIEW RESULTS ---
function displayReviewResults(resumeData) {
  state.currentReview = resumeData;
  
  // Fill text/data
  elements.resultFilenameTitle.textContent = resumeData.filename;
  
  // Toggle AI model tag
  if (state.apiKey) {
    elements.aiModeBadge.textContent = 'Gemini Cognitive AI Active';
    elements.aiModeBadge.classList.add('ai-active');
  } else {
    elements.aiModeBadge.textContent = 'Local Heuristic Mode';
    elements.aiModeBadge.classList.remove('ai-active');
  }

  // Display overall score & ring animation
  const score = resumeData.score;
  elements.scoreValue.textContent = score;
  
  // Animate Circular Ring
  // Circumference = 2 * PI * r = 2 * 3.14159 * 42 = 263.89
  const circumference = 264;
  const offset = circumference - (circumference * score) / 100;
  elements.scoreRingFg.style.strokeDashoffset = offset;

  // Score Badge naming
  let level = 'Needs Work';
  if (score >= 85) {
    level = 'Excellent';
    elements.scoreLevel.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
    elements.scoreLevel.style.color = 'var(--success)';
  } else if (score >= 70) {
    level = 'Good';
    elements.scoreLevel.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
    elements.scoreLevel.style.color = 'var(--accent-blue)';
  } else if (score >= 50) {
    level = 'Average';
    elements.scoreLevel.style.backgroundColor = 'rgba(245, 158, 11, 0.15)';
    elements.scoreLevel.style.color = 'var(--warning)';
  } else {
    elements.scoreLevel.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
    elements.scoreLevel.style.color = 'var(--error)';
  }
  elements.scoreLevel.textContent = level;

  // Category scores width & label animations
  const cat = resumeData.parsed_data.category_scores || { grammar: 80, formatting: 80, structure: 80, keywords: 80 };
  elements.scoreGrammarLbl.textContent = `${cat.grammar}%`;
  elements.scoreGrammarBar.style.width = `${cat.grammar}%`;
  
  elements.scoreFormattingLbl.textContent = `${cat.formatting}%`;
  elements.scoreFormattingBar.style.width = `${cat.formatting}%`;
  
  elements.scoreStructureLbl.textContent = `${cat.structure}%`;
  elements.scoreStructureBar.style.width = `${cat.structure}%`;
  
  elements.scoreKeywordsLbl.textContent = `${cat.keywords}%`;
  elements.scoreKeywordsBar.style.width = `${cat.keywords}%`;

  // Suggestions List
  elements.suggestionsList.innerHTML = '';
  resumeData.suggestions.forEach(tip => {
    const li = document.createElement('li');
    li.textContent = tip;
    elements.suggestionsList.appendChild(li);
  });

  // Extracted data details
  const parsed = resumeData.parsed_data.sections;
  elements.parsedEmail.textContent = parsed.contact?.email || 'Not found';
  elements.parsedPhone.textContent = parsed.contact?.phone || 'Not found';
  
  // Checks indicators
  toggleIndicator(elements.parsedExperience, parsed.has_experience);
  toggleIndicator(elements.parsedEducation, parsed.has_education);

  // Extracted skills
  elements.extractedSkillsContainer.innerHTML = '';
  if (parsed.skills && parsed.skills.length > 0) {
    parsed.skills.forEach(skill => {
      const span = document.createElement('span');
      span.className = 'pill';
      span.textContent = skill;
      elements.extractedSkillsContainer.appendChild(span);
    });
  } else {
    const span = document.createElement('span');
    span.className = 'pill';
    span.textContent = 'None detected';
    elements.extractedSkillsContainer.appendChild(span);
  }

  // Show Results Container, hide Empty state
  elements.resultsPlaceholder.classList.add('hidden');
  elements.resultsContent.classList.remove('hidden');
  elements.resultsContainer.classList.remove('empty-state');

  // Hook PDF downloader button
  elements.downloadPdfBtn.onclick = () => downloadResumeReportPdf(resumeData);
}

function toggleIndicator(el, present) {
  if (present) {
    el.className = 'indicator check';
    el.textContent = '';
  } else {
    el.className = 'indicator';
    el.textContent = '✕ Missing';
    el.style.color = 'var(--error)';
    el.style.fontWeight = '500';
  }
}

// --- JOB MATCHING LOGIC ---
function initJobMatching() {
  elements.jobmatchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    elements.jmError.classList.add('hidden');
    
    const resumeId = elements.jmResumeSelect.value;
    const jdText = elements.jmTextarea.value.trim();

    if (!resumeId) {
      elements.jmError.textContent = 'Please choose a resume for comparison.';
      elements.jmError.classList.remove('hidden');
      return;
    }

    elements.jmSubmitBtn.disabled = true;
    elements.jmSubmitBtn.textContent = 'Running comparison check...';

    try {
      const response = await fetch('/api/resume/compare', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`,
          ...(state.apiKey && { 'x-gemini-key': state.apiKey })
        },
        body: JSON.stringify({ resume_id: resumeId, job_description: jdText })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Job match calculation failed.');

      displayJobMatchResults(data);
      showToast('Compatibility check completed!');
    } catch (err) {
      elements.jmError.textContent = err.message;
      elements.jmError.classList.remove('hidden');
    } finally {
      elements.jmSubmitBtn.disabled = false;
      elements.jmSubmitBtn.textContent = 'Analyze Job Match';
    }
  });
}

function displayJobMatchResults(data) {
  const score = data.match_percentage;
  elements.jmPercentage.textContent = `${score}%`;
  
  // Set fit badge
  let badgeText = 'Poor Fit';
  if (score >= 80) badgeText = 'Excellent Match';
  else if (score >= 60) badgeText = 'Good Match';
  else if (score >= 40) badgeText = 'Average Match';
  
  elements.jmFitLevel.textContent = badgeText;

  // Matching Keywords pills
  elements.jmMatchCount.textContent = data.matching_keywords.length;
  elements.jmMatchingPills.innerHTML = '';
  if (data.matching_keywords.length > 0) {
    data.matching_keywords.forEach(kw => {
      const span = document.createElement('span');
      span.className = 'pill green';
      span.textContent = kw;
      elements.jmMatchingPills.appendChild(span);
    });
  } else {
    elements.jmMatchingPills.innerHTML = '<span class="pill">None matched</span>';
  }

  // Missing Keywords pills
  elements.jmMissingCount.textContent = data.missing_keywords.length;
  elements.jmMissingPills.innerHTML = '';
  if (data.missing_keywords.length > 0) {
    data.missing_keywords.forEach(kw => {
      const span = document.createElement('span');
      span.className = 'pill red';
      span.textContent = kw;
      elements.jmMissingPills.appendChild(span);
    });
  } else {
    elements.jmMissingPills.innerHTML = '<span class="pill">None missing</span>';
  }

  // Tailored advice
  elements.jmSuggestionsList.innerHTML = '';
  data.suggestions.forEach(tip => {
    const li = document.createElement('li');
    li.textContent = tip;
    elements.jmSuggestionsList.appendChild(li);
  });

  // Toggle visible UI
  elements.jmResultsPlaceholder.classList.add('hidden');
  elements.jmResultsContent.classList.remove('hidden');
  elements.jmResultsContainer.classList.remove('empty-state');
}

function populateResumeSelect() {
  elements.jmResumeSelect.innerHTML = '<option value="" disabled selected>Choose a resume...</option>';
  state.history.forEach(resume => {
    const opt = document.createElement('option');
    opt.value = resume.id;
    opt.textContent = `${resume.filename} (Score: ${resume.score} - ${new Date(resume.created_at).toLocaleDateString()})`;
    elements.jmResumeSelect.appendChild(opt);
  });
}

// --- HISTORY LOG LOGIC ---
async function loadHistory() {
  elements.historyError.classList.add('hidden');
  
  try {
    const response = await fetch('/api/resumes', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    if (!response.ok) throw new Error('Could not fetch resume logs.');
    const data = await response.json();
    state.history = data;

    renderHistoryTable();
  } catch (err) {
    elements.historyError.textContent = err.message;
    elements.historyError.classList.remove('hidden');
  }
}

function renderHistoryTable() {
  elements.historyTbody.innerHTML = '';

  if (state.history.length === 0) {
    elements.historyEmpty.classList.remove('hidden');
    elements.historyTableContainer.classList.add('hidden');
    return;
  }

  elements.historyEmpty.classList.add('hidden');
  elements.historyTableContainer.classList.remove('hidden');

  state.history.forEach(resume => {
    const tr = document.createElement('tr');
    
    const dateFormatted = new Date(resume.created_at).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const scoreClass = resume.score >= 80 ? 'badge-success' : '';
    
    tr.innerHTML = `
      <td>${dateFormatted}</td>
      <td style="font-weight: 500; color: var(--text-light);">${resume.filename}</td>
      <td><span class="badge ${scoreClass}">${resume.score}/100</span></td>
      <td style="font-size: 0.82rem; color: var(--text-muted);">
        Skills: ${resume.parsed_data.sections?.skills?.length || 0} | Email: ${resume.parsed_data.sections?.contact?.email !== 'Not found' ? '✓' : '✕'}
      </td>
      <td class="text-right">
        <div class="actions-row">
          <button class="btn btn-secondary btn-sm btn-view" data-id="${resume.id}">View Analysis</button>
          <button class="btn btn-primary btn-sm btn-download" data-id="${resume.id}">PDF</button>
        </div>
      </td>
    `;

    // Bind event actions
    tr.querySelector('.btn-view').addEventListener('click', () => loadResumeDetails(resume.id));
    tr.querySelector('.btn-download').addEventListener('click', () => loadResumeForPdf(resume.id));

    elements.historyTbody.appendChild(tr);
  });
}

async function loadResumeDetails(id) {
  try {
    const response = await fetch(`/api/resumes/${id}`, {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch resume details.');

    // Switch to Upload tab and render
    const uploadNavBtn = document.querySelector('[data-tab="tab-upload"]');
    uploadNavBtn.click();
    displayReviewResults(data.resume);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadResumeForPdf(id) {
  try {
    const response = await fetch(`/api/resumes/${id}`, {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error('Failed to load for download.');

    downloadResumeReportPdf(data.resume);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// --- SETTINGS LOGIC ---
function initSettings() {
  if (state.apiKey) {
    elements.settingsApiKey.value = '••••••••••••••••••••••••';
    elements.settingsClearApiKeyBtn.classList.remove('hidden');
    setApiIndicator(true);
  }

  // Save API Key
  elements.settingsSaveApiKeyBtn.addEventListener('click', () => {
    const key = elements.settingsApiKey.value.trim();
    if (!key) {
      showToast('Please type a valid Gemini API key.', 'error');
      return;
    }

    if (key.startsWith('AIzaSy')) {
      state.apiKey = key;
      localStorage.setItem('resuscore_gemini_key', key);
      elements.settingsApiKey.value = '••••••••••••••••••••••••';
      elements.settingsClearApiKeyBtn.classList.remove('hidden');
      setApiIndicator(true);
      showToast('Gemini API key saved! Cognitive AI Review mode is now active.');
    } else if (key === '••••••••••••••••••••••••') {
      showToast('Key already active.');
    } else {
      showToast('Invalid Gemini API Key format (must begin with AIzaSy).', 'error');
    }
  });

  // Clear API Key
  elements.settingsClearApiKeyBtn.addEventListener('click', () => {
    state.apiKey = null;
    localStorage.removeItem('resuscore_gemini_key');
    elements.settingsApiKey.value = '';
    elements.settingsClearApiKeyBtn.classList.add('hidden');
    setApiIndicator(false);
    showToast('Gemini API key cleared. Switched back to Local Heuristic Review mode.');
  });
}

function setApiIndicator(enabled) {
  if (enabled) {
    elements.apiStatusIndicator.className = 'api-status enabled';
    elements.apiStatusIndicator.querySelector('.status-lbl').textContent = 'Cognitive Gemini AI Active';
  } else {
    elements.apiStatusIndicator.className = 'api-status disabled';
    elements.apiStatusIndicator.querySelector('.status-lbl').textContent = 'Local Heuristic Mode Active';
  }
}

// --- CLIENT-SIDE PDF GENERATION (JSPDF) ---
function downloadResumeReportPdf(resume) {
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const primaryColor = [59, 130, 246]; // RGB for var(--primary) HSL 224, 85, 60
    
    // Page Title Band
    doc.setFillColor(10, 14, 26); // Dark BG
    doc.rect(0, 0, 210, 30, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(20);
    doc.text("ResuScore AI — Assessment Report", 15, 20);
    
    // File Metadata
    doc.setTextColor(148, 163, 184); // Muted text
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Analyzed Document: ${resume.filename}`, 15, 40);
    doc.text(`Report Date: ${new Date(resume.created_at || Date.now()).toLocaleDateString()}`, 15, 45);
    
    // Horizontal Line
    doc.setDrawColor(226, 232, 240);
    doc.line(15, 50, 195, 50);
    
    // Overall Score Display
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(14);
    doc.setFont("Helvetica", "bold");
    doc.text("1. Overall Score Evaluation", 15, 60);
    
    doc.setFontSize(36);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text(`${resume.score}`, 15, 78);
    
    doc.setFontSize(14);
    doc.setTextColor(100, 116, 139);
    doc.text("/100", 35, 78);
    
    // Category Breakdown
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.setFont("Helvetica", "bold");
    doc.text("Category Scores Breakdown:", 85, 60);
    
    const cat = resume.parsed_data.category_scores || { grammar: 80, formatting: 80, structure: 80, keywords: 80 };
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`• Grammar & Style: ${cat.grammar}/100`, 85, 67);
    doc.text(`• Formatting & Layout: ${cat.formatting}/100`, 85, 72);
    doc.text(`• Structure & Organization: ${cat.structure}/100`, 85, 77);
    doc.text(`• ATS Keyword Density: ${cat.keywords}/100`, 85, 82);
    
    // Section Divider
    doc.line(15, 90, 195, 90);
    
    // Actionable Suggestions
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59);
    doc.text("2. Actionable Improvement Suggestions", 15, 102);
    
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    
    let yPos = 110;
    resume.suggestions.forEach((tip, idx) => {
      // Handle word wrapping inside PDF canvas
      const splitTip = doc.splitTextToSize(`${idx + 1}. ${tip}`, 180);
      doc.text(splitTip, 15, yPos);
      yPos += (splitTip.length * 6);
    });
    
    // Section Divider
    doc.line(15, yPos + 4, 195, yPos + 4);
    yPos += 14;
    
    // Extracted Profile info
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59);
    doc.text("3. Extracted Resume Properties", 15, yPos);
    
    yPos += 8;
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    
    const parsed = resume.parsed_data.sections;
    doc.text(`• Contact Email: ${parsed.contact?.email || 'Not found'}`, 15, yPos);
    doc.text(`• Contact Phone: ${parsed.contact?.phone || 'Not found'}`, 15, yPos + 6);
    doc.text(`• Work Experience Section: ${parsed.has_experience ? '✓ Detected' : '✕ Missing'}`, 15, yPos + 12);
    doc.text(`• Education Section: ${parsed.has_education ? '✓ Detected' : '✕ Missing'}`, 15, yPos + 18);
    
    yPos += 26;
    doc.setFont("Helvetica", "bold");
    doc.text("Identified Skills & Keywords:", 15, yPos);
    
    yPos += 6;
    doc.setFont("Helvetica", "normal");
    const skillsList = parsed.skills && parsed.skills.length > 0 ? parsed.skills.join(', ') : 'None detected';
    const splitSkills = doc.splitTextToSize(skillsList, 180);
    doc.text(splitSkills, 15, yPos);
    
    // Footer line
    doc.setDrawColor(241, 245, 249);
    doc.line(15, 275, 195, 275);
    
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("ResuScore AI Report — Prepared by Automated Assessment Systems. Keep optimizing!", 15, 282);
    
    // Save report
    const cleanFilename = resume.filename.replace(/\.[^/.]+$/, "");
    doc.save(`${cleanFilename}_Review_Report.pdf`);
    showToast('Report PDF download initiated!');
  } catch (err) {
    console.error(err);
    showToast('Failed to generate PDF report: ' + err.message, 'error');
  }
}
