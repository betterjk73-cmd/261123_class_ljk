// =========================================================
// pages/login.html — 회원가입 · 로그인 (Supabase Auth, 이메일 = 아이디)
//  - 이메일/비밀번호는 Supabase가 관리 (비밀번호는 Supabase에서 암호화 보관)
//  - 이메일 중복 확인: sql/06_email_login.sql 의 is_email_available() 함수 사용
// =========================================================

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

let checkedEmail = null; // 중복 확인을 통과한 이메일

document.addEventListener('DOMContentLoaded', () => {
  const idInput = document.getElementById('signup-id');

  // 중복 확인 후 이메일을 고치면 다시 확인하도록
  idInput.addEventListener('input', () => {
    checkedEmail = null;
    setStatus('', null);
    idInput.removeAttribute('aria-invalid');
  });

  document.getElementById('check-id').addEventListener('click', onCheckEmail);
  document.getElementById('signup-form').addEventListener('submit', onSignup);
  document.getElementById('login-form').addEventListener('submit', onLogin);

  // 다른 페이지(Plan B 등)에서 왔다면 '메인으로'도 그 페이지로
  document.getElementById('back-link').href = getNextUrl();
});

// ---------- 1. 이메일(아이디) 중복 확인 ----------
async function onCheckEmail() {
  const input = document.getElementById('signup-id');
  const email = normalize(input.value);
  input.value = email;

  const formatError = validateEmail(email);
  if (formatError) {
    setStatus(formatError, 'error');
    input.setAttribute('aria-invalid', 'true');
    return;
  }

  const btn = document.getElementById('check-id');
  btn.disabled = true;
  try {
    if (await isEmailAvailable(email)) {
      checkedEmail = email;
      setStatus('사용할 수 있는 이메일입니다.', 'success');
      input.removeAttribute('aria-invalid');
    } else {
      checkedEmail = null;
      setStatus('이미 가입된 이메일입니다.', 'error');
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
  const email = normalize(document.getElementById('signup-id').value);
  const password = document.getElementById('signup-pw').value;

  const problem =
    validateEmail(email) ||
    (checkedEmail !== email ? '아이디(이메일) 중복 확인을 먼저 해 주세요.' : '') ||
    (password.length < MIN_PASSWORD ? `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.` : '');
  if (problem) return showMessage('signup-message', problem, 'error');

  setBusy(form, true);
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw error;

    if (!data.session) {
      // Supabase의 "Confirm email"이 켜져 있으면 인증 메일 확인 후에 로그인 가능
      showMessage('signup-message',
        '가입 신청이 완료되었습니다. 메일함에서 인증 링크를 누른 뒤 로그인해 주세요.', 'success');
      return;
    }

    // 가입하면 자동으로 로그인 상태가 되는데, 직접 로그인하도록 로그아웃해 둠
    await client.auth.signOut();

    form.reset();
    checkedEmail = null;
    setStatus('', null);
    document.getElementById('login-id').value = email;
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
  const email = normalize(document.getElementById('login-id').value);
  const password = document.getElementById('login-pw').value;

  if (!email) return showMessage('login-message', '아이디(이메일)를 입력해 주세요.', 'error');
  if (!EMAIL_RULE.test(email)) return showMessage('login-message', '올바른 이메일 형식이 아닙니다. (예: name@example.com)', 'error');
  if (!password) return showMessage('login-message', '비밀번호를 입력해 주세요.', 'error');

  setBusy(form, true);
  try {
    const client = getSupabaseClient();
    const { error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
      if (isInvalidCredentials(error)) {
        // Supabase는 "회원 없음"과 "비밀번호 틀림"을 구분하지 않으므로 가입 여부를 따로 확인
        let exists = null;
        try { exists = !(await isEmailAvailable(email)); } catch (_) { /* 확인 실패 시 공통 문구 */ }
        const msg = exists === false ? '회원정보가 없습니다.'
                  : exists === true  ? '비밀번호가 틀렸습니다.'
                  : '아이디 또는 비밀번호가 올바르지 않습니다.';
        showMessage('login-message', msg, 'error');
        return;
      }
      if (error.code === 'email_not_confirmed') {
        showMessage('login-message', '이메일 인증이 아직 완료되지 않았습니다. 메일함의 인증 링크를 눌러 주세요.', 'error');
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

function validateEmail(email) {
  if (!email) return '아이디(이메일)를 입력해 주세요.';
  if (!EMAIL_RULE.test(email)) return '올바른 이메일 형식이 아닙니다. (예: name@example.com)';
  return '';
}

async function isEmailAvailable(email) {
  const { data, error } = await getSupabaseClient().rpc('is_email_available', { p_email: email });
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
  if (code === 'user_already_exists' || /already registered/i.test(msg)) return '이미 가입된 이메일입니다.';
  if (code === 'weak_password') return `비밀번호가 너무 약합니다. ${MIN_PASSWORD}자 이상으로 다시 입력해 주세요.`;
  if (code === 'email_address_invalid' || /email address .* invalid/i.test(msg)) return '사용할 수 없는 이메일 주소입니다. 다른 이메일을 입력해 주세요.';
  if (code === 'signup_disabled' || code === 'email_provider_disabled')
    return '지금은 회원가입을 받을 수 없습니다. (관리자: Supabase에서 Email 가입을 켜 주세요)';
  if (code === 'PGRST202' || /is_email_available/.test(msg))
    return '중복 확인 기능이 준비되지 않았습니다. (관리자: sql/06_email_login.sql을 실행해 주세요)';
  if (/database error saving new user/i.test(msg)) return '회원가입 중 오류가 발생했습니다. (관리자: sql/06_email_login.sql 실행 여부를 확인해 주세요)';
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
// (next는 사이트 최상위 기준 경로 → login.html이 pages/ 안에 있으므로 앞에 ../ 를 붙임)
function getNextUrl() {
  const next = new URLSearchParams(location.search).get('next') || '';
  const safe = /^[a-z0-9_\-]+(\/[a-z0-9_\-]+)*\.html$/i.test(next) ? next : 'index.html';
  return '../' + safe;
}
