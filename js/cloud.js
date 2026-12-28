// ============================================================================
// Jodhana Steno Classes — Supabase + Razorpay Cloud Adapter
// Automatically activates when SUPABASE_URL + SUPABASE_ANON_KEY are configured.
// Gracefully falls back to Local Mode (localStorage + IndexedDB) otherwise.
// ============================================================================
window.Cloud = (function () {
  let client = null;
  let active = false;
  let currentUser = null;

  function cfg() {
    return window.AppConfig ? window.AppConfig.getEffective() : { isCloudConfigured: false, isRazorpayConfigured: false };
  }

  function isActive() {
    return active && Boolean(client);
  }

  function isRazorpayReady() {
    const c = cfg();
    return Boolean(c.isRazorpayConfigured);
  }

  function mapSettingsFromDB(row) {
    if (!row) return null;
    return {
      siteName: row.site_name,
      brandPrimary: row.brand_primary,
      brandSecondary: row.brand_secondary,
      rollPrefix: row.roll_prefix,
      tagline: row.tagline,
      phone: row.phone,
      email: row.email,
      whatsapp: row.whatsapp,
      telegram: row.telegram,
      youtube: row.youtube,
      upiId: row.upi_id,
      qrImageUrl: row.qr_image_url || '',
      paymentNote: row.payment_note || '',
      contactNote: row.contact_note || '',
      logoUrl: row.logo_url || 'assets/logo.svg',
      logoMediaId: '',
      watermarkText: row.watermark_text || row.site_name,
      strictPunctuation: row.strict_punctuation !== false,
      guidelinesHeading: row.guidelines_heading || '',
      guidelines: Array.isArray(row.guidelines) ? row.guidelines : [],
      altCodes: Array.isArray(row.alt_codes) ? row.alt_codes : [],
      termsText: row.terms_text || '',
    };
  }

  function mapSettingsToDB(s) {
    return {
      id: 1,
      site_name: s.siteName,
      brand_primary: s.brandPrimary,
      brand_secondary: s.brandSecondary,
      roll_prefix: s.rollPrefix,
      tagline: s.tagline,
      phone: s.phone,
      email: s.email,
      whatsapp: s.whatsapp,
      telegram: s.telegram,
      youtube: s.youtube,
      upi_id: s.upiId,
      qr_image_url: s.qrImageUrl || '',
      payment_note: s.paymentNote || '',
      contact_note: s.contactNote || '',
      logo_url: s.logoUrl || 'assets/logo.svg',
      watermark_text: s.watermarkText || s.siteName,
      strict_punctuation: s.strictPunctuation !== false,
      guidelines_heading: s.guidelinesHeading || '',
      guidelines: s.guidelines || [],
      alt_codes: s.altCodes || [],
      terms_text: s.termsText || '',
      updated_at: new Date().toISOString(),
    };
  }

  function mapProfile(p) {
    return {
      id: p.id,
      rollNo: p.roll_no,
      name: p.name,
      mobile: p.mobile,
      email: p.email,
      role: p.role,
      accountType: p.account_type,
      stenoExpiry: p.steno_expiry || '0000-00-00',
      typeExpiry: p.type_expiry || '0000-00-00',
      createdAt: p.created_at ? p.created_at.slice(0, 19).replace('T', ' ') : '',
    };
  }

  function mapTest(t) {
    return {
      id: t.id,
      category: t.category,
      exam: t.exam,
      date: t.test_date,
      language: t.language,
      name: t.name,
      speed: t.speed,
      audioDuration: t.audio_duration,
      typeDuration: t.type_duration,
      audioUrl: t.audio_url || '',
      audioMediaId: '',
      isFree: Boolean(t.is_free),
      passage: t.passage,
    };
  }

  function mapPlan(p) {
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      originalPrice: p.original_price,
      durationDays: p.duration_days,
      discountLabel: p.discount_label || '',
      features: Array.isArray(p.features) ? p.features : [],
      active: p.active !== false,
    };
  }

  function mapResult(r) {
    return {
      id: r.id,
      userId: r.user_id,
      testId: r.test_id,
      testName: r.test_name,
      date: r.test_date,
      timestamp: r.submitted_at ? r.submitted_at.slice(0, 19).replace('T', ' ') : r.test_date,
      totalWords: r.total_words,
      totalTyped: r.total_typed,
      correct: r.correct_words,
      wrong: r.wrong_words,
      omitted: r.omitted_words,
      extra: r.extra_words,
      incorrect: r.incorrect_words,
      marks: Number(r.marks),
      typedText: r.typed_text || '',
    };
  }

  function mapOnlineTx(tx) {
    return {
      id: tx.id,
      userId: tx.user_id,
      planId: tx.plan_id,
      planName: tx.plan_name,
      amount: tx.amount,
      gateway: tx.gateway,
      txNumber: tx.tx_number,
      status: tx.status,
      validUpto: tx.valid_upto || '-',
      timestamp: tx.created_at ? tx.created_at.slice(0, 19).replace('T', ' ') : '',
    };
  }

  function mapOfflineTx(tx) {
    return {
      id: tx.id,
      userId: tx.user_id,
      stenoExpiry: tx.steno_expiry,
      typeExpiry: tx.type_expiry || '0000-00-00',
      txNumber: tx.tx_number || '',
      remark: tx.remark || '',
      timestamp: tx.created_at ? tx.created_at.slice(0, 19).replace('T', ' ') : '',
    };
  }

  async function init() {
    const c = cfg();
    if (!c.isCloudConfigured) {
      active = false;
      client = null;
      return { connected: false, mode: 'local' };
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      console.warn('Supabase JS CDN not loaded; falling back to Local Mode.');
      active = false;
      return { connected: false, mode: 'local', error: 'Supabase SDK failed to load (check internet).' };
    }
    try {
      client = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey);
      active = true;
      await syncPublicSettingsAndPlans();
      const { data: { session } } = await client.auth.getSession();
      if (session?.user) {
        await loadAuthenticatedData(session.user.id);
      }
      return { connected: true, mode: 'supabase' };
    } catch (e) {
      console.error('Supabase init failed:', e);
      active = false;
      return { connected: false, mode: 'local', error: e.message };
    }
  }

  async function syncPublicSettingsAndPlans() {
    if (!isActive()) return;
    const db = Store.getDB();
    const [sRes, pRes] = await Promise.all([
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      client.from('pricing_plans').select('*').order('sort_order', { ascending: true }),
    ]);
    if (sRes.data) db.settings = { ...db.settings, ...mapSettingsFromDB(sRes.data) };
    if (Array.isArray(pRes.data) && pRes.data.length) db.plans = pRes.data.map(mapPlan);
  }

  let lastError = '';

  async function loadAuthenticatedData(uid, accessToken) {
    if (!isActive()) return null;
    lastError = '';
    const db = Store.getDB();

    // Try standard Supabase client query first
    let { data: prof, error: profErr } = await client
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    // Fallback: direct REST call with explicit Bearer JWT (fixes session propagation edge case on file://)
    if (!prof && accessToken) {
      const c = cfg();
      try {
        const res = await fetch(`${c.supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=*`, {
          headers: {
            apikey: c.supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
          },
        });
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows[0]) {
            prof = rows[0];
            profErr = null;
          }
        } else {
          const body = await res.text();
          profErr = { message: `HTTP ${res.status}: ${body}` };
        }
      } catch (fe) {
        if (!profErr) profErr = { message: fe.message };
      }
    }

    if (profErr) {
      console.error('Supabase profile load error:', profErr);
      lastError = profErr.message || String(profErr);
      return null;
    }
    if (!prof) {
      lastError = `No row in public.profiles for uid=${uid}.`;
      return null;
    }
    currentUser = mapProfile(prof);
    const isAdmin = currentUser.role === 'admin';

    const [tRes, rRes, onRes, offRes, usersRes, lbRes] = await Promise.all([
      client.from('tests').select('*').order('test_date', { ascending: false }),
      isAdmin
        ? client.from('results').select('*').order('submitted_at', { ascending: false })
        : client.from('results').select('*').eq('user_id', uid).order('submitted_at', { ascending: false }),
      isAdmin
        ? client.from('online_transactions').select('*').order('created_at', { ascending: false })
        : client.from('online_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      isAdmin
        ? client.from('offline_transactions').select('*').order('created_at', { ascending: false })
        : client.from('offline_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      isAdmin ? client.from('profiles').select('*').order('created_at', { ascending: false }) : Promise.resolve({ data: [prof] }),
      client.from('results_leaderboard').select('*').limit(500),
    ]);

    if (Array.isArray(tRes.data)) db.tests = tRes.data.map(mapTest);
    if (Array.isArray(rRes.data)) db.results = rRes.data.map(mapResult);
    if (Array.isArray(onRes.data)) db.onlineTransactions = onRes.data.map(mapOnlineTx);
    if (Array.isArray(offRes.data)) db.offlineTransactions = offRes.data.map(mapOfflineTx);
    if (Array.isArray(usersRes.data)) db.users = usersRes.data.map(mapProfile);
    if (Array.isArray(lbRes.data)) db.cloudLeaderboard = lbRes.data;
    return currentUser;
  }

  function getUser() {
    return currentUser;
  }

  async function login(mobileOrEmail, password) {
    if (!isActive()) return { ok: false, message: 'Cloud not active' };
    let email = (mobileOrEmail || '').trim();
    if (!email.includes('@')) {
      const { data, error } = await client.rpc('lookup_email_by_mobile', { p_mobile: email });
      if (error || !data) {
        return { ok: false, message: 'यह मोबाइल नंबर रजिस्टर नहीं है।' };
      }
      email = data;
    }
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: error.message };
    if (data.session) {
      try {
        await client.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      } catch (_) {}
    }
    await syncPublicSettingsAndPlans();
    const prof = await loadAuthenticatedData(data.user.id, data.session?.access_token);
    if (!prof) {
      return {
        ok: false,
        message: lastError ? `Profile error: ${lastError}` : 'Profile row not found in Supabase.',
      };
    }
    return { ok: true, user: prof };
  }

  async function register({ name, email, mobile, password }) {
    if (!isActive()) return { ok: false, message: 'Cloud not active' };
    const cleanMobile = (mobile || '').replace(/\D/g, '');
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim(), mobile: cleanMobile } },
    });
    if (error) return { ok: false, message: error.message };
    if (!data.session) {
      return {
        ok: false,
        message: 'Account created! Please verify your Email inbox first, then Login.',
      };
    }
    await syncPublicSettingsAndPlans();
    const prof = await loadAuthenticatedData(data.user.id, data.session?.access_token);
    if (!prof) {
      return {
        ok: false,
        message: lastError ? `Profile error: ${lastError}` : 'Account created, please try logging in.',
      };
    }
    return { ok: true, user: prof };
  }

  async function logout() {
    if (isActive()) {
      await client.auth.signOut();
    }
    currentUser = null;
  }

  async function changePassword(newPassword) {
    if (!isActive()) return { ok: false, message: 'Cloud not active' };
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, message: error.message };
    return { ok: true };
  }

  async function saveSettings(s) {
    if (!isActive()) return;
    const { error } = await client.from('site_settings').upsert(mapSettingsToDB(s));
    if (error) throw error;
  }

  async function uploadFile(bucket, path, file) {
    if (!isActive()) throw new Error('Cloud not active');
    const { error } = await client.storage.from(bucket).upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = client.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  async function saveTest(item) {
    if (!isActive()) return;
    const { error } = await client.from('tests').upsert({
      id: item.id,
      category: item.category,
      exam: item.exam,
      test_date: item.date,
      language: item.language,
      name: item.name,
      speed: item.speed,
      audio_duration: item.audioDuration,
      type_duration: item.typeDuration,
      audio_url: item.audioUrl || '',
      is_free: Boolean(item.isFree),
      passage: item.passage,
    });
    if (error) throw error;
  }

  async function deleteTest(id) {
    if (!isActive()) return;
    const { error } = await client.from('tests').delete().eq('id', id);
    if (error) throw error;
  }

  async function savePlan(p, sortOrder = 0) {
    if (!isActive()) return;
    const { error } = await client.from('pricing_plans').upsert({
      id: p.id,
      name: p.name,
      price: p.price,
      original_price: p.originalPrice,
      duration_days: p.durationDays,
      discount_label: p.discountLabel || '',
      features: p.features || [],
      active: p.active !== false,
      sort_order: sortOrder,
    });
    if (error) throw error;
  }

  async function deletePlan(id) {
    if (!isActive()) return;
    const { error } = await client.from('pricing_plans').delete().eq('id', id);
    if (error) throw error;
  }

  async function saveResult(r) {
    if (!isActive()) return;
    const { error } = await client.from('results').insert({
      id: r.id,
      user_id: r.userId,
      test_id: r.testId,
      test_name: r.testName,
      test_date: r.date,
      total_words: r.totalWords,
      total_typed: r.totalTyped,
      correct_words: r.correct,
      wrong_words: r.wrong,
      omitted_words: r.omitted,
      extra_words: r.extra,
      incorrect_words: r.incorrect,
      marks: r.marks,
      typed_text: r.typedText,
    });
    if (error) throw error;
    await loadAuthenticatedData(currentUser.id);
  }

  async function deleteResult(id) {
    if (!isActive()) return;
    await client.from('results').delete().eq('id', id);
  }

  async function submitManualTx(tx) {
    if (!isActive()) return;
    const { error } = await client.from('online_transactions').insert({
      id: tx.id,
      user_id: tx.userId,
      plan_id: tx.planId,
      plan_name: tx.planName,
      amount: tx.amount,
      gateway: 'manual',
      tx_number: tx.txNumber,
      status: 'Pending',
    });
    if (error) throw error;
  }

  async function updateOnlineTxStatus(txId, status, validUpto, userId, accountType) {
    if (!isActive()) return;
    await client
      .from('online_transactions')
      .update({ status, valid_upto: validUpto === '-' ? null : validUpto })
      .eq('id', txId);
    if (status === 'Approved' && userId) {
      await client
        .from('profiles')
        .update({ steno_expiry: validUpto, account_type: accountType })
        .eq('id', userId);
    }
  }

  async function addOfflineTx(tx, user) {
    if (!isActive()) return;
    await client.from('offline_transactions').insert({
      id: tx.id,
      user_id: tx.userId,
      steno_expiry: tx.stenoExpiry,
      type_expiry: tx.typeExpiry === '0000-00-00' ? null : tx.typeExpiry,
      tx_number: tx.txNumber,
      remark: tx.remark,
    });
    await client
      .from('profiles')
      .update({
        steno_expiry: user.stenoExpiry,
        type_expiry: user.typeExpiry === '0000-00-00' ? null : user.typeExpiry,
        account_type: user.accountType,
      })
      .eq('id', user.id);
  }

  async function updateProfileAdmin(u) {
    if (!isActive()) return;
    await client
      .from('profiles')
      .update({
        name: u.name,
        mobile: u.mobile,
        email: u.email,
        role: u.role,
        account_type: u.accountType,
        steno_expiry: u.stenoExpiry === '0000-00-00' ? null : u.stenoExpiry,
      })
      .eq('id', u.id);
  }

  // Test connection helper for Admin Panel
  async function testConnection() {
    const c = cfg();
    if (!c.isCloudConfigured) return { ok: false, message: 'Enter SUPABASE_URL and SUPABASE_ANON_KEY first.' };
    if (!window.supabase) return { ok: false, message: 'Supabase SDK not loaded. Check internet connection.' };
    try {
      const tmp = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey);
      const { error } = await tmp.from('site_settings').select('id').limit(1);
      if (error) return { ok: false, message: `Connected, but schema missing or RLS error: ${error.message}` };
      return { ok: true, message: 'Supabase connected successfully & schema verified!' };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }

  // Official Razorpay Checkout via Supabase Edge Functions
  async function payWithRazorpay(plan, user, onSuccess, onError) {
    const c = cfg();
    if (!isActive()) {
      onError('Connect Supabase first so Razorpay payments can be verified securely on the server.');
      return;
    }
    if (!window.Razorpay) {
      onError('Razorpay Checkout script failed to load. Check internet connection.');
      return;
    }
    try {
      // Step 1: Create secure order on Supabase Edge Function
      const { data: order, error: orderErr } = await client.functions.invoke('create-razorpay-order', {
        body: { planId: plan.id },
      });
      if (orderErr || !order?.orderId) {
        onError(orderErr?.message || order?.error || 'Could not create Razorpay order.');
        return;
      }

      const settings = Store.getSettings();
      const rzp = new window.Razorpay({
        key: order.keyId || c.razorpayKeyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: settings.siteName || 'Jodhana Steno Classes',
        description: `${plan.name} (${plan.durationDays} Days)`,
        order_id: order.orderId,
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.mobile,
        },
        theme: { color: '#236cb2' },
        handler: async function (response) {
          // Step 2: Verify signature & activate subscription on Supabase Edge Function
          const { data: verify, error: verErr } = await client.functions.invoke('verify-razorpay-payment', {
            body: {
              planId: plan.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
          });
          if (verErr || !verify?.ok) {
            onError(verErr?.message || verify?.error || 'Payment verification failed.');
            return;
          }
          await loadAuthenticatedData(user.id);
          onSuccess(verify);
        },
      });
      rzp.on('payment.failed', function (resp) {
        onError(resp?.error?.description || 'Payment failed or cancelled.');
      });
      rzp.open();
    } catch (e) {
      onError(e.message || 'Razorpay checkout error');
    }
  }

  return {
    init,
    isActive,
    isRazorpayReady,
    getUser,
    loadAuthenticatedData,
    login,
    register,
    logout,
    changePassword,
    saveSettings,
    uploadFile,
    saveTest,
    deleteTest,
    savePlan,
    deletePlan,
    saveResult,
    deleteResult,
    submitManualTx,
    updateOnlineTxStatus,
    addOfflineTx,
    updateProfileAdmin,
    testConnection,
    payWithRazorpay,
  };
})();
