// =========================================================
// Supabase 연결 도우미 (메뉴 · 로그인 공통)
// 순서: supabase-js(CDN) → supabase-config.js → 이 파일 → main.js / login.js
// =========================================================

// 한 페이지에서 연결은 하나만 만들어서 같이 씀
function getSupabaseClient() {
  if (window.__mellowSupabase) return window.__mellowSupabase;

  const config = window.MELLOW_SUPABASE;
  if (!config || !config.url || !config.key || config.url.includes('YOUR-') || config.key.includes('YOUR-')) {
    const err = new Error('Supabase 설정이 비어 있음');
    err.userMessage = 'js/supabase-config.js 에 Supabase 주소와 공개 키를 넣어 주세요.';
    throw err;
  }
  if (!window.supabase || !window.supabase.createClient) {
    const err = new Error('supabase-js 로드 실패');
    err.userMessage = '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';
    throw err;
  }

  window.__mellowSupabase = window.supabase.createClient(config.url, config.key);
  return window.__mellowSupabase;
}

// Supabase 로그인은 이메일이 필요해서, 아이디를 내부용 이메일로 바꿔서 씀
// (사용자에게는 보이지 않음. 실제로 메일이 가지 않도록 "Confirm email"은 꺼 두기)
function usernameToEmail(username) {
  const config = window.MELLOW_SUPABASE || {};
  const domain = config.authEmailDomain || 'mellowbean.local';
  return `${username}@${domain}`;
}
