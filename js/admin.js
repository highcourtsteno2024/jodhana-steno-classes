// Admin Panel Module for Jodhana Steno Classes
window.AdminUI = (function () {
  let activeTab = 'overview';

  function esc(s) {
    return window.App.esc(s);
  }

  function render() {
    const db = Store.getDB();
    const pendingTx = db.onlineTransactions.filter((t) => t.status === 'Pending').length;
    return `
      <div class="page-wrap">
        <div class="page-header-row">
          <h1 class="page-title">Admin Panel — ${esc(db.settings.siteName)}</h1>
          <a href="#/home" class="btn btn-outline">${Icons.back} Back to Portal</a>
        </div>
        <div class="admin-layout">
          <aside class="admin-sidebar">
            <div class="admin-sidebar-head">${Icons.shield} Management Menu</div>
            ${tabBtn('overview', Icons.award, 'Overview')}
            ${tabBtn('settings', Icons.settings, 'Site Settings')}
            ${tabBtn('guidelines', Icons.doc, 'Dashboard Rules')}
            ${tabBtn('tests', Icons.audio, 'Manage Tests')}
            ${tabBtn('plans', Icons.pricing, 'Pricing Plans')}
            ${tabBtn('students', Icons.users, `Students & Payments${pendingTx ? ` (${pendingTx})` : ''}`)}
            ${tabBtn('results', Icons.result, 'Results & Backup')}
            ${tabBtn('cloud', Icons.wallet, 'Cloud & Razorpay')}
          </aside>
          <section class="admin-content" id="admin-tab-body">
            ${renderTabContent()}
          </section>
        </div>
      </div>
    `;
  }

  function tabBtn(id, icon, label) {
    return `<button class="admin-tab-btn ${activeTab === id ? 'active' : ''}" data-admin-tab="${id}">${icon} <span>${label}</span></button>`;
  }

  function renderTabContent() {
    switch (activeTab) {
      case 'overview': return renderOverview();
      case 'settings': return renderSettings();
      case 'guidelines': return renderGuidelines();
      case 'tests': return renderTests();
      case 'plans': return renderPlans();
      case 'students': return renderStudents();
      case 'results': return renderResults();
      case 'cloud': return renderCloudTab();
      default: return renderOverview();
    }
  }

  function renderOverview() {
    const db = Store.getDB();
    const stenoCount = db.tests.filter((t) => t.category === 'steno').length;
    const mangalCount = db.tests.filter((t) => t.category === 'mangal').length;
    const pendingCount = db.onlineTransactions.filter((t) => t.status === 'Pending').length;
    const studentCount = db.users.filter((u) => u.role !== 'admin').length;
    return `
      <h2 style="margin:0 0 14px;font-size:18px;color:#1f5fa8;">Portal Overview</h2>
      <div class="stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
        <div class="stat-box"><div class="lbl">Students</div><div class="val">${studentCount}</div></div>
        <div class="stat-box"><div class="lbl">Steno Tests</div><div class="val">${stenoCount}</div></div>
        <div class="stat-box"><div class="lbl">Mangal Tests</div><div class="val">${mangalCount}</div></div>
        <div class="stat-box ok"><div class="lbl">Total Attempts</div><div class="val">${db.results.length}</div></div>
        <div class="stat-box warn"><div class="lbl">Pending Payments</div><div class="val">${pendingCount}</div></div>
        <div class="stat-box"><div class="lbl">Pricing Plans</div><div class="val">${db.plans.length}</div></div>
      </div>
      <div style="background:#f5f9ff;border:1px solid #d7e6f7;border-radius:5px;padding:14px 16px;margin-top:16px;">
        <h3 style="margin:0 0 8px;font-size:15px;color:#1f5fa8;">Quick Edit Shortcuts</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" data-jump-tab="settings">${Icons.settings} Edit Site Name / Contact / Logo</button>
          <button class="btn btn-teal" data-jump-tab="guidelines">${Icons.doc} Edit Hindi Instructions</button>
          <button class="btn btn-green" data-jump-tab="tests">${Icons.plus} Add New Dictation Test</button>
          <button class="btn btn-amber" data-jump-tab="plans">${Icons.pricing} Edit Pricing Plans</button>
        </div>
        <p style="margin:12px 0 0;font-size:12.5px;color:#516171;">
          <strong>Note:</strong> सभी बदलाव तुरंत इस ब्राउज़र में सेव होते हैं। डेटा का बैकअप लेने या दूसरे कंप्यूटर पर ले जाने के लिए <em>Results &amp; Backup</em> टैब से <strong>Export Backup (JSON)</strong> का उपयोग करें।
        </p>
      </div>
    `;
  }

  function renderSettings() {
    const s = Store.getSettings();
    return `
      <h2 style="margin:0 0 14px;font-size:18px;color:#1f5fa8;">Site Settings & Contact Info</h2>
      <form id="admin-settings-form" class="form-grid">
        <div class="form-field">
          <label>Site Name (Navbar & Title)</label>
          <input name="siteName" value="${esc(s.siteName)}" required />
        </div>
        <div class="form-field">
          <label>Roll Number Prefix (e.g. JSC_)</label>
          <input name="rollPrefix" value="${esc(s.rollPrefix)}" required />
        </div>
        <div class="form-field">
          <label>Login Title — Primary (Blue)</label>
          <input name="brandPrimary" value="${esc(s.brandPrimary)}" required />
        </div>
        <div class="form-field">
          <label>Login Title — Secondary (Grey)</label>
          <input name="brandSecondary" value="${esc(s.brandSecondary)}" required />
        </div>
        <div class="form-field full">
          <label>Tagline (Login/Register Left Panel)</label>
          <input name="tagline" value="${esc(s.tagline)}" />
        </div>
        <div class="form-field">
          <label>Phone / WhatsApp Number</label>
          <input name="phone" value="${esc(s.phone)}" required />
        </div>
        <div class="form-field">
          <label>Email ID (Gmail)</label>
          <input name="email" type="email" value="${esc(s.email)}" required />
        </div>
        <div class="form-field">
          <label>WhatsApp Link</label>
          <input name="whatsapp" value="${esc(s.whatsapp)}" placeholder="https://wa.me/919799867629" />
        </div>
        <div class="form-field">
          <label>Telegram Channel Link</label>
          <input name="telegram" value="${esc(s.telegram)}" placeholder="https://t.me/yourchannel" />
        </div>
        <div class="form-field">
          <label>YouTube Channel Link</label>
          <input name="youtube" value="${esc(s.youtube)}" placeholder="https://youtube.com/@yourchannel" />
        </div>
        <div class="form-field">
          <label>UPI ID (for Buy Now Modal)</label>
          <input name="upiId" value="${esc(s.upiId)}" placeholder="9799867629@ybl" />
        </div>
        <div class="form-field">
          <label>Payment QR Image URL (optional)</label>
          <input name="qrImageUrl" value="${esc(s.qrImageUrl || '')}" placeholder="https://..." />
        </div>
        <div class="form-field">
          <label>Upload Custom Logo (PNG/JPG/SVG)</label>
          <input type="file" id="admin-logo-file" accept="image/*" />
          <small style="color:#64748b;">Current logo stays saved if unchanged.</small>
        </div>
        <div class="form-field">
          <label>Copy Sheet Watermark Text</label>
          <input name="watermarkText" value="${esc(s.watermarkText || s.siteName)}" placeholder="Jodhana Steno Classes" />
        </div>
        <div class="form-field">
          <label>Copy Checking Punctuation Rule</label>
          <select name="strictPunctuation">
            <option value="true" ${s.strictPunctuation !== false ? 'selected' : ''}>Strict (Check Comma, ।, Matras & Anusvara — Exact Match)</option>
            <option value="false" ${s.strictPunctuation === false ? 'selected' : ''}>Relaxed (Ignore Punctuation Marks)</option>
          </select>
        </div>
        <div class="form-field">
          <label>Auto-Logout Idle Timeout (Minutes)</label>
          <input type="number" name="idleTimeoutMinutes" min="5" max="480" value="${Number(s.idleTimeoutMinutes ?? 30)}" required />
        </div>
        <div class="form-field">
          <label>Max Session Duration (Minutes, e.g. 120 = 2 hrs)</label>
          <input type="number" name="maxSessionMinutes" min="15" max="720" value="${Number(s.maxSessionMinutes ?? 120)}" required />
        </div>
        <div class="form-field full">
          <label>Payment Instructions (Buy Now Modal)</label>
          <textarea name="paymentNote" rows="2">${esc(s.paymentNote)}</textarea>
        </div>
        <div class="form-field full">
          <label>Login Page Contact Note</label>
          <input name="contactNote" value="${esc(s.contactNote)}" />
        </div>
        <div class="form-field full">
          <label>Terms & Conditions (Register Modal)</label>
          <textarea name="termsText" rows="4">${esc(s.termsText)}</textarea>
        </div>
        <div class="form-field full" style="flex-direction:row;justify-content:flex-end;gap:10px;margin-top:6px;">
          <button type="button" class="btn btn-outline" id="btn-reset-logo">Reset Default Logo</button>
          <button type="submit" class="btn btn-primary">${Icons.check} Save Site Settings</button>
        </div>
      </form>
    `;
  }

  function renderGuidelines() {
    const s = Store.getSettings();
    return `
      <h2 style="margin:0 0 14px;font-size:18px;color:#1f5fa8;">Dashboard Hindi Instructions / Guidelines</h2>
      <div class="form-field" style="margin-bottom:16px;">
        <label>Main Heading (Underlined on Dashboard)</label>
        <input id="gl-heading-input" value="${esc(s.guidelinesHeading)}" />
      </div>
      <div id="gl-list-editor">
        ${s.guidelines
        .map(
          (g, i) => `
          <div class="guideline-edit-row" data-gl-idx="${i}">
            <span style="min-width:26px;font-weight:600;color:#64748b;padding-top:8px;">${i + 1}.</span>
            <textarea class="gl-item-text">${esc(g)}</textarea>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <button type="button" class="btn btn-outline btn-sm" data-gl-move="up" data-idx="${i}" title="Move Up">${Icons.up}</button>
              <button type="button" class="btn btn-outline btn-sm" data-gl-move="down" data-idx="${i}" title="Move Down">${Icons.down}</button>
              <button type="button" class="btn btn-danger btn-sm" data-gl-del="${i}" title="Delete">${Icons.trash}</button>
            </div>
          </div>`
        )
        .join('')}
      </div>
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:14px;">
        <button type="button" class="btn btn-green" id="btn-gl-add">${Icons.plus} Add New Line</button>
        <button type="button" class="btn btn-primary" id="btn-gl-save">${Icons.check} Save Dashboard Rules</button>
      </div>
    `;
  }

  function renderTests() {
    const tests = Store.getDB().tests;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:18px;color:#1f5fa8;">Manage Tests (Steno & Mangal)</h2>
        <button class="btn btn-green" id="btn-add-test">${Icons.plus} Add New Test</button>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Category</th>
              <th>Date</th>
              <th>Test Name</th>
              <th>Exam / Speed</th>
              <th>Words</th>
              <th>Audio</th>
              <th>Access</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${tests
        .map(
          (t, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><span class="badge ${t.category === 'mangal' ? 'badge-amber' : 'badge-blue'}">${t.category === 'mangal' ? 'Mangal' : 'Steno'}</span></td>
                <td>${esc(t.date)}</td>
                <td><strong>${esc(t.name)}</strong></td>
                <td>${esc(t.exam)} • ${esc(t.speed)}</td>
                <td>${StenoDiff.countWords(t.passage)}</td>
                <td>${t.audioMediaId ? '<span class="badge badge-green">MP3 Saved</span>' : t.audioUrl ? '<span class="badge badge-blue">Audio URL</span>' : '<span class="badge badge-amber">TTS Voice</span>'}</td>
                <td>${t.isFree ? '<span class="badge badge-green">Free</span>' : '<span class="badge badge-red">Paid</span>'}</td>
                <td>
                  <div class="action-group">
                    <button class="btn btn-teal btn-sm" data-edit-test="${t.id}">${Icons.edit} Edit</button>
                    <button class="btn btn-danger btn-sm" data-del-test="${t.id}">${Icons.trash}</button>
                  </div>
                </td>
              </tr>`
        )
        .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function openTestModal(testId) {
    const existing = testId ? Store.getDB().tests.find((t) => t.id === testId) : null;
    const t = existing || {
      id: '',
      category: 'steno',
      exam: 'Legal',
      date: Store.todayISO(),
      language: 'Hindi',
      name: '',
      speed: '70WPM',
      audioDuration: 6,
      typeDuration: 45,
      audioUrl: '',
      audioMediaId: '',
      isFree: true,
      passage: '',
    };
    const body = `
      <form id="admin-test-form" class="form-grid">
        <input type="hidden" name="id" value="${esc(t.id)}" />
        <div class="form-field">
          <label>Category</label>
          <select name="category">
            <option value="steno" ${t.category === 'steno' ? 'selected' : ''}>Steno Tests</option>
            <option value="mangal" ${t.category === 'mangal' ? 'selected' : ''}>Mangal Steno</option>
          </select>
        </div>
        <div class="form-field">
          <label>Test Date</label>
          <input type="date" name="date" value="${esc(t.date)}" required />
        </div>
        <div class="form-field full">
          <label>Test Name</label>
          <input name="name" value="${esc(t.name)}" placeholder="e.g. Sunday Special Test 70 wpm Legal" required />
        </div>
        <div class="form-field">
          <label>Exam Category</label>
          <input name="exam" value="${esc(t.exam)}" list="exam-list" required />
          <datalist id="exam-list">
            <option value="Legal"></option>
            <option value="General"></option>
            <option value="High Court"></option>
            <option value="RSMSSB"></option>
            <option value="SSC"></option>
          </datalist>
        </div>
        <div class="form-field">
          <label>Language</label>
          <select name="language">
            <option value="Hindi" ${t.language === 'Hindi' ? 'selected' : ''}>Hindi</option>
            <option value="English" ${t.language === 'English' ? 'selected' : ''}>English</option>
          </select>
        </div>
        <div class="form-field">
          <label>Dictation Speed</label>
          <input name="speed" value="${esc(t.speed)}" placeholder="70WPM" required />
        </div>
        <div class="form-field">
          <label>Access Type</label>
          <select name="isFree">
            <option value="true" ${t.isFree ? 'selected' : ''}>Free (All Users)</option>
            <option value="false" ${!t.isFree ? 'selected' : ''}>Paid (Active Plan / Admin)</option>
          </select>
        </div>
        <div class="form-field">
          <label>Audio Duration (Minutes)</label>
          <input type="number" name="audioDuration" min="1" max="60" value="${t.audioDuration}" required />
        </div>
        <div class="form-field">
          <label>Type Duration (Minutes)</label>
          <input type="number" name="typeDuration" min="1" max="180" value="${t.typeDuration}" required />
        </div>
        <div class="form-field">
          <label>Upload Dictation Audio (MP3/WAV/OGG)</label>
          <input type="file" id="test-audio-file" accept="audio/*" />
          ${t.audioMediaId ? '<small style="color:#1e7a34;">Saved audio attached. Upload new file to replace.</small>' : '<small style="color:#64748b;">Optional — if empty, built-in Hindi Voice reads passage!</small>'}
        </div>
        <div class="form-field">
          <label>OR External Audio URL (optional)</label>
          <input name="audioUrl" value="${esc(t.audioUrl || '')}" placeholder="https://.../dictation.mp3" />
        </div>
        <div class="form-field full">
          <label>Master Dictation Passage (Paste in SAME font students will type: <strong>Kruti Dev 010</strong> for Steno Tests, <strong>Mangal/Unicode</strong> for Mangal Steno) — <span id="passage-wc">${StenoDiff.countWords(t.passage)} Words</span>
            <select id="admin-passage-font" style="margin-left:10px;height:26px;font-size:12px;">
              <option value="krutidev" ${t.category === 'steno' ? 'selected' : ''}>Preview: Kruti Dev 010</option>
              <option value="mangal" ${t.category === 'mangal' ? 'selected' : ''}>Preview: Mangal / Unicode</option>
            </select>
          </label>
          <textarea name="passage" id="test-passage-input" rows="7" required style="font-size:18px;line-height:1.7;${t.category === 'steno' ? "font-family:'Kruti Dev 010','DevLys 010',sans-serif;" : "font-family:Mangal,'Noto Sans Devanagari',sans-serif;"}" placeholder="यहाँ डिक्टेशन का शुद्ध मूल गद्यांश उसी फॉन्ट में पेस्ट करें जिसमें छात्र टाइप करेंगे...">${esc(t.passage)}</textarea>
        </div>
      </form>
    `;
    window.App.showModal({
      title: existing ? 'Edit Test' : 'Add New Steno Test',
      size: 'wide',
      body,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-save-test-modal">${Icons.check} Save Test</button>
      `,
    });

    const passEl = document.getElementById('test-passage-input');
    const wcEl = document.getElementById('passage-wc');
    const pFontEl = document.getElementById('admin-passage-font');
    if (pFontEl) {
      pFontEl.addEventListener('change', () => {
        passEl.style.fontFamily =
          pFontEl.value === 'krutidev'
            ? "'Kruti Dev 010', 'DevLys 010', sans-serif"
            : "Mangal, 'Noto Sans Devanagari', sans-serif";
      });
    }
    passEl.addEventListener('input', () => {
      wcEl.textContent = `${StenoDiff.countWords(passEl.value)} Words`;
    });

    document.getElementById('btn-save-test-modal').addEventListener('click', async () => {
      const form = document.getElementById('admin-test-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const id = fd.get('id') || Store.genId('t');
      const fileInput = document.getElementById('test-audio-file');
      let audioMediaId = existing ? existing.audioMediaId || '' : '';

      if (fileInput.files && fileInput.files[0]) {
        const mediaKey = `audio_${id}`;
        try {
          if (window.Cloud && window.Cloud.isActive()) {
            const ext = (fileInput.files[0].name.split('.').pop() || 'mp3');
            const pubUrl = await window.Cloud.uploadFile('steno-audio', `${id}.${ext}`, fileInput.files[0]);
            form.querySelector('[name="audioUrl"]').value = pubUrl;
            audioMediaId = '';
          } else {
            await Store.saveMedia(mediaKey, fileInput.files[0]);
            audioMediaId = mediaKey;
          }
        } catch (err) {
          window.App.toast('Audio upload failed: ' + err.message, 'error');
        }
      }

      const item = {
        id,
        category: fd.get('category'),
        exam: String(fd.get('exam')).trim(),
        date: fd.get('date'),
        language: fd.get('language'),
        name: String(fd.get('name')).trim(),
        speed: String(fd.get('speed')).trim(),
        audioDuration: Number(fd.get('audioDuration')) || 6,
        typeDuration: Number(fd.get('typeDuration')) || 45,
        audioUrl: form.querySelector('[name="audioUrl"]').value.trim(),
        audioMediaId,
        isFree: fd.get('isFree') === 'true',
        passage: String(fd.get('passage')).trim(),
      };

      const tests = Store.getDB().tests;
      const idx = tests.findIndex((x) => x.id === id);
      if (idx >= 0) tests[idx] = item;
      else tests.unshift(item);
      Store.save();
      if (window.Cloud && window.Cloud.isActive()) {
        try { await window.Cloud.saveTest(item); } catch (err) { window.App.toast('Cloud test save failed: ' + err.message, 'error'); }
      }
      window.App.closeModal();
      window.App.toast(existing ? 'Test updated!' : 'New test added!', 'success');
      rerenderBody();
    });
  }

  function renderPlans() {
    const plans = Store.getDB().plans;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:18px;color:#1f5fa8;">Manage Pricing Plans</h2>
        <button class="btn btn-green" id="btn-add-plan">${Icons.plus} Add New Plan</button>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Plan Name</th>
              <th>Price</th>
              <th>Original</th>
              <th>Days</th>
              <th>Discount Badge</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${plans
        .map(
          (p, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><strong>${esc(p.name)}</strong></td>
                <td>Rs. ${p.price}</td>
                <td>Rs. ${p.originalPrice}</td>
                <td>${p.durationDays} Days</td>
                <td>${p.discountLabel ? `<span class="badge badge-green">${esc(p.discountLabel)}</span>` : '-'}</td>
                <td>${p.active !== false ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-red">Hidden</span>'}</td>
                <td>
                  <div class="action-group">
                    <button class="btn btn-teal btn-sm" data-edit-plan="${p.id}">${Icons.edit} Edit</button>
                    <button class="btn btn-danger btn-sm" data-del-plan="${p.id}">${Icons.trash}</button>
                  </div>
                </td>
              </tr>`
        )
        .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function openPlanModal(planId) {
    const existing = planId ? Store.getDB().plans.find((p) => p.id === planId) : null;
    const p = existing || {
      id: '',
      name: 'Hindi Steno Test Series',
      price: 299,
      originalPrice: 399,
      durationDays: 30,
      discountLabel: '25% OFF',
      features: ['Paid Hindi Steno Tests', 'Answer Sheet', 'Rank wise Merit List'],
      active: true,
    };
    const body = `
      <form id="admin-plan-form" class="form-grid">
        <input type="hidden" name="id" value="${esc(p.id)}" />
        <div class="form-field full">
          <label>Plan Name</label>
          <input name="name" value="${esc(p.name)}" required />
        </div>
        <div class="form-field">
          <label>Selling Price (Rs.)</label>
          <input type="number" name="price" min="0" value="${p.price}" required />
        </div>
        <div class="form-field">
          <label>Original / MRP Price (Rs.)</label>
          <input type="number" name="originalPrice" min="0" value="${p.originalPrice}" required />
        </div>
        <div class="form-field">
          <label>Validity Duration (Days)</label>
          <input type="number" name="durationDays" min="1" value="${p.durationDays}" required />
        </div>
        <div class="form-field">
          <label>Discount Badge Text (optional, e.g. 20% OFF)</label>
          <input name="discountLabel" value="${esc(p.discountLabel || '')}" />
        </div>
        <div class="form-field full">
          <label>Features (one per line)</label>
          <textarea name="features" rows="5">${esc((p.features || []).join('\n'))}</textarea>
        </div>
        <div class="form-field">
          <label>Visibility</label>
          <select name="active">
            <option value="true" ${p.active !== false ? 'selected' : ''}>Active (Visible)</option>
            <option value="false" ${p.active === false ? 'selected' : ''}>Hidden</option>
          </select>
        </div>
      </form>
    `;
    window.App.showModal({
      title: existing ? 'Edit Pricing Plan' : 'Add Pricing Plan',
      body,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-save-plan-modal">${Icons.check} Save Plan</button>
      `,
    });

    document.getElementById('btn-save-plan-modal').addEventListener('click', () => {
      const form = document.getElementById('admin-plan-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const id = fd.get('id') || Store.genId('p');
      const price = Number(fd.get('price'));
      const originalPrice = Number(fd.get('originalPrice'));
      let discountLabel = String(fd.get('discountLabel')).trim();
      const item = {
        id,
        name: String(fd.get('name')).trim(),
        price,
        originalPrice,
        durationDays: Number(fd.get('durationDays')) || 30,
        discountLabel,
        features: String(fd.get('features'))
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        active: fd.get('active') === 'true',
      };
      const plans = Store.getDB().plans;
      const idx = plans.findIndex((x) => x.id === id);
      if (idx >= 0) plans[idx] = item;
      else plans.push(item);
      Store.save();
      if (window.Cloud && window.Cloud.isActive()) {
        window.Cloud.savePlan(item, idx >= 0 ? idx : plans.length).catch((err) => window.App.toast('Cloud plan sync failed: ' + err.message, 'error'));
      }
      window.App.closeModal();
      window.App.toast('Pricing plan saved!', 'success');
      rerenderBody();
    });
  }

  function renderStudents() {
    const db = Store.getDB();
    const pending = db.onlineTransactions;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:18px;color:#1f5fa8;">Students &amp; Transactions</h2>
        <button class="btn btn-green" id="btn-add-student">${Icons.plus} Add Student</button>
      </div>

      <h3 style="font-size:15px;color:#2e3b4a;margin:10px 0 8px;">Online Payment Requests</h3>
      <div class="table-scroll" style="margin-bottom:22px;">
        <table class="data-table">
          <thead>
            <tr><th>Timestamp</th><th>Student</th><th>Plan</th><th>Amount</th><th>UTR / Tx No.</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            ${pending.length === 0
        ? '<tr><td colspan="7" style="text-align:center;color:#64748b;">No online payment requests yet.</td></tr>'
        : pending
          .slice()
          .reverse()
          .map((tx) => {
            const u = db.users.find((x) => x.id === tx.userId);
            return `
                        <tr>
                          <td>${esc(tx.timestamp)}</td>
                          <td>${u ? `${esc(u.name)} (${esc(u.mobile)})` : '-'}</td>
                          <td>${esc(tx.planName)}</td>
                          <td>Rs. ${esc(tx.amount)}</td>
                          <td>${esc(tx.txNumber)}</td>
                          <td><span class="badge ${tx.status === 'Approved' ? 'badge-green' : tx.status === 'Rejected' ? 'badge-red' : 'badge-amber'}">${esc(tx.status)}</span></td>
                          <td>
                            ${tx.status === 'Pending'
                ? `<div class="action-group">
                                     <button class="btn btn-green btn-sm" data-approve-tx="${tx.id}">Approve</button>
                                     <button class="btn btn-danger btn-sm" data-reject-tx="${tx.id}">Reject</button>
                                     <button class="btn btn-teal btn-sm" data-edit-tx="${tx.id}">${Icons.edit} Edit</button>
                                   </div>`
                : `<div class="action-group" style="flex-wrap:wrap;">
                                     <span style="white-space:nowrap;">${esc(tx.validUpto || '-')}</span>
                                     <button class="btn btn-teal btn-sm" data-edit-tx="${tx.id}">${Icons.edit} Edit</button>
                                   </div>`
              }
                          </td>
                        </tr>`;
          })
          .join('')
      }
          </tbody>
        </table>
      </div>

      <h3 style="font-size:15px;color:#2e3b4a;margin:10px 0 8px;">Registered Students (${db.users.length})</h3>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>Roll No.</th><th>Name</th><th>Mobile</th><th>Email</th><th>Account Type</th><th>Steno Expiry</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${db.users
        .map(
          (u) => `
              <tr>
                <td><strong>${esc(u.rollNo)}</strong></td>
                <td>${esc(u.name)}</td>
                <td>${esc(u.mobile)}</td>
                <td>${esc(u.email)}</td>
                <td><span class="badge ${u.role === 'admin' ? 'badge-blue' : u.accountType === 'Paid' ? 'badge-green' : 'badge-amber'}">${esc(u.accountType)}</span></td>
                <td>${esc(u.stenoExpiry || '-')}</td>
                <td>
                  <div class="action-group">
                    <button class="btn btn-teal btn-sm" data-grant-off="${u.id}">+ Offline Tx</button>
                    <button class="btn btn-outline btn-sm" data-edit-user="${u.id}">${Icons.edit} Edit</button>
                  </div>
                </td>
              </tr>`
        )
        .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function openEditOnlineTxModal(txId) {
    const db = Store.getDB();
    const tx = db.onlineTransactions.find((x) => x.id === txId);
    if (!tx) return;
    const u = db.users.find((x) => x.id === tx.userId);
    const currentDate = tx.validUpto && tx.validUpto !== '-' ? tx.validUpto : Store.addDaysISO(Store.todayISO(), 30);
    window.App.showModal({
      title: `Edit Payment Validity — ${u ? u.name : tx.txNumber}`,
      size: 'narrow',
      body: `
        <form id="edit-on-tx-form" class="form-grid" style="grid-template-columns:1fr;">
          <div style="background:#f5f9ff;border:1px solid #d7e6f7;border-radius:4px;padding:8px 12px;font-size:12.5px;">
            <div><strong>Plan:</strong> ${esc(tx.planName)} (Rs. ${esc(tx.amount)})</div>
            <div><strong>UTR / Tx No.:</strong> ${esc(tx.txNumber)}</div>
          </div>
          <div class="form-field">
            <label>Status</label>
            <select name="status" id="edit-tx-status">
              <option value="Approved" ${tx.status === 'Approved' ? 'selected' : ''}>Approved</option>
              <option value="Pending" ${tx.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Rejected" ${tx.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
            </select>
          </div>
          <div class="form-field">
            <label>Valid Upto Date</label>
            <input type="date" name="validUpto" id="edit-tx-date" value="${esc(currentDate)}" />
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              <button type="button" class="btn btn-outline btn-sm" data-add-days="30">+30 Days</button>
              <button type="button" class="btn btn-outline btn-sm" data-add-days="60">+60 Days</button>
              <button type="button" class="btn btn-outline btn-sm" data-add-days="90">+90 Days</button>
              <button type="button" class="btn btn-outline btn-sm" data-add-days="365">+1 Year</button>
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:#3b4958;cursor:pointer;">
            <input type="checkbox" name="syncProfile" checked />
            <span>Also update student's Steno Expiry &amp; Account Type</span>
          </label>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-save-on-tx">${Icons.check} Update Validity</button>
      `,
    });

    const dateInput = document.getElementById('edit-tx-date');
    document.querySelectorAll('[data-add-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const base = dateInput.value || Store.todayISO();
        dateInput.value = Store.addDaysISO(base, Number(btn.dataset.addDays));
      });
    });

    document.getElementById('btn-save-on-tx').addEventListener('click', async () => {
      const fd = new FormData(document.getElementById('edit-on-tx-form'));
      const newStatus = fd.get('status');
      const newValidUpto = newStatus === 'Approved' ? (fd.get('validUpto') || Store.todayISO()) : '-';
      const syncProfile = fd.get('syncProfile') === 'on';

      tx.status = newStatus;
      tx.validUpto = newValidUpto;

      if (syncProfile && u && u.role !== 'admin') {
        if (newStatus === 'Approved') {
          u.stenoExpiry = newValidUpto;
          u.accountType = 'Paid';
        } else if (newStatus === 'Rejected') {
          u.accountType = 'Demo';
        }
      }

      Store.save();
      if (window.Cloud && window.Cloud.isActive()) {
        try {
          await window.Cloud.updateOnlineTxStatus(
            tx.id,
            newStatus,
            newValidUpto,
            syncProfile && u ? u.id : null,
            syncProfile && u ? u.accountType : null
          );
        } catch (err) {
          window.App.toast('Cloud update warning: ' + err.message, 'error');
        }
      }
      window.App.closeModal();
      window.App.toast('Payment validity updated!', 'success');
      rerenderBody();
    });
  }

  function openOfflineTxModal(userId) {
    const u = Store.getDB().users.find((x) => x.id === userId);
    if (!u) return;
    const defaultExpiry = Store.addDaysISO(Store.todayISO(), 30);
    window.App.showModal({
      title: `Add Offline Transaction — ${u.name}`,
      size: 'narrow',
      body: `
        <form id="offline-tx-form" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field">
            <label>Steno Expiry Date</label>
            <input type="date" name="stenoExpiry" value="${defaultExpiry}" required />
          </div>
          <div class="form-field">
            <label>Typing Expiry Date (optional)</label>
            <input type="date" name="typeExpiry" value="" />
          </div>
          <div class="form-field">
            <label>Transaction Number / Receipt No.</label>
            <input name="txNumber" placeholder="e.g. CASH-105 / UPI-8891" />
          </div>
          <div class="form-field">
            <label>Remark</label>
            <input name="remark" placeholder="e.g. Paid offline at Jodhpur center" />
          </div>
          <div class="form-field">
            <label>Update Account Type</label>
            <select name="accountType">
              <option value="Paid" selected>Paid</option>
              <option value="Demo">Demo</option>
            </select>
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-save-off-tx">${Icons.check} Save Transaction</button>
      `,
    });
    document.getElementById('btn-save-off-tx').addEventListener('click', () => {
      const fd = new FormData(document.getElementById('offline-tx-form'));
      const stenoExpiry = fd.get('stenoExpiry');
      const typeExpiry = fd.get('typeExpiry') || '0000-00-00';
      const db = Store.getDB();
      const offTx = {
        id: Store.genId('off'),
        userId: u.id,
        timestamp: Store.nowTimestamp(),
        stenoExpiry,
        typeExpiry,
        txNumber: String(fd.get('txNumber') || '').trim(),
        remark: String(fd.get('remark') || '').trim(),
      };
      db.offlineTransactions.unshift(offTx);
      u.stenoExpiry = stenoExpiry;
      u.typeExpiry = typeExpiry;
      if (u.role !== 'admin') u.accountType = fd.get('accountType');
      Store.save();
      if (window.Cloud && window.Cloud.isActive()) {
        window.Cloud.addOfflineTx(offTx, u).catch((err) => window.App.toast('Cloud offline tx error: ' + err.message, 'error'));
      }
      window.App.closeModal();
      window.App.toast('Offline transaction added & plan extended!', 'success');
      rerenderBody();
    });
  }

  function openUserModal(userId) {
    const existing = userId ? Store.getDB().users.find((x) => x.id === userId) : null;
    const u = existing || {
      id: '',
      name: '',
      mobile: '',
      email: '',
      role: 'student',
      accountType: 'Paid',
      stenoExpiry: Store.addDaysISO(Store.todayISO(), 30),
    };
    window.App.showModal({
      title: existing ? `Edit User — ${u.rollNo}` : 'Add New Student',
      size: 'narrow',
      body: `
        <form id="admin-user-form" class="form-grid" style="grid-template-columns:1fr;">
          <div class="form-field"><label>Full Name</label><input name="name" value="${esc(u.name)}" required /></div>
          <div class="form-field"><label>Mobile Number</label><input name="mobile" value="${esc(u.mobile)}" required /></div>
          <div class="form-field"><label>Email</label><input name="email" type="email" value="${esc(u.email)}" required /></div>
          <div class="form-field">
            <label>Account Type</label>
            <select name="accountType">
              <option value="Demo" ${u.accountType === 'Demo' ? 'selected' : ''}>Demo</option>
              <option value="Paid" ${u.accountType === 'Paid' ? 'selected' : ''}>Paid</option>
              <option value="Admin" ${u.accountType === 'Admin' ? 'selected' : ''}>Admin</option>
            </select>
          </div>
          <div class="form-field">
            <label>Steno Expiry Date</label>
            <input type="date" name="stenoExpiry" value="${esc(u.stenoExpiry || '')}" />
          </div>
          <div class="form-field">
            <label>${existing ? 'New Password (leave blank to keep unchanged)' : 'Initial Password'}</label>
            <input type="password" name="password" placeholder="${existing ? 'Optional reset' : 'Min 4 chars'}" ${existing ? '' : 'required'} />
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="btn-save-user-modal">${Icons.check} Save User</button>
      `,
    });
    document.getElementById('btn-save-user-modal').addEventListener('click', async () => {
      const form = document.getElementById('admin-user-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const db = Store.getDB();
      const accountType = fd.get('accountType');
      const role = accountType === 'Admin' ? 'admin' : 'student';
      const pwd = String(fd.get('password') || '');
      if (existing) {
        existing.name = String(fd.get('name')).trim();
        existing.mobile = String(fd.get('mobile')).trim();
        existing.email = String(fd.get('email')).trim();
        existing.accountType = accountType;
        existing.role = role;
        existing.stenoExpiry = fd.get('stenoExpiry') || existing.stenoExpiry;
        if (pwd.length >= 4) existing.passwordHash = await Store.hashPassword(pwd);
        if (window.Cloud && window.Cloud.isActive()) {
          window.Cloud.updateProfileAdmin(existing).catch(() => {});
        }
      } else {
        const cleanMobile = String(fd.get('mobile')).replace(/\D/g, '');
        if (db.users.some((x) => x.mobile === cleanMobile)) {
          window.App.toast('Mobile number already exists!', 'error');
          return;
        }
        const prefix = db.settings.rollPrefix || 'JSC_';
        db.users.push({
          id: Store.genId('u'),
          rollNo: `${prefix}${db.nextRollNum++}`,
          name: String(fd.get('name')).trim(),
          mobile: cleanMobile,
          email: String(fd.get('email')).trim(),
          passwordHash: await Store.hashPassword(pwd),
          role,
          accountType,
          stenoExpiry: fd.get('stenoExpiry') || Store.addDaysISO(Store.todayISO(), 30),
          typeExpiry: '0000-00-00',
          createdAt: Store.nowTimestamp(),
        });
      }
      Store.save();
      window.App.closeModal();
      window.App.toast('User saved!', 'success');
      rerenderBody();
    });
  }

  function renderCloudTab() {
    const c = window.AppConfig ? window.AppConfig.getEffective() : { supabaseUrl: '', supabaseAnonKey: '', razorpayKeyId: '', isCloudConfigured: false, isRazorpayConfigured: false };
    const cloudLive = window.Cloud && window.Cloud.isActive();
    return `
      <h2 style="margin:0 0 12px;font-size:18px;color:#1f5fa8;">Supabase + Razorpay Setup</h2>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
        <span class="badge ${cloudLive ? 'badge-green' : 'badge-amber'}" style="font-size:12.5px;padding:5px 12px;">
          Database: ${cloudLive ? 'Supabase Connected (Live Cloud)' : 'Local Mode (Browser Storage)'}
        </span>
        <span class="badge ${c.isRazorpayConfigured ? 'badge-green' : 'badge-amber'}" style="font-size:12.5px;padding:5px 12px;">
          Razorpay: ${c.isRazorpayConfigured ? 'Key Configured' : 'Not Configured (Manual UPI Active)'}
        </span>
      </div>

      <form id="cloud-cfg-form" class="form-grid" style="background:#f8fbff;border:1px solid #d9e7f6;border-radius:5px;padding:16px;">
        <div class="form-field full">
          <label>Supabase Project URL (<code>SUPABASE_URL</code>)</label>
          <input name="SUPABASE_URL" value="${esc(c.supabaseUrl)}" placeholder="https://xxxxxxxxxxxx.supabase.co" />
        </div>
        <div class="form-field full">
          <label>Supabase Public Anon Key (<code>SUPABASE_ANON_KEY</code>)</label>
          <input name="SUPABASE_ANON_KEY" value="${esc(c.supabaseAnonKey)}" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..." />
        </div>
        <div class="form-field full">
          <label>Razorpay Public Key ID (<code>RAZORPAY_KEY_ID</code> — NEVER paste Key Secret here!)</label>
          <input name="RAZORPAY_KEY_ID" value="${esc(c.razorpayKeyId)}" placeholder="rzp_test_xxxxxxxxxx  or  rzp_live_xxxxxxxxxx" />
        </div>
        <div class="form-field full" style="flex-direction:row;justify-content:flex-end;flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-outline" id="btn-test-supabase">Test Connection</button>
          <button type="button" class="btn btn-danger" id="btn-clear-cloud">Switch to Local Mode</button>
          <button type="submit" class="btn btn-primary">${Icons.check} Save &amp; Reload</button>
        </div>
      </form>

      <div style="margin-top:18px;background:#fffdf0;border:1px solid #eee0a8;border-radius:5px;padding:14px 16px;font-size:13px;line-height:1.65;">
        <h3 style="margin:0 0 8px;font-size:15px;color:#5a4610;">5-Step Live Setup Checklist (Full guide: <code>SUPABASE_RAZORPAY_SETUP.md</code>)</h3>
        <ol style="margin:0;padding-left:18px;">
          <li><strong>Supabase</strong> (free account) banayein aur Project URL + Anon Key upar paste karein.</li>
          <li>Supabase Dashboard → <strong>SQL Editor</strong> mein <code>supabase/schema.sql</code> poora paste karke <strong>Run</strong> karein.</li>
          <li>Site par apne email <code>Highcourtsteno2024@gmail.com</code> se Sign Up karein aur SQL mein apna <code>role = 'admin'</code> set karein.</li>
          <li><strong>Razorpay</strong> Edge Functions deploy karein (<code>create-razorpay-order</code> &amp; <code>verify-razorpay-payment</code>) aur secrets set karein (<code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>).</li>
          <li>Sabhi students ke live use ke liye poora folder <strong>Netlify / Vercel / Hostinger</strong> par upload karein (aur <code>js/config.js</code> mein bhi keys daal dein!).</li>
        </ol>
      </div>
    `;
  }

  function renderResults() {
    const db = Store.getDB();
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:18px;color:#1f5fa8;">All Results &amp; Data Backup</h2>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-teal btn-sm" id="btn-export-csv">${Icons.download} Export Results CSV</button>
          <button class="btn btn-primary btn-sm" id="btn-export-json">${Icons.download} Backup JSON</button>
          <label class="btn btn-green btn-sm" style="cursor:pointer;">
            ${Icons.upload} Restore JSON
            <input type="file" id="input-import-json" accept="application/json,.json" hidden />
          </label>
          <button class="btn btn-danger btn-sm" id="btn-reset-demo">Reset Demo Data</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>#</th><th>Date</th><th>Student</th><th>Test Name</th><th>Typed / Total</th><th>Incorrect</th><th>Marks</th><th>Rank</th><th>Action</th></tr>
          </thead>
          <tbody>
            ${db.results.length === 0
        ? '<tr><td colspan="9" style="text-align:center;color:#64748b;">No attempts yet.</td></tr>'
        : db.results
          .map((r, i) => {
            const u = db.users.find((x) => x.id === r.userId);
            return `
                        <tr>
                          <td>${i + 1}</td>
                          <td>${esc(r.date)}</td>
                          <td>${u ? `${esc(u.name)} (${esc(u.rollNo)})` : '-'}</td>
                          <td>${esc(r.testName)}</td>
                          <td>${r.totalTyped} / ${r.totalWords}</td>
                          <td>${r.incorrect}</td>
                          <td><strong>${r.marks}</strong></td>
                          <td>#${Store.getRankForResult(r.id)}</td>
                          <td>
                            <div class="action-group">
                              <button class="btn btn-amber btn-sm" data-admin-compare="${r.id}">${Icons.compare} Diff</button>
                              <button class="btn btn-danger btn-sm" data-del-result="${r.id}">${Icons.trash}</button>
                            </div>
                          </td>
                        </tr>`;
          })
          .join('')
      }
          </tbody>
        </table>
      </div>
    `;
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 300);
  }

  function rerenderBody() {
    const root = document.getElementById('admin-tab-body');
    if (root) {
      root.innerHTML = renderTabContent();
      bindTabEvents();
    }
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminTab === activeTab);
    });
  }

  function bindEvents() {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.adminTab;
        rerenderBody();
      });
    });
    bindTabEvents();
  }

  function bindTabEvents() {
    document.querySelectorAll('[data-jump-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.jumpTab;
        rerenderBody();
      });
    });

    // Settings tab
    const settingsForm = document.getElementById('admin-settings-form');
    if (settingsForm) {
      settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(settingsForm);
        const patch = {
          siteName: String(fd.get('siteName')).trim(),
          rollPrefix: String(fd.get('rollPrefix')).trim(),
          brandPrimary: String(fd.get('brandPrimary')).trim(),
          brandSecondary: String(fd.get('brandSecondary')).trim(),
          tagline: String(fd.get('tagline')).trim(),
          phone: String(fd.get('phone')).trim(),
          email: String(fd.get('email')).trim(),
          whatsapp: String(fd.get('whatsapp')).trim(),
          telegram: String(fd.get('telegram')).trim(),
          youtube: String(fd.get('youtube')).trim(),
          upiId: String(fd.get('upiId')).trim(),
          qrImageUrl: String(fd.get('qrImageUrl')).trim(),
          watermarkText: String(fd.get('watermarkText') || '').trim(),
          strictPunctuation: fd.get('strictPunctuation') === 'true',
          idleTimeoutMinutes: Math.max(5, Number(fd.get('idleTimeoutMinutes')) || 30),
          maxSessionMinutes: Math.max(15, Number(fd.get('maxSessionMinutes')) || 120),
          paymentNote: String(fd.get('paymentNote')).trim(),
          contactNote: String(fd.get('contactNote')).trim(),
          termsText: String(fd.get('termsText')).trim(),
        };
        const logoInput = document.getElementById('admin-logo-file');
        if (logoInput && logoInput.files && logoInput.files[0]) {
          try {
            if (window.Cloud && window.Cloud.isActive()) {
              const ext = (logoInput.files[0].name.split('.').pop() || 'png');
              const pubUrl = await window.Cloud.uploadFile('site-assets', `logo.${ext}`, logoInput.files[0]);
              patch.logoUrl = pubUrl;
              patch.logoMediaId = '';
            } else {
              await Store.saveMedia('site_logo', logoInput.files[0]);
              patch.logoMediaId = 'site_logo';
            }
          } catch (err) {
            window.App.toast('Logo upload failed: ' + err.message, 'error');
          }
        }
        Store.updateSettings(patch);
        if (window.Cloud && window.Cloud.isActive()) {
          try { await window.Cloud.saveSettings(Store.getSettings()); } catch (err) { window.App.toast('Cloud sync failed: ' + err.message, 'error'); }
        }
        window.App.toast('Site settings saved!', 'success');
        window.App.refreshLogoAndTitle();
        window.App.render();
      });
      const resetLogoBtn = document.getElementById('btn-reset-logo');
      if (resetLogoBtn) {
        resetLogoBtn.addEventListener('click', async () => {
          await Store.deleteMedia('site_logo');
          Store.updateSettings({ logoMediaId: '', logoUrl: 'assets/logo.svg' });
          window.App.refreshLogoAndTitle();
          window.App.toast('Default logo restored.', 'info');
          window.App.render();
        });
      }
    }

    // Guidelines tab
    const glAdd = document.getElementById('btn-gl-add');
    if (glAdd) {
      const collectGuidelines = () => {
        const rows = Array.from(document.querySelectorAll('.gl-item-text')).map((el) => el.value.trim());
        const heading = document.getElementById('gl-heading-input').value.trim();
        Store.updateSettings({
          guidelinesHeading: heading,
          guidelines: rows.filter(Boolean),
        });
      };
      glAdd.addEventListener('click', () => {
        const rows = Array.from(document.querySelectorAll('.gl-item-text')).map((el) => el.value);
        rows.push('नया दिशा निर्देश यहाँ लिखें...');
        Store.updateSettings({
          guidelinesHeading: document.getElementById('gl-heading-input').value,
          guidelines: rows,
        });
        rerenderBody();
      });
      document.getElementById('btn-gl-save').addEventListener('click', async () => {
        collectGuidelines();
        if (window.Cloud && window.Cloud.isActive()) {
          try { await window.Cloud.saveSettings(Store.getSettings()); } catch (err) { window.App.toast('Cloud sync failed: ' + err.message, 'error'); }
        }
        window.App.toast('Dashboard rules saved!', 'success');
        rerenderBody();
      });
      document.querySelectorAll('[data-gl-del]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.glDel);
          const rows = Array.from(document.querySelectorAll('.gl-item-text')).map((el) => el.value);
          rows.splice(i, 1);
          Store.updateSettings({ guidelines: rows });
          rerenderBody();
        });
      });
      document.querySelectorAll('[data-gl-move]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.idx);
          const dir = b.dataset.glMove;
          const rows = Array.from(document.querySelectorAll('.gl-item-text')).map((el) => el.value);
          const swap = dir === 'up' ? i - 1 : i + 1;
          if (swap < 0 || swap >= rows.length) return;
          [rows[i], rows[swap]] = [rows[swap], rows[i]];
          Store.updateSettings({ guidelines: rows });
          rerenderBody();
        });
      });
    }

    // Tests tab
    const addTest = document.getElementById('btn-add-test');
    if (addTest) addTest.addEventListener('click', () => openTestModal(null));
    document.querySelectorAll('[data-edit-test]').forEach((b) => {
      b.addEventListener('click', () => openTestModal(b.dataset.editTest));
    });
    document.querySelectorAll('[data-del-test]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Delete this test permanently?')) return;
        const db = Store.getDB();
        const t = db.tests.find((x) => x.id === b.dataset.delTest);
        if (t && t.audioMediaId) await Store.deleteMedia(t.audioMediaId);
        db.tests = db.tests.filter((x) => x.id !== b.dataset.delTest);
        Store.save();
        if (window.Cloud && window.Cloud.isActive()) {
          try { await window.Cloud.deleteTest(b.dataset.delTest); } catch (_) {}
        }
        window.App.toast('Test deleted.', 'info');
        rerenderBody();
      });
    });

    // Plans tab
    const addPlan = document.getElementById('btn-add-plan');
    if (addPlan) addPlan.addEventListener('click', () => openPlanModal(null));
    document.querySelectorAll('[data-edit-plan]').forEach((b) => {
      b.addEventListener('click', () => openPlanModal(b.dataset.editPlan));
    });
    document.querySelectorAll('[data-del-plan]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!confirm('Delete this pricing plan?')) return;
        const db = Store.getDB();
        db.plans = db.plans.filter((x) => x.id !== b.dataset.delPlan);
        Store.save();
        if (window.Cloud && window.Cloud.isActive()) window.Cloud.deletePlan(b.dataset.delPlan).catch(() => {});
        window.App.toast('Plan deleted.', 'info');
        rerenderBody();
      });
    });

    // Students tab
    const addStu = document.getElementById('btn-add-student');
    if (addStu) addStu.addEventListener('click', () => openUserModal(null));
    document.querySelectorAll('[data-edit-user]').forEach((b) => {
      b.addEventListener('click', () => openUserModal(b.dataset.editUser));
    });
    document.querySelectorAll('[data-grant-off]').forEach((b) => {
      b.addEventListener('click', () => openOfflineTxModal(b.dataset.grantOff));
    });
    document.querySelectorAll('[data-approve-tx]').forEach((b) => {
      b.addEventListener('click', () => {
        const db = Store.getDB();
        const tx = db.onlineTransactions.find((x) => x.id === b.dataset.approveTx);
        if (!tx) return;
        const plan = db.plans.find((p) => p.id === tx.planId);
        const days = plan ? plan.durationDays : 30;
        const u = db.users.find((x) => x.id === tx.userId);
        const validUpto = Store.addDaysISO(Store.todayISO(), days);
        tx.status = 'Approved';
        tx.validUpto = validUpto;
        if (u) {
          u.stenoExpiry = validUpto;
          if (u.role !== 'admin') u.accountType = 'Paid';
        }
        Store.save();
        if (window.Cloud && window.Cloud.isActive()) {
          window.Cloud.updateOnlineTxStatus(tx.id, 'Approved', validUpto, u ? u.id : null, u ? u.accountType : 'Paid').catch(() => {});
        }
        window.App.toast('Payment approved & student plan activated!', 'success');
        rerenderBody();
      });
    });
    document.querySelectorAll('[data-reject-tx]').forEach((b) => {
      b.addEventListener('click', () => {
        const db = Store.getDB();
        const tx = db.onlineTransactions.find((x) => x.id === b.dataset.rejectTx);
        if (!tx) return;
        tx.status = 'Rejected';
        Store.save();
        if (window.Cloud && window.Cloud.isActive()) {
          window.Cloud.updateOnlineTxStatus(tx.id, 'Rejected', '-', null, null).catch(() => {});
        }
        window.App.toast('Payment marked rejected.', 'info');
        rerenderBody();
      });
    });
    document.querySelectorAll('[data-edit-tx]').forEach((b) => {
      b.addEventListener('click', () => openEditOnlineTxModal(b.dataset.editTx));
    });

    // Results & Backup tab
    const expCsv = document.getElementById('btn-export-csv');
    if (expCsv) {
      expCsv.addEventListener('click', () => {
        const db = Store.getDB();
        const header = 'Date,RollNo,Student,TestName,TotalWords,TotalTyped,Incorrect,Marks,Rank';
        const rows = db.results.map((r) => {
          const u = db.users.find((x) => x.id === r.userId);
          return [
            r.date,
            u ? u.rollNo : '-',
            `"${(u ? u.name : 'Student').replace(/"/g, '""')}"`,
            `"${r.testName.replace(/"/g, '""')}"`,
            r.totalWords,
            r.totalTyped,
            r.incorrect,
            r.marks,
            Store.getRankForResult(r.id),
          ].join(',');
        });
        downloadFile('jodhana-steno-results.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8;');
      });
    }
    const expJson = document.getElementById('btn-export-json');
    if (expJson) {
      expJson.addEventListener('click', () => {
        downloadFile(`jodhana-steno-backup-${Store.todayISO()}.json`, Store.exportJSON(), 'application/json');
        window.App.toast('Backup JSON downloaded!', 'success');
      });
    }
    const impJson = document.getElementById('input-import-json');
    if (impJson) {
      impJson.addEventListener('change', async () => {
        const f = impJson.files && impJson.files[0];
        if (!f) return;
        const text = await f.text();
        const res = Store.importJSON(text);
        if (!res.ok) window.App.toast(res.message, 'error');
        else {
          window.App.toast('Backup restored successfully!', 'success');
          window.App.refreshLogoAndTitle();
          window.App.render();
        }
      });
    }
    const resetDemo = document.getElementById('btn-reset-demo');
    if (resetDemo) {
      resetDemo.addEventListener('click', async () => {
        if (!confirm('Reset ALL data back to initial demo state?')) return;
        await Store.resetAll();
        window.App.toast('Demo data restored. Please login again.', 'info');
        location.hash = '#/login';
      });
    }
    document.querySelectorAll('[data-admin-compare]').forEach((b) => {
      b.addEventListener('click', () => window.App.openCompareModal(b.dataset.adminCompare));
    });
    document.querySelectorAll('[data-del-result]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!confirm('Delete this result attempt?')) return;
        const db = Store.getDB();
        db.results = db.results.filter((r) => r.id !== b.dataset.delResult);
        Store.save();
        if (window.Cloud && window.Cloud.isActive()) window.Cloud.deleteResult(b.dataset.delResult).catch(() => {});
        rerenderBody();
      });
    });

    // Cloud & Razorpay tab
    const cloudForm = document.getElementById('cloud-cfg-form');
    if (cloudForm) {
      cloudForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(cloudForm);
        window.AppConfig.saveLocalOverride({
          SUPABASE_URL: String(fd.get('SUPABASE_URL') || ''),
          SUPABASE_ANON_KEY: String(fd.get('SUPABASE_ANON_KEY') || ''),
          RAZORPAY_KEY_ID: String(fd.get('RAZORPAY_KEY_ID') || ''),
        });
        window.App.toast('Config saved! Reloading...', 'success');
        setTimeout(() => location.reload(), 500);
      });
      document.getElementById('btn-test-supabase').addEventListener('click', async () => {
        const fd = new FormData(cloudForm);
        window.AppConfig.saveLocalOverride({
          SUPABASE_URL: String(fd.get('SUPABASE_URL') || ''),
          SUPABASE_ANON_KEY: String(fd.get('SUPABASE_ANON_KEY') || ''),
          RAZORPAY_KEY_ID: String(fd.get('RAZORPAY_KEY_ID') || ''),
        });
        const res = await window.Cloud.testConnection();
        window.App.toast(res.message, res.ok ? 'success' : 'error');
      });
      document.getElementById('btn-clear-cloud').addEventListener('click', () => {
        if (!confirm('Clear saved Supabase/Razorpay override and return to Local Mode?')) return;
        localStorage.removeItem('jodhana_cloud_cfg_v1');
        location.reload();
      });
    }
  }

  return { render, bindEvents };
})();
