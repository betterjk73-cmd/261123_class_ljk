// =========================================================
// login.html — 회원가입 · 로그인 (Supabase Auth)
//  - 아이디/비밀번호는 Supabase가 관리 (비밀번호는 Supabase에서 암호화 보관)
//  - 아이디 중복 확인: sql/05_auth_profiles.sql 의 is_username_available() 함수 사용
// =========================================================

const USERNAME_RULE = /^[a-z0-9_]{4,20}$/;
const MIN_PASSWORD = 6;

let checkedUsername = null; // 중복 확인을 통과한 아이디

document.addEventListener('DOMContentLoaded', () => {
  const idInput = document.getElementById('signup-id');

  // 중복 확인 후 아이디를 고치면 다시 확인하도록
  idInput.addEventListener('input', () => {
    checkedUsername = null;
    setStatus('', null);
    idInput.removeAttribute('aria-invalid');
  });

  document.getElementById('check-id').addEventListener('click', onCheckId);
  document.getElementById('signup-form').addEventListener('submit', onSignup);
  document.getElementById('login-form').addEventListener('submit', onLogin);

  // 다른 페이지(Plan B 등)에서 왔다면 '메인으로'도 그 페이지로
  document.getElementById('back-link').href = getNextUrl();
});

// ---------- 1. 아이디 중복 확인 ----------
async function onCheckId() {
  const input = document.getElementById('signup-id');
  const username = normalize(input.value);
  input.value = username;

  const formatError = validateUsername(username);
  if (formatError) {
    setStatus(formatError, 'error');
    input.setAttribute('aria-invalid', 'true');
    return;
  }

  const btn = document.getElementById('check-id');
  btn.disabled = true;
  try {
    if (await isUsernameAvailable(username)) {
      checkedUsername = username;
      setStatus('사용할 수 있는 아이디입니다.', 'success');
      input.removeAttribute('aria-invalid');
    } else {
      checkedUsername = null;
      setStatus('이미 사용 중인 아이디입니다.', 'error');
      input.setAttribute('aria-invalid', 'true');
    }
  } catch (err) {
    setStatus(toKoreanMessage(err), 'error');
  } finally {
    btn.disabled = false;
  }
}

// ---------- 2. 회원가입 ----------
async function onSignup(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const username = normalize(document.getElementById('signup-id').value);
  const password = document.getElementById('signup-pw').value;

  const problem =
    validateUsername(username) ||
    (checkedUsername !== username ? '아이디 중복 확인을 먼저 해 주세요.' : '') ||
    (password.length < MIN_PASSWORD ? `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.` : '');
  if (problem) return showMessage('signup-message', problem, 'error');

  setBusy(form, true);
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.signUp({
      email: usernameToEmail(username),
      password,
      options: { data: { username } }, // → profiles 테이블에 아이디 자동 저장 (트리거)
    });
    if (error) throw error;

    if (!data.session) {
      // Supabase의 "Confirm email"이 켜져 있으면 세션 없이 끝남
      showMessage('signup-message',
        '회원가입은 접수되었지만 바로 로그인할 수 없습니다. 관리자: Supabase에서 "Confirm email"을 꺼 주세요.', 'error');
      return;
    }

    // 가입하면 자동으로 로그인 상태가 되는데, 직접 로그인하도록 로그아웃해 둠
    await client.auth.signOut();

    form.reset();
    checkedUsername = null;
    setStatus('', null);
    document.getElementById('login-id').value = username;
    showMessage('signup-message', '회원가입이 완료되었습니다. 로그인해 주세요.', 'success');
    document.getElementById('login-pw').focus();
  } catch (err) {
    showMessage('signup-message', toKoreanMessage(err), 'error');
  } finally {
    setBusy(form, false);
  }
}

