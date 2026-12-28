// Main SPA Router & View Controller — Jodhana Steno Classes
window.App = (function () {
  let cachedLogoSrc = 'assets/logo.svg';
  let activeAudioUrl = '';
  let activeAudioEl = null;
  let testTimerHandle = null;
  let audioTimerHandle = null;
  let ttsActive = false;
  let examPhase = 'pre_audio'; // 'pre_audio' | 'playing' | 'typing'
  let examTestId = '';
  let examBackspaceCount = 0;
  let examBackspaceOn = true;
  let examNavOn = false;
  let examBeforeUnload = null;
  let filterExam = 'All Exams';
  let filterSpeed = 'All';
  let dropdownOpen = false;
  let mobileNavOpen = false;
  let sessionWatchHandle = null;
  let idleWarned = false;
  let lastTouchTs = 0;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateDisplay(iso) {
    if (!iso) return '-';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m = months[Number(parts[1]) - 1] || parts[1];
    return `${parts[2]}-${m}-${parts[0]}`;
  }

  function toast(msg, type = 'info') {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function showModal({ title, body, footer = '', size = '' }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal-box ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-header">
            <h3>${esc(title)}</h3>
            <button class="modal-close" data-close-modal aria-label="Close">${Icons.close}</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        </div>
      </div>
    `;
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
    const bd = document.getElementById('active-modal-backdrop');
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeModal();
    });
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  function stopTestSideEffects() {
    if (testTimerHandle) {
      clearInterval(testTimerHandle);
      testTimerHandle = null;
    }
    if (audioTimerHandle) {
      clearInterval(audioTimerHandle);
      audioTimerHandle = null;
    }
    if (activeAudioEl) {
      try { activeAudioEl.pause(); activeAudioEl.src = ''; } catch (_) { }
      activeAudioEl = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) { }
    }
    ttsActive = false;
    if (activeAudioUrl) {
      URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = '';
    }
    if (examBeforeUnload) {
      window.removeEventListener('beforeunload', examBeforeUnload);
      examBeforeUnload = null;
    }
  }

  async function refreshLogoAndTitle() {
    const s = Store.getSettings();
    document.title = `${s.siteName} — Online Steno Test Portal`;
    if (s.logoMediaId) {
      const url = await Store.getMediaUrl(s.logoMediaId);
      cachedLogoSrc = url || s.logoUrl || 'assets/logo.svg';
    } else {
      cachedLogoSrc = s.logoUrl || 'assets/logo.svg';
    }
  }

  function currentRoute() {
    const h = location.hash || '';
    if (!h || h === '#') return '/home';
    return h.replace(/^#/, '');
  }

  function hasPaidAccess(user) {
    if (!user) return false;
    if (user.role === 'admin') return true;
    if (user.accountType === 'Paid') {
      if (!user.stenoExpiry || user.stenoExpiry === '0000-00-00') return true;
      return user.stenoExpiry >= Store.todayISO();
    }
    return false;
  }

  // ============================================================
  // SHARED LAYOUT CHROME
  // ============================================================
  function renderNavbar(user, route) {
    const s = Store.getSettings();
    const isAdmin = user && user.role === 'admin';
    return `
      <header class="topbar">
        <a href="#/home" class="topbar-brand">
          <img src="${esc(cachedLogoSrc)}" alt="${esc(s.siteName)}" onerror="this.src='assets/logo.svg'" />
          <span>${esc(s.siteName)}</span>
        </a>
        <button class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Menu">${Icons.menu}</button>
        <nav class="topbar-nav ${mobileNavOpen ? 'open' : ''}" id="topbar-nav">
          <a href="#/home" class="nav-item ${route === '/home' ? 'active' : ''}">${Icons.home}<span>Home</span></a>
          <a href="#/steno-tests" class="nav-item ${route === '/steno-tests' ? 'active' : ''}">${Icons.audio}<span>Steno Tests</span></a>
          <a href="#/mangal-steno" class="nav-item ${route === '/mangal-steno' ? 'active' : ''}">${Icons.audio}<span>Mangal Steno</span></a>
          <a href="#/result" class="nav-item ${route === '/result' ? 'active' : ''}">${Icons.result}<span>Result</span></a>
          <a href="#/pricing" class="nav-item ${route === '/pricing' ? 'active' : ''}">${Icons.pricing}<span>Pricing</span></a>
          ${isAdmin ? `<a href="#/admin" class="nav-item admin-pill ${route === '/admin' ? 'active' : ''}">${Icons.settings}<span>Admin</span></a>` : ''}
          <div class="profile-menu-wrap">
            <button type="button" class="profile-trigger" id="profile-menu-btn">
              <span class="avatar-circle">${Icons.userCircle}</span>
              <span class="profile-trigger-text">
                <span class="welcome">Welcome,</span>
                <span class="uname">${esc(user.name)}</span>
              </span>
              ${Icons.chevronDown}
            </button>
            ${dropdownOpen
        ? `<div class="profile-dropdown" id="profile-dropdown">
                    ${isAdmin ? `<button class="dropdown-item admin-opt" data-nav="#/admin">${Icons.settings} Admin Panel</button><div class="dropdown-divider"></div>` : ''}
                    <button class="dropdown-item profile-opt" data-nav="#/profile">${Icons.user} Profile</button>
                    <div class="dropdown-divider"></div>
                    <button class="dropdown-item logout-opt" id="btn-logout">${Icons.logout} Logout</button>
                  </div>`
        : ''
      }
          </div>
        </nav>
      </header>
    `;
  }

  function renderSocialButtons(includeCall = false) {
    const s = Store.getSettings();
    const waHref = s.whatsapp || `https://wa.me/91${(s.phone || '').replace(/\D/g, '')}`;
    return `
      <div class="social-circles">
        <a href="${esc(s.telegram || '#')}" target="_blank" rel="noopener" class="social-circle telegram" title="Telegram">${Icons.telegram}</a>
        <a href="${esc(s.youtube || '#')}" target="_blank" rel="noopener" class="social-circle youtube" title="YouTube">${Icons.youtube}</a>
        <a href="${esc(waHref)}" target="_blank" rel="noopener" class="social-circle whatsapp" title="WhatsApp ${esc(s.phone)}">${Icons.whatsapp}</a>
        ${includeCall ? `<a href="tel:${esc(s.phone)}" class="social-circle call" title="Call ${esc(s.phone)}">${Icons.phone}</a>` : ''}
      </div>
    `;
  }

  // ============================================================
  // AUTH SCREENS (Login / Register / Forgot Password)
  // ============================================================
  function renderAuthLeft() {
    const s = Store.getSettings();
    return `
      <div class="auth-left">
        <div class="auth-logo-wrap">
          <img class="auth-logo" src="${esc(cachedLogoSrc)}" alt="${esc(s.siteName)}" onerror="this.src='assets/logo.svg'" />
          <h1 class="auth-brand-title">
            <span class="brand-accent">${esc(s.brandPrimary)}</span>
            <span class="brand-rest">${esc(s.brandSecondary)}</span>
          </h1>
        </div>
        <p class="auth-tagline">${esc(s.tagline)}</p>
        <span class="deco-ring r1"></span>
        <span class="deco-ring r2"></span>
        <span class="deco-ring r3"></span>
        <span class="deco-ring r4"></span>
        <span class="deco-ring dot-blue"></span>
        <span class="deco-ring dot-yellow"></span>
        <span class="deco-ring dot-purple"></span>
      </div>
    `;
  }

  function renderLogin() {
    const s = Store.getSettings();
    return `
      <div class="auth-bg">
        <div class="auth-card">
          ${renderAuthLeft()}
          <div class="auth-right">
            <div class="auth-form-wrap">
              <h2 class="auth-heading welcome">${Icons.user} <span>Welcome</span></h2>
              <div id="auth-err"></div>
              <form id="login-form">
                <div class="input-icon-group">
                  <input type="text" name="mobile" id="login-mobile" placeholder="Mobile" autocomplete="username" required />
                  <span class="field-icon">${Icons.phone}</span>
                </div>
                <div class="input-icon-group">
                  <input type="password" name="password" id="login-password" placeholder="Password" autocomplete="current-password" required />
                  <button type="button" class="field-icon" id="toggle-pwd" aria-label="Toggle Password">${Icons.eye}</button>
                </div>
                <div class="auth-row-right">
                  <a href="#/forgot">Forgot Password?</a>
                </div>
                <label class="auth-remember">
                  <input type="checkbox" name="remember" checked /> Remember me
                </label>
                <button type="submit" class="btn-signin">SIGN IN</button>
              </form>
              <div class="auth-divider">Join Us</div>
              <div style="text-align:center;">
                <a href="#/register" class="btn-register-cta">CLICK HERE TO REGISTER</a>
              </div>
              <div class="auth-divider">Stay Connected With Us Using</div>
              ${renderSocialButtons(true)}
              <div class="auth-divider"></div>
              <div class="auth-contact-box">
                <div class="auth-contact-num">${esc(s.phone)}</div>
                <p class="auth-contact-note">${esc(s.contactNote)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderRegister() {
    return `
      <div class="auth-bg">
        <div class="auth-card">
          ${renderAuthLeft()}
          <div class="auth-right">
            <a href="#/login" class="auth-back-btn" aria-label="Back to Login">${Icons.back}</a>
            <div class="auth-form-wrap" style="margin-top:24px;">
              <h2 class="auth-heading register">${Icons.user} <span>Create an Account</span></h2>
              <div id="auth-err"></div>
              <form id="register-form">
                <div class="input-icon-group">
                  <input type="email" name="email" placeholder="Email" required />
                  <span class="field-icon">${Icons.mail}</span>
                </div>
                <div class="input-icon-group">
                  <input type="tel" name="mobile" placeholder="Mobile" required />
                  <span class="field-icon">${Icons.phone}</span>
                </div>
                <div class="input-icon-group">
                  <input type="text" name="name" placeholder="Name" required />
                  <span class="field-icon">${Icons.user}</span>
                </div>
                <div class="input-icon-group">
                  <input type="password" name="password" placeholder="Password" required />
                  <span class="field-icon">${Icons.key}</span>
                </div>
                <label class="auth-remember" style="margin:2px 0 14px;">
                  <input type="checkbox" name="terms" required />
                  <span>I have read and agree to <a href="#" id="open-terms-link">terms</a></span>
                </label>
                <button type="submit" class="btn-signup-full">SIGN UP</button>
              </form>
              <div class="auth-divider"></div>
              <div style="text-align:center;font-size:13px;color:#5a6877;">
                Already Joined? <a href="#/login" style="font-weight:600;">Login here</a>
              </div>
              <div class="auth-divider"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderForgot() {
    const s = Store.getSettings();
    return `
      <div class="auth-bg">
        <div class="auth-card">
          ${renderAuthLeft()}
          <div class="auth-right">
            <a href="#/login" class="auth-back-btn" aria-label="Back to Login">${Icons.back}</a>
            <div class="auth-form-wrap">
              <h2 class="auth-heading welcome">${Icons.key} <span>Forgot Password</span></h2>
              <p style="font-size:13.5px;color:#4f5e6e;line-height:1.6;">
                पासवर्ड रीसेट करने के लिए कृपया अपने रजिस्टर्ड मोबाइल नंबर से WhatsApp / Call करें या ईमेल भेजें। एडमिन तुरंत आपका पासवर्ड अपडेट कर देगा।
              </p>
              <div style="background:#f3f8ff;border:1px solid #d5e5f7;border-radius:5px;padding:12px 14px;margin:14px 0;font-size:13px;">
                <div><strong>Mobile / WhatsApp:</strong> <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></div>
                <div style="margin-top:6px;"><strong>Email:</strong> <a href="mailto:${esc(s.email)}">${esc(s.email)}</a></div>
              </div>
              <a href="#/login" class="btn-signin" style="display:flex;align-items:center;justify-content:center;">BACK TO LOGIN</a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ============================================================
  // DASHBOARD (Home — Matching Screenshot 1)
  // ============================================================
  function renderDashboard() {
    const s = Store.getSettings();
    return `
      <div class="page-wrap">
        <div class="page-header-row">
          <h1 class="page-title">Dashboard</h1>
          ${renderSocialButtons(false)}
        </div>
        <div class="panel-card guidelines-card">
          <h2 class="guidelines-heading">${esc(s.guidelinesHeading)}</h2>
          <div class="guidelines-inner">
            ${s.guidelines
        .map(
          (line) => `
              <p class="guideline-item">
                <span class="guideline-tick">&#10003;</span>
                <span>${esc(line)}</span>
              </p>`
        )
        .join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ============================================================
  // STENO TESTS & MANGAL STENO (Matching Screenshot 2)
  // ============================================================
  function renderTestList(category, user) {
    const db = Store.getDB();
    const allInCat = db.tests.filter((t) => t.category === category);
    const exams = ['All Exams', ...Array.from(new Set(allInCat.map((t) => t.exam)))];
    const speeds = ['All', ...Array.from(new Set(allInCat.map((t) => t.speed)))];

    if (!exams.includes(filterExam)) filterExam = 'All Exams';
    if (!speeds.includes(filterSpeed)) filterSpeed = 'All';

    const filtered = allInCat.filter((t) => {
      const okExam = filterExam === 'All Exams' || t.exam === filterExam;
      const okSpeed = filterSpeed === 'All' || t.speed === filterSpeed;
      return okExam && okSpeed;
    });

    const isPaid = hasPaidAccess(user);
    const heading = category === 'mangal' ? 'Mangal Steno' : 'Steno Tests';

    return `
      <div class="page-wrap">
        <div class="page-header-row">
          <h1 class="page-title">${heading}</h1>
          <div class="filter-bar">
            <label class="filter-group">
              <span>Select Exam</span>
              ${Icons.funnel}
              <select id="filter-exam">
                ${exams.map((ex) => `<option value="${esc(ex)}" ${filterExam === ex ? 'selected' : ''}>${esc(ex)}</option>`).join('')}
              </select>
            </label>
            <label class="filter-group">
              <span>Select Speed</span>
              ${Icons.speed}
              <select id="filter-speed">
                ${speeds.map((sp) => `<option value="${esc(sp)}" ${filterSpeed === sp ? 'selected' : ''}>${esc(sp)}</option>`).join('')}
              </select>
            </label>
          </div>
        </div>

        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>S.NO.</th>
                <th>DATE</th>
                <th>TEST LANGUAGE</th>
                <th>TEST NAME</th>
                <th>DICTATION SPEED</th>
                <th>TOTAL WORDS</th>
                <th>AUDIO DURATION</th>
                <th>TYPE DURATION</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0
        ? `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:24px;">No tests found for the selected filter.</td></tr>`
        : filtered
          .map((t, i) => {
            const myLatest = db.results.find((r) => r.userId === user.id && r.testId === t.id);
            const locked = !t.isFree && !isPaid;
            const words = StenoDiff.countWords(t.passage);
            let actionHtml = '';
            if (locked) {
              actionHtml = `<a href="#/pricing" class="btn btn-amber btn-sm">Unlock Plan</a>`;
            } else if (myLatest) {
              actionHtml = `
                            <div class="action-group">
                              <button class="btn btn-amber btn-sm" data-show-result="${myLatest.id}">${Icons.list} Answer Sheet</button>
                              <button class="btn btn-teal btn-sm" data-start-test="${t.id}">${Icons.play} Re-Start</button>
                            </div>
                          `;
            } else {
              actionHtml = `<button class="btn btn-green btn-sm" data-start-test="${t.id}">${Icons.play} Start Test</button>`;
            }
            return `
                          <tr>
                            <td>${i + 1}</td>
                            <td>${esc(t.date)}</td>
                            <td>${esc(t.language)}</td>
                            <td>${esc(t.name)} ${!t.isFree && locked ? '<span class="badge badge-amber" style="margin-left:6px;">Paid</span>' : ''}</td>
                            <td>${esc(t.speed)}</td>
                            <td>${words} Words</td>
                            <td>${t.audioDuration} Min.</td>
                            <td>${t.typeDuration} Mins</td>
                            <td>${actionHtml}</td>
                          </tr>
                        `;
          })
          .join('')
      }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ============================================================
  // LIVE STENO TEST PLAYER — 3-STEP EXAM FLOW (Matches Screenshots 2, 3, 4)
  // Step 1: Pre-Audio Instructions + Play Audio (strict 1-time play!)
  // Step 2: Audio Playing + Skip Audio & Start Typing + Animated Waveform
  // Step 3: Typing Section (Backspace ON/OFF + count, Navigation ON/OFF,
  //         Countdown Timer, Bold Orange Border Box, Full-width Submit)
  // ============================================================
  function getAudioLockKey(testId, userId) {
    return `jsc_audio_used_${userId || 'anon'}_${testId}`;
  }

  function renderTestPlayer(testId, user) {
    const t = Store.getDB().tests.find((x) => x.id === testId);
    if (!t) {
      return `<div class="page-wrap"><div class="panel-card" style="padding:30px;text-align:center;">Test not found. <a href="#/steno-tests">Back to Tests</a></div></div>`;
    }
    if (!t.isFree && !hasPaidAccess(user)) {
      return `<div class="page-wrap"><div class="panel-card" style="padding:30px;text-align:center;">
        <h2 style="color:#1f5fa8;">Paid Test Locked</h2>
        <p>इस टेस्ट को देने के लिए कृपया कोई एक्टिव प्लान चुनें।</p>
        <a href="#/pricing" class="btn btn-primary">View Pricing Plans</a>
      </div></div>`;
    }

    // If audio was already started/used in this attempt, jump straight to typing (1-time audio rule!)
    const lockKey = getAudioLockKey(t.id, user.id);
    if (examTestId !== testId) {
      examTestId = testId;
      examBackspaceCount = 0;
      examBackspaceOn = true;
      examNavOn = false;
      examPhase = sessionStorage.getItem(lockKey) === 'used' ? 'typing' : 'pre_audio';
    }

    const titleLine = `${esc(t.name)} (${esc(t.language)}-${esc(t.speed)})`;
    const kbdLabel = t.category === 'mangal' ? '[Mangal Keyboard]' : '[Kruti Dev Keyboard]';

    if (examPhase === 'pre_audio' || examPhase === 'playing') {
      return `
        <div class="exam-page-wrap">
          <div class="exam-top-row">
            <div class="exam-title-line">${titleLine}</div>
            <div id="exam-audio-clock" style="font-size:13.5px;color:#5b6978;"></div>
          </div>
          <div class="audio-stage">
            <h1 class="audio-inst-heading">-:Instructions:-</h1>
            <p class="audio-inst-line">Do not refresh your page while listening audio</p>
            <p class="audio-inst-line">You will be auto redirected to typing section after duration ends.</p>
            <div class="audio-btn-stack">
              <button type="button" class="btn-play-audio" id="btn-exam-play-audio" ${examPhase === 'playing' ? 'disabled' : ''}>
                ${Icons.audio} <span>${examPhase === 'playing' ? 'Playing Audio...' : 'Play Audio'}</span>
              </button>
              <button type="button" class="btn-skip-audio" id="btn-exam-skip-audio" style="display:${examPhase === 'playing' ? 'inline-flex' : 'none'};">
                ${Icons.play} <span>Skip Audio &amp; Start Typing.</span>
              </button>
            </div>
            <div class="wave-bars" id="exam-wave-bars" style="display:${examPhase === 'playing' ? 'inline-flex' : 'none'};" aria-label="Audio playing indicator">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div id="exam-audio-status" style="margin-top:12px;font-size:12.5px;color:#64748b;"></div>
          </div>
        </div>
      `;
    }

    // Step 3: Exact Typing Section
    const s = Store.getSettings();
    const defaultFontClass = t.category === 'mangal' ? 'font-mangal' : 'font-krutidev';
    return `
      <div class="exam-page-wrap">
        <div class="exam-top-row">
          <div class="exam-title-line">
            ${titleLine}
            <span class="exam-kbd-tag" id="exam-kbd-label">${kbdLabel}</span>
          </div>
          <div class="exam-controls-right">
            <span>Backspace: <strong id="exam-bs-count">${examBackspaceCount}</strong></span>
            <button type="button" class="exam-toggle-btn ${examBackspaceOn ? 'on' : ''}" id="btn-toggle-bs" aria-pressed="${examBackspaceOn}">
              <span class="knob"></span>
              <span class="lbl">${examBackspaceOn ? 'ON' : 'OFF'}</span>
            </button>
            <span class="exam-sep">|</span>
            <span>Navigation</span>
            <button type="button" class="exam-toggle-btn ${examNavOn ? 'on' : ''}" id="btn-toggle-nav" aria-pressed="${examNavOn}">
              <span class="knob"></span>
              <span class="lbl">${examNavOn ? 'ON' : 'OFF'}</span>
            </button>
            <span class="exam-sep">|</span>
            <span class="exam-timer-live" id="typing-timer">${Icons.clock} : <span id="timer-display">${String(t.typeDuration).padStart(2, '0')}:00</span></span>
          </div>
        </div>

        <div class="exam-textarea-frame">
          <textarea
            id="steno-typing-box"
            class="exam-textarea ${defaultFontClass}"
            spellcheck="false"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            autofocus
          ></textarea>
        </div>

        <button type="button" class="exam-submit-bar" id="btn-submit-test">Submit</button>

        <div class="exam-sub-helpers">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>Font:</span>
            <select id="typing-font-select" style="height:26px;border:1px solid #cbd5e1;border-radius:3px;font-size:12px;">
              <option value="unicode">Standard Hindi (Unicode)</option>
              <option value="mangal" ${t.category === 'mangal' ? 'selected' : ''}>Mangal</option>
              <option value="krutidev" ${t.category !== 'mangal' ? 'selected' : ''}>Kruti Dev 010</option>
            </select>
            <span id="live-word-count">Words: 0</span>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
            ${(s.altCodes || [])
              .slice(0, 7)
              .map(
                (ac) => `<button type="button" class="alt-chip" style="padding:1px 6px;font-size:11.5px;" data-insert-char="${esc(ac.label)}" title="${esc(ac.code)}">${esc(ac.label)}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  async function initTestPlayer(testId, user) {
    const t = Store.getDB().tests.find((x) => x.id === testId);
    if (!t) return;
    if (!t.isFree && !hasPaidAccess(user)) return;

    examBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    const lockKey = getAudioLockKey(t.id, user.id);

    const goToTyping = () => {
      stopTestSideEffects();
      sessionStorage.setItem(lockKey, 'used');
      examPhase = 'typing';
      render();
    };

    // STEP 1 & 2: ONE-TIME AUDIO PLAYBACK
    if (examPhase === 'pre_audio' || examPhase === 'playing') {
      const playBtn = document.getElementById('btn-exam-play-audio');
      const skipBtn = document.getElementById('btn-exam-skip-audio');
      const waveBars = document.getElementById('exam-wave-bars');
      const statusEl = document.getElementById('exam-audio-status');
      const clockEl = document.getElementById('exam-audio-clock');

      if (skipBtn) skipBtn.addEventListener('click', goToTyping);

      if (playBtn) {
        playBtn.addEventListener('click', async () => {
          if (sessionStorage.getItem(lockKey) === 'used') {
            toast('Audio can only be played once for this test.', 'info');
            goToTyping();
            return;
          }
          sessionStorage.setItem(lockKey, 'used');
          examPhase = 'playing';
          playBtn.disabled = true;
          playBtn.innerHTML = `${Icons.audio} <span>Playing Audio...</span>`;
          if (skipBtn) skipBtn.style.display = 'inline-flex';
          if (waveBars) waveBars.style.display = 'inline-flex';
          window.addEventListener('beforeunload', examBeforeUnload);

          let audioLeft = Math.max(30, Number(t.audioDuration || 6) * 60);
          if (clockEl) clockEl.textContent = `Audio Duration Left: ${String(Math.floor(audioLeft / 60)).padStart(2, '0')}:${String(audioLeft % 60).padStart(2, '0')}`;
          audioTimerHandle = setInterval(() => {
            audioLeft--;
            if (clockEl) clockEl.textContent = `Audio Duration Left: ${String(Math.floor(audioLeft / 60)).padStart(2, '0')}:${String(audioLeft % 60).padStart(2, '0')}`;
            if (audioLeft <= 0) goToTyping();
          }, 1000);

          let resolvedUrl = t.audioUrl || '';
          if (t.audioMediaId) {
            activeAudioUrl = await Store.getMediaUrl(t.audioMediaId);
            if (activeAudioUrl) resolvedUrl = activeAudioUrl;
          }

          if (resolvedUrl) {
            try {
              const audio = new Audio(resolvedUrl);
              activeAudioEl = audio;
              audio.addEventListener('ended', () => {
                if (statusEl) statusEl.textContent = 'Audio finished! Redirecting to typing section...';
                setTimeout(goToTyping, 600);
              });
              audio.addEventListener('error', () => {
                if (statusEl) statusEl.textContent = 'Audio file error — switching to Hindi Voice Dictation...';
                startTtsDictation(t, statusEl, goToTyping);
              });
              await audio.play();
              if (statusEl) statusEl.textContent = 'Listening dictation (1-time play only)...';
              return;
            } catch (err) {
              if (statusEl) statusEl.textContent = 'Switching to Hindi Voice Dictation...';
            }
          }

          startTtsDictation(t, statusEl, goToTyping);
        });
      }
      return;
    }

    // STEP 3: TYPING SECTION
    window.addEventListener('beforeunload', examBeforeUnload);
    const box = document.getElementById('steno-typing-box');
    const wc = document.getElementById('live-word-count');
    const bsCountEl = document.getElementById('exam-bs-count');
    const bsToggle = document.getElementById('btn-toggle-bs');
    const navToggle = document.getElementById('btn-toggle-nav');
    const fontSel = document.getElementById('typing-font-select');
    const kbdLabel = document.getElementById('exam-kbd-label');

    if (box) box.focus();

    let remaining = Math.max(60, Number(t.typeDuration || 45) * 60);
    const display = document.getElementById('timer-display');
    const updateClock = () => {
      const m = Math.floor(remaining / 60);
      const sec = remaining % 60;
      if (display) display.textContent = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    };
    updateClock();
    testTimerHandle = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(testTimerHandle);
        testTimerHandle = null;
        toast('Time is up! Auto-submitting your test...', 'info');
        submitTest(t, user);
        return;
      }
      updateClock();
    }, 1000);

    if (bsToggle) {
      bsToggle.addEventListener('click', () => {
        examBackspaceOn = !examBackspaceOn;
        bsToggle.classList.toggle('on', examBackspaceOn);
        bsToggle.setAttribute('aria-pressed', String(examBackspaceOn));
        bsToggle.querySelector('.lbl').textContent = examBackspaceOn ? 'ON' : 'OFF';
        if (box) box.focus();
      });
    }

    if (navToggle) {
      navToggle.addEventListener('click', () => {
        examNavOn = !examNavOn;
        navToggle.classList.toggle('on', examNavOn);
        navToggle.setAttribute('aria-pressed', String(examNavOn));
        navToggle.querySelector('.lbl').textContent = examNavOn ? 'ON' : 'OFF';
        if (box) box.focus();
      });
    }

    if (box) {
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace') {
          if (!examBackspaceOn) {
            e.preventDefault();
            return;
          }
          examBackspaceCount++;
          if (bsCountEl) bsCountEl.textContent = String(examBackspaceCount);
        }
        if (!examNavOn) {
          const navKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
          if (navKeys.includes(e.key)) e.preventDefault();
        }
      });

      box.addEventListener('mouseup', () => {
        if (!examNavOn) {
          const end = box.value.length;
          box.setSelectionRange(end, end);
        }
      });

      box.addEventListener('paste', (e) => e.preventDefault());

      box.addEventListener('input', () => {
        if (wc) wc.textContent = `Words: ${StenoDiff.countWords(box.value)}`;
      });
    }

    if (fontSel && box) {
      fontSel.addEventListener('change', (e) => {
        box.classList.remove('font-mangal', 'font-krutidev');
        if (e.target.value === 'mangal') {
          box.classList.add('font-mangal');
          if (kbdLabel) kbdLabel.textContent = '[Mangal Keyboard]';
        } else if (e.target.value === 'krutidev') {
          box.classList.add('font-krutidev');
          if (kbdLabel) kbdLabel.textContent = '[Kruti Dev Keyboard]';
        } else {
          if (kbdLabel) kbdLabel.textContent = '[Unicode Keyboard]';
        }
        box.focus();
      });
    }

    document.querySelectorAll('[data-insert-char]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const ch = chip.dataset.insertChar;
        const start = box.selectionStart;
        const end = box.selectionEnd;
        box.value = box.value.slice(0, start) + ch + box.value.slice(end);
        box.focus();
        box.selectionStart = box.selectionEnd = start + ch.length;
        box.dispatchEvent(new Event('input'));
      });
    });

    document.getElementById('btn-submit-test').addEventListener('click', () => {
      if (confirm('Submit test now and generate auto-checked Answer Sheet?')) {
        submitTest(t, user);
      }
    });
  }

  function startTtsDictation(t, statusEl, onDone) {
    if (!('speechSynthesis' in window)) {
      if (statusEl) statusEl.textContent = 'Voice unavailable — click Skip Audio & Start Typing.';
      return;
    }
    window.speechSynthesis.cancel();
    const chunks = t.passage.split(/([।.?!])/).reduce((acc, cur, idx, arr) => {
      if (idx % 2 === 0 && cur.trim()) acc.push(cur.trim() + (arr[idx + 1] || ''));
      return acc;
    }, []);
    let idx = 0;
    ttsActive = true;
    if (statusEl) statusEl.textContent = 'Listening voice dictation (1-time play only)...';
    const speakNext = () => {
      if (!ttsActive) return;
      if (idx >= chunks.length) {
        ttsActive = false;
        if (statusEl) statusEl.textContent = 'Audio finished! Redirecting to typing section...';
        setTimeout(onDone, 600);
        return;
      }
      const utt = new SpeechSynthesisUtterance(chunks[idx]);
      utt.lang = t.language === 'English' ? 'en-IN' : 'hi-IN';
      utt.rate = t.speed.includes('100') ? 0.92 : t.speed.includes('85') ? 0.84 : 0.76;
      utt.onend = () => {
        idx++;
        setTimeout(speakNext, 420);
      };
      utt.onerror = () => {
        ttsActive = false;
        if (statusEl) statusEl.textContent = 'Voice paused — click Skip Audio & Start Typing.';
      };
      window.speechSynthesis.speak(utt);
    };
    speakNext();
  }

  function diffOptions() {
    return { strictPunctuation: Store.getSettings().strictPunctuation !== false };
  }

  // Direct same-font checking: NEVER silently mutate or convert what the student typed!
  function isFontMismatch(masterText, typedText) {
    if (!masterText || !typedText) return false;
    const mDev = (masterText.match(/[\u0900-\u097F]/g) || []).length;
    const mLat = (masterText.match(/[A-Za-z]/g) || []).length;
    const tDev = (typedText.match(/[\u0900-\u097F]/g) || []).length;
    const tLat = (typedText.match(/[A-Za-z]/g) || []).length;
    return (mDev > mLat && tLat > tDev && tLat >= 3) || (mLat > mDev && tDev > tLat && tDev >= 3);
  }

  function isTextKrutiDev(text) {
    const s = String(text || '');
    const dev = (s.match(/[\u0900-\u097F]/g) || []).length;
    const lat = (s.match(/[A-Za-z]/g) || []).length;
    return lat > dev && lat >= 3;
  }

  function buildSummaryParagraphsHtml(ops) {
    const paras = [[]];
    for (const op of ops) {
      if (op.para && paras[paras.length - 1].length > 0) {
        paras.push([]);
      }
      if (op.type === 'correct') {
        paras[paras.length - 1].push(`<span class="as-word-ok">${esc(op.ref)}</span>`);
      } else if (op.type === 'wrong') {
        // Flush red-strikethrough + green-correct word (exact match to reference portal!)
        paras[paras.length - 1].push(
          `<span class="as-word-wrong" title="Typed: ${esc(op.hyp)} | Actual: ${esc(op.ref)}">${esc(op.hyp)}</span><span class="as-word-corr" title="Correct word">${esc(op.ref)}</span>`
        );
      } else if (op.type === 'omitted') {
        paras[paras.length - 1].push(
          `<span class="as-word-omitted" title="Omitted / Skipped word">${esc(op.ref)}</span>`
        );
      } else {
        paras[paras.length - 1].push(
          `<span class="as-word-extra" title="Extra word typed">${esc(op.hyp)}</span>`
        );
      }
    }
    return paras.map((p) => `<p>${p.join(' ')}</p>`).join('');
  }

  function renderAnswerSheetPage(resultId) {
    const db = Store.getDB();
    const s = Store.getSettings();
    const r = db.results.find((x) => x.id === resultId);
    if (!r) {
      return `<div class="page-wrap"><div class="panel-card" style="padding:30px;text-align:center;">Answer sheet not found. <a href="#/result">Back to Scorecard</a></div></div>`;
    }
    const t = db.tests.find((x) => x.id === r.testId);
    const owner = db.users.find((x) => x.id === r.userId) || Store.getSession();
    const rawTyped = r.typedText || '';
    const ev = t
      ? StenoDiff.evaluate(t.passage, rawTyped, diffOptions())
      : { totalWords: r.totalWords, totalTyped: r.totalTyped, incorrect: r.incorrect, marks: r.marks, ops: [], wrong: r.wrong || 0, omitted: r.omitted || 0, extra: r.extra || 0, correct: r.correct || 0 };
    const fontMismatch = t ? isFontMismatch(t.passage, rawTyped) : false;
    const useKrutiFont =
      (t && t.font === 'krutidev') ||
      (t && t.category === 'steno' && t.font !== 'unicode' && isTextKrutiDev(t.passage));
    const summaryFontClass = useKrutiFont ? 'font-krutidev' : 'font-mangal';
    const rank = Store.getRankForResult(r.id);
    const speedLabel = t ? `(${t.language}-${t.speed})` : '-';
    const durLabel = t ? `${t.typeDuration} Mins` : '-';
    const watermark = s.watermarkText || s.siteName;

    return `
      <div class="answersheet-wrap">
        <h1 class="as-brand-title">${esc(s.siteName)}</h1>

        <div class="as-meta-box">
          <div>Roll Number: ${esc(owner ? owner.rollNo : '-')}</div>
          <div>Student Name: ${esc(owner ? owner.name : '-')}</div>
          <div>Test Name: ${esc(r.testName)}</div>
          <div>Test Speed: ${esc(speedLabel)}</div>
          <div>Duration: ${esc(durLabel)}</div>
          <div>Submitted On: ${esc(r.timestamp || r.date)}</div>
        </div>

        <div class="as-pill-row">
          <div class="as-pill total">Total: ${ev.totalWords}</div>
          <div class="as-pill typed">Typed: ${ev.totalTyped}</div>
          <div class="as-pill incorrect">Incorrect: ${ev.incorrect}</div>
          <div class="as-pill marks">Marks: ${ev.marks.toFixed(2)}</div>
        </div>

        <h2 class="as-summary-heading">Summary:</h2>
        ${
          fontMismatch
            ? `<div style="background:#fff4e5;border:1px solid #f5b942;color:#7a4a00;border-radius:4px;padding:9px 14px;margin-bottom:10px;font-size:13px;">
                <strong>Font Mismatch:</strong> Aapne <strong>Kruti Dev 010</strong> mein type kiya hai, lekin is test ka Master Passage <strong>Unicode</strong> mein save hai. Exact same-font checking ke liye <strong>Admin Panel → Manage Tests → Edit</strong> mein Master Passage bhi <strong>Kruti Dev 010</strong> mein paste karein.
              </div>`
            : ''
        }
        <div class="as-summary-box">
          <div class="as-watermark" aria-hidden="true"><span>${esc(watermark)}</span></div>
          <div class="as-summary-text ${summaryFontClass}">
            ${t ? buildSummaryParagraphsHtml(ev.ops) : `<p>${esc(rawTyped || 'Test passage unavailable.')}</p>`}
          </div>
        </div>

        <div class="as-footer-bar no-print">
          <div class="as-formula-note">
            <strong>Formula:</strong> Marks = ((Total − Incorrect) ÷ Total) × 100 &nbsp;|&nbsp;
            Wrong: <strong>${ev.wrong}</strong>, Omitted: <strong>${ev.omitted}</strong>, Extra: <strong>${ev.extra}</strong> &nbsp;|&nbsp;
            Rank: <strong>#${rank}</strong> &nbsp;|&nbsp;
            Mode: <strong>${s.strictPunctuation !== false ? 'Strict (Comma / । / Matra)' : 'Relaxed'}</strong>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-teal btn-sm" id="btn-print-copy">Print / Save PDF</button>
            <button type="button" class="btn btn-amber btn-sm" id="btn-as-rank">${Icons.award} Merit List</button>
            <a href="#/result" class="btn btn-outline btn-sm">${Icons.back} Scorecard</a>
            <a href="#/home" class="btn btn-primary btn-sm">${Icons.home} Home</a>
          </div>
        </div>
      </div>
    `;
  }

  async function submitTest(test, user) {
    const box = document.getElementById('steno-typing-box');
    const typedText = box ? box.value.trim() : '';
    const ev = StenoDiff.evaluate(test.passage, typedText, diffOptions());
    const result = {
      id: Store.genId('r'),
      userId: user.id,
      testId: test.id,
      testName: test.name,
      date: Store.todayISO(),
      timestamp: Store.nowTimestamp(),
      totalWords: ev.totalWords,
      totalTyped: ev.totalTyped,
      correct: ev.correct,
      wrong: ev.wrong,
      omitted: ev.omitted,
      extra: ev.extra,
      incorrect: ev.incorrect,
      marks: ev.marks,
      typedText,
    };
    sessionStorage.removeItem(getAudioLockKey(test.id, user.id));
    examTestId = '';
    if (window.Cloud && window.Cloud.isActive()) {
      try {
        await window.Cloud.saveResult(result);
      } catch (err) {
        toast('Cloud save warning: ' + err.message, 'error');
      }
    } else {
      Store.getDB().results.unshift(result);
      Store.save();
    }
    stopTestSideEffects();
    toast('Test submitted & auto-checked successfully!', 'success');
    location.hash = `#/answer-sheet/${result.id}`;
  }

  // ============================================================
  // RESULT / SCORECARD (Matching Screenshot 3)
  // ============================================================
  function renderResultPage(user) {
    const db = Store.getDB();
    const myResults = db.results.filter((r) => r.userId === user.id);
    return `
      <div class="page-wrap">
        <div class="page-header-row">
          <h1 class="page-title">Scorecard</h1>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>S.NO.</th>
                <th>DATE</th>
                <th>TEST NAME</th>
                <th>TOTAL WORDS</th>
                <th>TOTAL TYPED</th>
                <th>INCORRECT</th>
                <th>MARK</th>
                <th>RANK</th>
                <th>ANSWER SHEET</th>
              </tr>
            </thead>
            <tbody>
              ${myResults.length === 0
        ? `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:24px;">No test attempts yet. Go to <a href="#/steno-tests">Steno Tests</a> to start your first test!</td></tr>`
        : myResults
          .map(
            (r, i) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td>${esc(formatDateDisplay(r.date))}</td>
                        <td>${esc(r.testName)}</td>
                        <td>${r.totalWords}</td>
                        <td>${r.totalTyped}</td>
                        <td>${r.incorrect}</td>
                        <td><strong>${r.marks}</strong></td>
                        <td>${Store.getRankForResult(r.id)}</td>
                        <td>
                          <div class="action-group">
                            <button class="btn btn-teal btn-sm" data-show-result="${r.id}">${Icons.list} Show</button>
                            <button class="btn btn-amber btn-sm" data-compare-result="${r.id}">${Icons.compare} Compare</button>
                          </div>
                        </td>
                      </tr>`
          )
          .join('')
      }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openAnswerSheetModal(resultId) {
    location.hash = `#/answer-sheet/${resultId}`;
  }

  function openMeritModal(resultId) {
    const db = Store.getDB();
    const r = db.results.find((x) => x.id === resultId);
    if (!r) return;
    const leaderboard = Store.getTestLeaderboard(r.testId).slice(0, 20);
    showModal({
      title: `Rank-wise Merit List — ${r.testName}`,
      size: 'wide',
      body: `
        <div class="table-scroll">
          <table class="data-table" style="min-width:480px;">
            <thead><tr><th>Rank</th><th>Roll No.</th><th>Name</th><th>Total</th><th>Typed</th><th>Incorrect</th><th>Marks</th></tr></thead>
            <tbody>
              ${leaderboard
          .map(
            (row) => `<tr style="${row.id === r.id ? 'background:#eef6ff;font-weight:600;' : ''}">
                    <td>#${row.rank}</td><td>${esc(row.rollNo)}</td><td>${esc(row.userName)}</td><td>${row.totalWords}</td><td>${row.totalTyped}</td><td>${row.incorrect}</td><td>${Number(row.marks).toFixed(2)}</td>
                  </tr>`
          )
          .join('')}
            </tbody>
          </table>
        </div>
      `,
      footer: `<button class="btn btn-primary" data-close-modal>Close</button>`,
    });
  }

  function openCompareModal(resultId) {
    const db = Store.getDB();
    const r = db.results.find((x) => x.id === resultId);
    if (!r) return;
    const t = db.tests.find((x) => x.id === r.testId);
    if (!t) {
      toast('Original test passage not found.', 'error');
      return;
    }
    const ev = StenoDiff.evaluate(t.passage, r.typedText || '', diffOptions());
    const useKrutiFont =
      (t.font === 'krutidev') ||
      (t.category === 'steno' && t.font !== 'unicode' && isTextKrutiDev(t.passage));
    showModal({
      title: `Copy Checking Breakdown — ${r.testName}`,
      size: 'wide',
      body: `
        <div class="as-pill-row" style="margin:0 0 14px;">
          <div class="as-pill total">Total: ${ev.totalWords}</div>
          <div class="as-pill typed">Typed: ${ev.totalTyped}</div>
          <div class="as-pill incorrect">Incorrect: ${ev.incorrect}</div>
          <div class="as-pill marks">Marks: ${ev.marks.toFixed(2)}</div>
        </div>
        <div class="stat-grid">
          <div class="stat-box ok"><div class="lbl">Correct</div><div class="val">${ev.correct}</div></div>
          <div class="stat-box bad"><div class="lbl">Wrong Word</div><div class="val">${ev.wrong}</div></div>
          <div class="stat-box warn"><div class="lbl">Omitted</div><div class="val">${ev.omitted}</div></div>
          <div class="stat-box"><div class="lbl">Extra Typed</div><div class="val">${ev.extra}</div></div>
        </div>
        <div class="as-legend-mini">
          <span><span class="as-word-wrong">गलत शब्द</span> = Aapka Galat / Extra Shabd</span>
          <span><span class="as-word-corr">सही शब्द</span> = Asli Sahi Shabd</span>
          <span><span class="as-word-omitted">छूटा शब्द</span> = Omitted (Skipped)</span>
        </div>
        <div class="as-summary-box" style="max-height:360px;overflow-y:auto;">
          <div class="as-summary-text ${useKrutiFont ? 'font-krutidev' : 'font-mangal'}">${buildSummaryParagraphsHtml(ev.ops)}</div>
        </div>
        <div style="margin-top:10px;font-size:12px;color:#526171;">
          <strong>Formula:</strong> Marks = ((${ev.totalWords} − ${ev.incorrect}) ÷ ${ev.totalWords}) × 100 = <strong>${ev.marks.toFixed(2)}</strong>
        </div>
      `,
      footer: `
        <button class="btn btn-teal" id="modal-open-full-as">Open Full Answer Sheet</button>
        <button class="btn btn-primary" data-close-modal>Done</button>
      `,
    });
    const fullBtn = document.getElementById('modal-open-full-as');
    if (fullBtn) {
      fullBtn.addEventListener('click', () => {
        closeModal();
        location.hash = `#/answer-sheet/${resultId}`;
      });
    }
  }

  // ============================================================
  // PRICING PAGE (Matching Screenshot 4)
  // ============================================================
  function renderPricing() {
    const plans = Store.getDB().plans.filter((p) => p.active !== false);
    return `
      <div class="page-wrap">
        <div class="pricing-header">
          <h1>OUR PRICING</h1>
          <p>Select any one plan from below and start learning.</p>
        </div>
        <div class="pricing-grid">
          ${plans
        .map(
          (p) => `
            <div class="pricing-card">
              <div class="pricing-icon-box"></div>
              <h3 class="pricing-plan-name">${esc(p.name)}</h3>
              <div class="pricing-price-row">
                <span class="pricing-price">Rs. ${p.price}</span>
                <span class="pricing-duration">/ ${p.durationDays} ${p.durationDays === 1 ? 'Day' : 'Days'}</span>
              </div>
              <div class="pricing-strike-row">
                <span class="pricing-strike">Rs. ${p.originalPrice} / ${p.durationDays} days</span>
                ${p.discountLabel ? `<span class="pricing-off-badge">${esc(p.discountLabel)}</span>` : ''}
              </div>
              <div class="pricing-divider"></div>
              <ul class="pricing-features">
                ${(p.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}
              </ul>
              <button class="pricing-buy-btn" data-buy-plan="${p.id}">BUY NOW</button>
            </div>`
        )
        .join('')}
        </div>
      </div>
    `;
  }

  function openBuyModal(planId, user) {
    const p = Store.getDB().plans.find((x) => x.id === planId);
    if (!p) return;
    const s = Store.getSettings();
    const rzpActive = window.Cloud && window.Cloud.isActive() && window.Cloud.isRazorpayReady();
    const waHref = `https://wa.me/91${(s.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${s.siteName}, I want to activate plan: ${p.name} (Rs. ${p.price} / ${p.durationDays} days). My Roll No: ${user.rollNo}`)}`;
    showModal({
      title: `Purchase Plan — ${p.name}`,
      size: 'narrow',
      body: `
        <div style="background:#f3f8ff;border:1px solid #d5e5f7;border-radius:5px;padding:12px 14px;margin-bottom:14px;">
          <div style="font-size:18px;font-weight:700;color:#1e62b5;">Rs. ${p.price} <small style="font-weight:400;color:#64748b;">/ ${p.durationDays} Days</small></div>
          ${
            rzpActive
              ? `<button type="button" class="btn btn-primary" id="btn-pay-razorpay" style="width:100%;margin-top:10px;height:40px;font-weight:600;">Pay Online via Razorpay (UPI / Card / NetBanking)</button>
                 <div style="text-align:center;font-size:11.5px;color:#1e7a34;margin-top:6px;">Instant auto-activation after payment!</div>`
              : `<div style="margin-top:6px;font-size:12px;color:#64748b;">Instant online checkout activates once Supabase + Razorpay keys are connected in Admin Panel.</div>`
          }
        </div>
        <div style="background:#fafafa;border:1px solid #e2e8f0;border-radius:5px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;">
          <div><strong>Manual UPI ID:</strong> <code>${esc(s.upiId)}</code>
            <button type="button" class="btn btn-outline btn-sm" id="btn-copy-upi" style="margin-left:6px;padding:2px 7px;">${Icons.copy} Copy</button>
          </div>
          <div style="margin-top:4px;"><strong>Phone / WhatsApp:</strong> ${esc(s.phone)} | <strong>Email:</strong> ${esc(s.email)}</div>
          ${s.qrImageUrl ? `<img src="${esc(s.qrImageUrl)}" alt="Payment QR" style="display:block;max-width:170px;margin:10px auto 0;border-radius:6px;border:1px solid #ddd;" />` : ''}
        </div>
        <p style="font-size:12px;color:#475569;margin:0 0 10px;">${esc(s.paymentNote)}</p>
        <form id="buy-tx-form">
          <div class="form-field">
            <label>Or Submit Manual UTR / Transaction Number</label>
            <input name="txNumber" required placeholder="e.g. 429812345678" />
          </div>
          <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-teal" style="flex:1;">${Icons.check} Submit UTR Request</button>
            <a href="${esc(waHref)}" target="_blank" rel="noopener" class="btn btn-green">${Icons.whatsapp} WhatsApp</a>
          </div>
        </form>
      `,
      footer: `<button class="btn btn-outline" data-close-modal>Cancel</button>`,
    });

    const rzpBtn = document.getElementById('btn-pay-razorpay');
    if (rzpBtn) {
      rzpBtn.addEventListener('click', () => {
        rzpBtn.disabled = true;
        rzpBtn.textContent = 'Opening Razorpay...';
        window.Cloud.payWithRazorpay(
          p,
          user,
          (res) => {
            closeModal();
            toast(`Payment successful! Plan active till ${res.validUpto}`, 'success');
            location.hash = '#/profile';
            render();
          },
          (errMsg) => {
            rzpBtn.disabled = false;
            rzpBtn.textContent = 'Pay Online via Razorpay (UPI / Card / NetBanking)';
            toast(errMsg, 'error');
          }
        );
      });
    }

    const copyBtn = document.getElementById('btn-copy-upi');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(s.upiId);
        toast('UPI ID copied!', 'success');
      });
    }

    document.getElementById('buy-tx-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const txNumber = String(fd.get('txNumber')).trim();
      const txObj = {
        id: Store.genId('on'),
        userId: user.id,
        planId: p.id,
        timestamp: Store.nowTimestamp(),
        planName: `${p.name} (${p.durationDays} Days)`,
        amount: p.price,
        txNumber,
        status: 'Pending',
        validUpto: '-',
      };
      if (window.Cloud && window.Cloud.isActive()) {
        try {
          await window.Cloud.submitManualTx(txObj);
          await window.Cloud.loadAuthenticatedData(user.id);
        } catch (err) {
          toast('Failed submitting UTR: ' + err.message, 'error');
          return;
        }
      } else {
        Store.getDB().onlineTransactions.push(txObj);
        Store.save();
      }
      closeModal();
      toast('Payment request submitted! Track status in your Profile.', 'success');
      location.hash = '#/profile';
    });
  }

  // ============================================================
  // PROFILE PAGE (Matching Screenshot 6)
  // ============================================================
  function renderProfile(user) {
    const db = Store.getDB();
    const onTx = db.onlineTransactions.filter((t) => t.userId === user.id);
    const offTx = db.offlineTransactions.filter((t) => t.userId === user.id);
    return `
      <div class="page-wrap">
        <div class="page-header-row">
          <h1 class="page-title">Profile</h1>
        </div>
        <div class="profile-card">
          <div class="profile-top-strip">
            <button type="button" class="btn btn-teal" id="btn-change-pwd">Change Password</button>
            <div class="profile-roll">Your Roll Number: ${esc(user.rollNo)}</div>
          </div>
          <div class="profile-hero">
            <div class="profile-avatar-lg">
              ${Icons.user}
              <span class="profile-status-dot"></span>
            </div>
            <h2>${esc(user.name)}</h2>
            <div class="pmobile">${esc(user.mobile)}</div>
            <div class="ptype">Account Type: ${esc(user.accountType)}.${user.stenoExpiry && user.stenoExpiry !== '0000-00-00' ? ` (Valid Upto: ${esc(user.stenoExpiry)})` : ''}</div>
          </div>

          <div class="tx-section">
            <h3>Online Transaction:</h3>
            <div class="grid-table-wrap">
              <table class="grid-table">
                <thead>
                  <tr>
                    <th>S.No.</th>
                    <th>Timestamp</th>
                    <th>Plan Name</th>
                    <th>Amount Paid</th>
                    <th>Transaction Number</th>
                    <th>Transaction Status</th>
                    <th>Valid Upto</th>
                  </tr>
                </thead>
                <tbody>
                  ${onTx
        .slice()
        .reverse()
        .map(
          (tx, i) => `
                    <tr>
                      <td>${i + 1}</td>
                      <td>${esc(tx.timestamp)}</td>
                      <td>${esc(tx.planName)}</td>
                      <td>Rs. ${esc(tx.amount)}</td>
                      <td>${esc(tx.txNumber)}</td>
                      <td>${esc(tx.status)}</td>
                      <td>${esc(tx.validUpto || '-')}</td>
                    </tr>`
        )
        .join('')}
                </tbody>
              </table>
            </div>

            <h3>Offline Transaction:</h3>
            <div class="grid-table-wrap">
              <table class="grid-table">
                <thead>
                  <tr>
                    <th>S.No.</th>
                    <th>Timestamp</th>
                    <th>Steno Expiry Date</th>
                    <th>Type Expiry Date</th>
                    <th>Transaction Number</th>
                    <th>Remark</th>
                  </tr>
                </thead>
                <tbody>
                  ${offTx
        .map(
          (tx, i) => `
                    <tr>
                      <td>${i + 1}</td>
                      <td>${esc(tx.timestamp)}</td>
                      <td>${esc(tx.stenoExpiry)}</td>
                      <td>${esc(tx.typeExpiry || '0000-00-00')}</td>
                      <td>${esc(tx.txNumber || '')}</td>
                      <td>${esc(tx.remark || '')}</td>
                    </tr>`
        )
        .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function openChangePasswordModal(user) {
    showModal({
      title: 'Change Password',
      size: 'narrow',
      body: `
        <form id="change-pwd-form" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field"><label>Current Password</label><input type="password" name="oldPwd" required /></div>
          <div class="form-field"><label>New Password</label><input type="password" name="newPwd" required minlength="4" /></div>
          <div class="form-field"><label>Confirm New Password</label><input type="password" name="confirmPwd" required minlength="4" /></div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-submit-pwd">${Icons.check} Update Password</button>
      `,
    });
    document.getElementById('btn-submit-pwd').addEventListener('click', async () => {
      const form = document.getElementById('change-pwd-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      if (fd.get('newPwd') !== fd.get('confirmPwd')) {
        toast('New passwords do not match!', 'error');
        return;
      }
      const res = window.Cloud && window.Cloud.isActive()
        ? await window.Cloud.changePassword(fd.get('newPwd'))
        : await Store.changePassword(user.id, fd.get('oldPwd'), fd.get('newPwd'));
      if (!res.ok) toast(res.message, 'error');
      else {
        closeModal();
        toast('Password updated successfully!', 'success');
      }
    });
  }

  // ============================================================
  // MAIN RENDER LOOP
  // ============================================================
  function render() {
    stopTestSideEffects();
    const app = document.getElementById('app');
    const route = currentRoute();
    const user = Store.getSession();

    // Unauthenticated routes
    if (!user) {
      if (route === '/register') {
        app.innerHTML = renderRegister();
        bindRegisterEvents();
      } else if (route === '/forgot') {
        app.innerHTML = renderForgot();
      } else {
        if (route !== '/login') location.hash = '#/login';
        app.innerHTML = renderLogin();
        bindLoginEvents();
      }
      return;
    }

    // Authenticated routes
    if (route === '/login' || route === '/register' || route === '/forgot') {
      location.hash = '#/home';
      return;
    }

    let bodyHtml = '';
    if (route === '/home') bodyHtml = renderDashboard();
    else if (route === '/steno-tests') bodyHtml = renderTestList('steno', user);
    else if (route === '/mangal-steno') bodyHtml = renderTestList('mangal', user);
    else if (route.startsWith('/test/')) bodyHtml = renderTestPlayer(route.slice(6), user);
    else if (route.startsWith('/answer-sheet/')) bodyHtml = renderAnswerSheetPage(route.slice(14));
    else if (route === '/result') bodyHtml = renderResultPage(user);
    else if (route === '/pricing') bodyHtml = renderPricing();
    else if (route === '/profile') bodyHtml = renderProfile(user);
    else if (route === '/admin') {
      if (user.role !== 'admin') {
        toast('Admin access required!', 'error');
        location.hash = '#/home';
        return;
      }
      bodyHtml = window.AdminUI.render();
    } else {
      bodyHtml = renderDashboard();
    }

    app.innerHTML = renderNavbar(user, route) + `<main>${bodyHtml}</main>`;
    bindShellEvents(user);

    if (route === '/steno-tests' || route === '/mangal-steno') bindTestListEvents();
    if (route.startsWith('/test/')) initTestPlayer(route.slice(6), user);
    if (route.startsWith('/answer-sheet/')) {
      const rid = route.slice(14);
      const printBtn = document.getElementById('btn-print-copy');
      if (printBtn) printBtn.addEventListener('click', () => window.print());
      const rankBtn = document.getElementById('btn-as-rank');
      if (rankBtn) rankBtn.addEventListener('click', () => openMeritModal(rid));
    }
    if (route === '/result') bindResultEvents();
    if (route === '/pricing') bindPricingEvents(user);
    if (route === '/profile') bindProfileEvents(user);
    if (route === '/admin' && user.role === 'admin') window.AdminUI.bindEvents();
  }

  function bindLoginEvents() {
    const toggle = document.getElementById('toggle-pwd');
    const pwdInput = document.getElementById('login-password');
    toggle.addEventListener('click', () => {
      const show = pwdInput.type === 'password';
      pwdInput.type = show ? 'text' : 'password';
      toggle.innerHTML = show ? Icons.eyeOff : Icons.eye;
    });

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const remember = fd.get('remember') === 'on';
      const res = window.Cloud && window.Cloud.isActive()
        ? await window.Cloud.login(fd.get('mobile'), fd.get('password'))
        : await Store.login(fd.get('mobile'), fd.get('password'), remember);
      if (!res.ok) {
        document.getElementById('auth-err').innerHTML = `<div class="auth-error">${esc(res.message)}</div>`;
      } else {
        Store.startSessionMeta(remember);
        idleWarned = false;
        toast(`Welcome, ${res.user.name}!`, 'success');
        location.hash = '#/home';
        render();
      }
    });
  }

  function bindRegisterEvents() {
    const termsLink = document.getElementById('open-terms-link');
    termsLink.addEventListener('click', (e) => {
      e.preventDefault();
      showModal({
        title: 'Terms & Conditions',
        size: 'narrow',
        body: `<div style="white-space:pre-line;line-height:1.7;font-size:13.5px;">${esc(Store.getSettings().termsText)}</div>`,
        footer: `<button class="btn btn-primary" data-close-modal>OK</button>`,
      });
    });

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        email: fd.get('email'),
        mobile: fd.get('mobile'),
        name: fd.get('name'),
        password: fd.get('password'),
      };
      const res = window.Cloud && window.Cloud.isActive()
        ? await window.Cloud.register(payload)
        : await Store.register(payload);
      if (!res.ok) {
        document.getElementById('auth-err').innerHTML = `<div class="auth-error">${esc(res.message)}</div>`;
      } else {
        Store.startSessionMeta(false);
        idleWarned = false;
        toast(`Account created! Your Roll No: ${res.user.rollNo}`, 'success');
        location.hash = '#/home';
        render();
      }
    });
  }

  function bindShellEvents(user) {
    const mobileBtn = document.getElementById('mobile-menu-toggle');
    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => {
        mobileNavOpen = !mobileNavOpen;
        document.getElementById('topbar-nav').classList.toggle('open', mobileNavOpen);
      });
    }
    const trigger = document.getElementById('profile-menu-btn');
    if (trigger) {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdownOpen = !dropdownOpen;
        render();
      });
    }
    document.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        dropdownOpen = false;
        mobileNavOpen = false;
        location.hash = b.dataset.nav;
      });
    });
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        dropdownOpen = false;
        mobileNavOpen = false;
        if (window.Cloud && window.Cloud.isActive()) await window.Cloud.logout();
        Store.clearSession();
        toast('Logged out.', 'info');
        location.hash = '#/login';
        render();
      });
    }
  }

  function bindTestListEvents() {
    const fe = document.getElementById('filter-exam');
    const fs = document.getElementById('filter-speed');
    if (fe) fe.addEventListener('change', () => { filterExam = fe.value; render(); });
    if (fs) fs.addEventListener('change', () => { filterSpeed = fs.value; render(); });
    document.querySelectorAll('[data-start-test]').forEach((b) => {
      b.addEventListener('click', () => {
        const tid = b.dataset.startTest;
        const u = Store.getSession();
        sessionStorage.removeItem(getAudioLockKey(tid, u ? u.id : 'anon'));
        examTestId = '';
        location.hash = `#/test/${tid}`;
      });
    });
    document.querySelectorAll('[data-show-result]').forEach((b) => {
      b.addEventListener('click', () => openAnswerSheetModal(b.dataset.showResult));
    });
  }

  function bindResultEvents() {
    document.querySelectorAll('[data-show-result]').forEach((b) => {
      b.addEventListener('click', () => openAnswerSheetModal(b.dataset.showResult));
    });
    document.querySelectorAll('[data-compare-result]').forEach((b) => {
      b.addEventListener('click', () => openCompareModal(b.dataset.compareResult));
    });
  }

  function bindPricingEvents(user) {
    document.querySelectorAll('[data-buy-plan]').forEach((b) => {
      b.addEventListener('click', () => openBuyModal(b.dataset.buyPlan, user));
    });
  }

  function bindProfileEvents(user) {
    const btn = document.getElementById('btn-change-pwd');
    if (btn) btn.addEventListener('click', () => openChangePasswordModal(user));
  }

  async function forceAutoLogout(reason) {
    stopTestSideEffects();
    if (window.Cloud && window.Cloud.isActive()) {
      try { await window.Cloud.logout(); } catch (_) {}
    }
    Store.clearSession();
    dropdownOpen = false;
    mobileNavOpen = false;
    idleWarned = false;
    toast(reason || 'Session expired — please login again.', 'error');
    location.hash = '#/login';
    render();
  }

  function startSessionSecurityWatcher() {
    const onActivity = () => {
      const now = Date.now();
      // Throttle localStorage writes to once every 15 seconds
      if (now - lastTouchTs < 15000) return;
      lastTouchTs = now;
      if (Store.getSessionMeta()) {
        Store.touchSessionActivity();
        idleWarned = false;
      }
    };
    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => {
      window.addEventListener(ev, onActivity, { passive: true });
    });

    if (sessionWatchHandle) clearInterval(sessionWatchHandle);
    sessionWatchHandle = setInterval(() => {
      const meta = Store.getSessionMeta();
      if (!meta) return;
      // Don't interrupt student while dictation audio is actively playing
      if (currentRoute().startsWith('/test/') && examPhase === 'playing') {
        Store.touchSessionActivity();
        return;
      }
      const s = Store.getSettings();
      const idleMins = Number(s.idleTimeoutMinutes ?? 30);
      const now = Date.now();
      if (idleMins > 1 && !idleWarned && now - meta.lastActiveAt > (idleMins - 1) * 60 * 1000) {
        idleWarned = true;
        toast('Security notice: Inactive session will auto-logout in 1 minute.', 'info');
      }
      const check = Store.isSessionExpired();
      if (check && check.expired) {
        forceAutoLogout(check.reason);
      }
    }, 15000);
  }

  async function boot() {
    await Store.init();
    if (window.Cloud) {
      const cloudRes = await window.Cloud.init();
      if (cloudRes.connected) {
        console.info('Connected to Supabase Cloud Mode.');
      } else if (cloudRes.error) {
        console.warn('Cloud fallback:', cloudRes.error);
      }
    }
    // Check if an existing session expired while tab/browser was closed
    const exp = Store.isSessionExpired();
    if (exp && exp.expired) {
      if (window.Cloud && window.Cloud.isActive()) {
        try { await window.Cloud.logout(); } catch (_) {}
      }
      Store.clearSession();
      toast(exp.reason, 'info');
    } else if (window.Cloud && window.Cloud.isActive() && window.Cloud.getUser() && !Store.getSessionMeta()) {
      Store.startSessionMeta(false);
    }
    await refreshLogoAndTitle();
    startSessionSecurityWatcher();

    document.addEventListener('click', (e) => {
      if (dropdownOpen && !e.target.closest('.profile-menu-wrap')) {
        dropdownOpen = false;
        const dd = document.getElementById('profile-dropdown');
        if (dd) dd.remove();
      }
    });

    window.addEventListener('hashchange', () => {
      dropdownOpen = false;
      mobileNavOpen = false;
      render();
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', boot);

  return {
    esc,
    toast,
    showModal,
    closeModal,
    render,
    refreshLogoAndTitle,
    openAnswerSheetModal,
    openCompareModal,
  };
})();
