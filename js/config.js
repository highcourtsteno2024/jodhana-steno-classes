// ============================================================================
// Jodhana Steno Classes — Cloud & Payment Configuration
// ============================================================================
// Paste your live Supabase & Razorpay PUBLIC keys below (NEVER put
// RAZORPAY_KEY_SECRET or SUPABASE_SERVICE_ROLE_KEY in frontend code!).
// Leave blank to run in Local Mode (localStorage + IndexedDB).
//
// You can also save/test these keys inside: Admin Panel -> Cloud & Razorpay
window.AppConfig = {
  // Supabase Project Settings -> API (Live Connected!)
  SUPABASE_URL: 'https://iobfrmjuwlbeqbmcvjnl.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_7f9rDNGCkCfDizawUcJIgg_l8VCYUQF',

  // Razorpay Dashboard -> Settings -> API Keys (PUBLIC Key ID only!)
  RAZORPAY_KEY_ID: '',    // e.g. 'rzp_test_xxxxxxxxxx' or 'rzp_live_xxxxxxxxxx'

  // Optional: override from Admin Panel localStorage config
  getEffective() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem('jodhana_cloud_cfg_v1') || '{}');
    } catch (_) {}
    const supabaseUrl = (saved.SUPABASE_URL || this.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const supabaseAnonKey = (saved.SUPABASE_ANON_KEY || this.SUPABASE_ANON_KEY || '').trim();
    const razorpayKeyId = (saved.RAZORPAY_KEY_ID || this.RAZORPAY_KEY_ID || '').trim();
    return {
      supabaseUrl,
      supabaseAnonKey,
      razorpayKeyId,
      isCloudConfigured: Boolean(supabaseUrl && supabaseAnonKey),
      isRazorpayConfigured: Boolean(razorpayKeyId),
    };
  },

  saveLocalOverride({ SUPABASE_URL, SUPABASE_ANON_KEY, RAZORPAY_KEY_ID }) {
    localStorage.setItem(
      'jodhana_cloud_cfg_v1',
      JSON.stringify({
        SUPABASE_URL: (SUPABASE_URL || '').trim(),
        SUPABASE_ANON_KEY: (SUPABASE_ANON_KEY || '').trim(),
        RAZORPAY_KEY_ID: (RAZORPAY_KEY_ID || '').trim(),
      })
    );
  },
};