// ---------- 3. 로그인 ----------
async function onLogin(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const username = normalize(document.getElementById('login-id').value);
  const password = document.getElementById('login-pw').value;

  if (!username) return showMessage('login-message', '아이디를 입력해 주세요.', 'error');
  if (!password) return showMessage('login-message', '비밀번호를 입력해 주세요.', 'error');
  if (!USERNAME_RULE.test(username)) return showMessage('login-message', '회원정보가 없습니다.', 'error');

  setBusy(form, true);
  try {
    const client = getSupabaseClient();
    const { error } = await client.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });

    if (error) {
      if (isInvalidCredentials(error)) {
        // Supabase는 "아이디 없음"과 "비밀번호 틀림"을 구분하지 않으므로 아이디가 있는지 따로 확인
        let exists = null;
        try { exists = !(await isUsernameAvailable(username)); } catch (_) { /* 확인 실패 시 공통 문구 */ }
        const msg = exists === false ? '회원정보가 없습니다.'
                  : exists === true  ? '비밀번호가 틀렸습니다.'
                  : '아이디 또는 비밀번호가 올바르지 않습니다.';
        showMessage('login-message', msg, 'error');
        return;
      }
      throw error;
    }

    showMessage('login-message', '로그인되었습니다. 메인 화면으로 이동합니다.', 'success');
    setTimeout(() => { location.href = getNextUrl(); }, 800);
  } catch (err) {
    showMessage('login-message', toKoreanMessage(err), 'error');
  } finally {
    setBusy(form, false);
  }
}

// ---------- 도우미 ----------
function normalize(value) {
  return value.trim().toLowerCase();
}

function validateUsername(username) {
  if (!username) return '아이디를 입력해 주세요.';
  if (!USERNAME_RULE.test(username)) return '아이디는 영문 소문자·숫자·밑줄(_)로 4~20자여야 합니다.';
  return '';
}

async function isUsernameAvailable(username) {
  const { data, error } = await getSupabaseClient().rpc('is_username_available', { p_username: username });
  if (error) throw error;
  return data === true;
}

function isInvalidCredentials(error) {
  return error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message || '');
}

// Supabase 오류 → 한국어 안내
function toKoreanMessage(err) {
  console.error('[MELLOW BEAN]', err);
  if (err.userMessage) return err.userMessage;

  const code = err.code || '';
  const msg = err.message || '';

  if (err.status === 429 || /rate_limit/.test(code)) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  if (code === 'user_already_exists' || /already registered/i.test(msg)) return '이미 사용 중인 아이디입니다.';
  if (code === 'weak_password') return `비밀번호가 너무 약합니다. ${MIN_PASSWORD}자 이상으로 다시 입력해 주세요.`;
  if (code === 'email_address_invalid' || /email address .* invalid/i.test(msg))
    return '회원가입 처리 중 문제가 생겼습니다. (관리자: js/supabase-config.js의 authEmailDomain을 확인해 주세요)';
  if (code === 'signup_disabled' || code === 'email_provider_disabled')
    return '지금은 회원가입을 받을 수 없습니다. (관리자: Supabase에서 Email 가입을 켜 주세요)';
  if (code === 'PGRST202' || /is_username_available/.test(msg))
    return '아이디 확인 기능이 준비되지 않았습니다. (관리자: sql/05_auth_profiles.sql을 실행해 주세요)';
  if (/database error saving new user/i.test(msg)) return '회원가입 중 오류가 발생했습니다. 이미 사용 중인 아이디일 수 있어요.';
  if (/fetch|network/i.test(msg)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
  return '알 수 없는 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

function setStatus(text, type) {
  const el = document.getElementById('signup-id-status');
  el.textContent = text;
  el.className = 'field-status' + (type ? ` is-${type}` : '');
}

function showMessage(id, text, type) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.className = `auth-message is-${type}`;
  el.hidden = false;
}

function setBusy(form, busy) {
  form.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
  form.setAttribute('aria-busy', String(busy));
}

// 로그인 후 이동할 곳: ?next=plan-b-mint-soda/index.html 처럼 사이트 안의 .html만 허용
function getNextUrl() {
  const next = new URLSearchParams(location.search).get('next') || '';
  return /^[a-z0-9_\-]+(\/[a-z0-9_\-]+)*\.html$/i.test(next) ? next : 'index.html';
}
