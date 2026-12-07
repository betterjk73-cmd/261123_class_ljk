// MELLOW BEAN — 페이지 동작

document.addEventListener('DOMContentLoaded', () => {
  setupNavToggle();
  setupActiveNav();
  showOpenStatus();
  setInterval(showOpenStatus, 30 * 1000); // 30초마다 시간·상태 갱신
  setupMenuDialog();
  setupMenu();
  setupAuthBox();
  document.getElementById('year').textContent = new Date().getFullYear();
});

// 모바일 메뉴 열고 닫기
function setupNavToggle() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  const label = toggle.querySelector('.sr-only');

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? '메뉴 닫기' : '메뉴 열기';
  };

  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));

  // 메뉴 바깥을 누르거나 Esc 키를 누르면 닫기
  document.addEventListener('click', (e) => {
    if (nav.classList.contains('is-open') && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  // 태블릿을 돌리거나 창을 넓혀서 데스크톱 메뉴가 되면 열린 상태 초기화
  window.matchMedia('(min-width: 641px)').addEventListener('change', (e) => {
    if (e.matches) setOpen(false);
  });
}

// 스크롤 위치에 따라 현재 섹션 메뉴 강조
function setupActiveNav() {
  const links = document.querySelectorAll('.site-nav a');
  const sections = [...links].map((link) => document.querySelector(link.getAttribute('href')));

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === '#' + entry.target.id);
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });

  sections.forEach((section) => section && observer.observe(section));
}

// 영업시간 기준으로 "영업중 / 준비중" 스티커와 오늘 요일 표시
const HOURS = {
  weekday: { open: 10, close: 21 }, // 월~금
  weekend: { open: 11, close: 22 }, // 토·일
};

function isFirstMonday(date) {
  return date.getDay() === 1 && date.getDate() <= 7;
}

function showOpenStatus() {
  const now = new Date();
  const day = now.getDay();
  const isWeekend = day === 0 || day === 6;
  const { open, close } = isWeekend ? HOURS.weekend : HOURS.weekday;
  const hour = now.getHours() + now.getMinutes() / 60;

  // 오늘 요일 행 강조
  document.querySelectorAll('.hours tr[data-days]').forEach((row) => {
    const days = row.dataset.days.split(',').map(Number);
    row.classList.toggle('is-today', days.includes(day));
  });

  let status;
  let closed = true;
  if (isFirstMonday(now)) {
    status = '오늘은<br>쉬어요';
  } else if (hour >= open && hour < close) {
    status = '지금<br>영업중';
    closed = false;
  } else {
    status = '지금은<br>준비중';
  }

  const sticker = document.getElementById('open-status');
  sticker.innerHTML =
    `<span class="sticker-date">${formatDate(now)}</span>` +
    `<span class="sticker-status">${status}</span>` +
    `<span class="sticker-time">${formatTime(now)}</span>`;
  sticker.classList.toggle('is-closed', closed);
}

// 11.25 (수)
function formatDate(date) {
  const week = ['일', '월', '화', '수', '목', '금', '토'];
  return `${date.getMonth() + 1}.${date.getDate()} (${week[date.getDay()]})`;
}

// 20:45
function formatTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// =========================================================
// 메뉴 (Supabase menus 테이블)
//  - 메뉴 추가·수정은 sql/04_manage_menus.sql 로 → 새로고침하면 바로 반영
//  - 한 줄에 4칸, 한 페이지에 12개, 넘으면 2페이지
//  - 메뉴를 누르면 설명 팝업
// =========================================================

const PAGE_SIZE = 12;
const CATEGORY_ORDER = ['coffee', 'non-coffee', 'dessert'];
const CATEGORY_LABEL = { coffee: '커피', 'non-coffee': '논커피', dessert: '디저트' };

const menuState = { items: [], page: 1, imageBase: '' };

async function setupMenu() {
  const section = document.getElementById('menu');
  if (!section) return;
  menuState.imageBase = section.dataset.imageBase || '';

  try {
    menuState.items = await fetchMenus();
  } catch (err) {
    console.error('[MELLOW BEAN] 메뉴 불러오기 실패:', err);
    showMenuError(err.userMessage || '메뉴를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }

  renderSignature();
  renderMenuPage(1);
}

// Supabase에서 메뉴 가져오기 → 커피·논커피·디저트 순, 그 안에서 sort_order 순
async function fetchMenus() {
  const client = getSupabaseClient(); // js/supabase-client.js
  const { data, error } = await client
    .from('menus')
    .select('id, category, name, price, description, image_url, is_signature, is_available, sort_order');
  if (error) throw error;

  const rank = (c) => {
    const i = CATEGORY_ORDER.indexOf(c);
    return i === -1 ? CATEGORY_ORDER.length : i;
  };
  return (data || []).sort((a, b) =>
    rank(a.category) - rank(b.category) || a.sort_order - b.sort_order || a.id - b.id
  );
}

// ---------- 시그니처 카드 ----------
function renderSignature() {
  const card = document.getElementById('signature');
  const layout = document.getElementById('menu-layout');
  const sig = menuState.items.find((m) => m.is_signature);
  card.removeAttribute('aria-busy');

  if (!sig) {
    // 시그니처가 없으면 카드를 숨기고 메뉴 보드를 넓게
    card.hidden = true;
    layout.classList.add('menu-layout--full');
    return;
  }

  const img = document.getElementById('signature-img');
  const imgSrc = resolveImage(sig.image_url);
  if (imgSrc) {
    img.src = imgSrc;
    img.alt = sig.name;
    img.hidden = false;
  } else {
    document.getElementById('signature-figure').hidden = true;
  }
  document.getElementById('signature-name').textContent = sig.name;
  document.getElementById('signature-desc').textContent = sig.description || '';
  document.getElementById('signature-price').textContent = formatPrice(sig.price);

  const more = document.getElementById('signature-more');
  more.hidden = false;
  more.onclick = () => openMenuDialog(sig);
}

// ---------- 메뉴 그리드 + 페이지 ----------
function renderMenuPage(page, { focusPager = false } = {}) {
  const grid = document.getElementById('menu-grid');
  const items = menuState.items;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  menuState.page = Math.min(Math.max(1, page), totalPages);

  document.getElementById('menu-count').textContent = items.length
    ? `총 ${items.length}개 · ${menuState.page} / ${totalPages} 페이지`
    : '';

  grid.replaceChildren();
  if (!items.length) {
    grid.append(createStatus('아직 등록된 메뉴가 없어요.'));
  } else {
    const start = (menuState.page - 1) * PAGE_SIZE;
    items.slice(start, start + PAGE_SIZE).forEach((menu) => grid.append(createMenuItem(menu)));
  }

  renderPagination(totalPages, focusPager);
}

function createMenuItem(menu) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu-item' + (menu.is_available ? '' : ' is-soldout');
  btn.setAttribute('aria-haspopup', 'dialog');

  btn.append(
    createEl('span', 'menu-item-cat', CATEGORY_LABEL[menu.category] || menu.category),
    createEl('span', 'menu-item-name', menu.name),
    createEl('span', 'menu-item-price', formatPrice(menu.price))
  );
  if (menu.is_signature) btn.append(createEl('span', 'menu-item-badge', '시그니처'));
  if (!menu.is_available) btn.append(createEl('span', 'menu-item-soldout', '품절'));

  btn.addEventListener('click', () => openMenuDialog(menu));
  li.append(btn);
  return li;
}

function renderPagination(totalPages, focusPager) {
  const nav = document.getElementById('menu-pagination');
  nav.replaceChildren();
  nav.hidden = totalPages <= 1;
  if (totalPages <= 1) return;

  const current = menuState.page;
  const makeBtn = (label, target, { ariaLabel, disabled, isCurrent } = {}) => {
    const b = createEl('button', 'page-btn', label);
    b.type = 'button';
    if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
    if (isCurrent) b.setAttribute('aria-current', 'page');
    b.disabled = !!disabled;
    b.addEventListener('click', () => goToPage(target));
    return b;
  };

  nav.append(makeBtn('‹', current - 1, { ariaLabel: '이전 페이지', disabled: current === 1 }));
  for (let p = 1; p <= totalPages; p++) {
    nav.append(makeBtn(String(p), p, { ariaLabel: `${p} 페이지`, isCurrent: p === current }));
  }
  nav.append(makeBtn('›', current + 1, { ariaLabel: '다음 페이지', disabled: current === totalPages }));

  if (focusPager) nav.querySelector('[aria-current="page"]').focus();
}

function goToPage(page) {
  renderMenuPage(page, { focusPager: true });
  // 메뉴판 윗부분이 화면 위로 지나가 있으면 메뉴판 처음으로 스크롤
  const board = document.getElementById('menu-board');
  if (board.getBoundingClientRect().top < 0) board.scrollIntoView({ block: 'start' });
}

function showMenuError(message) {
  const grid = document.getElementById('menu-grid');
  grid.replaceChildren(createStatus(message));
  document.getElementById('menu-pagination').hidden = true;
  document.getElementById('signature').hidden = true;
  document.getElementById('menu-layout').classList.add('menu-layout--full');
}

function createStatus(text) {
  return createEl('li', 'menu-status', text);
}

// ---------- 메뉴 설명 팝업 ----------
function setupMenuDialog() {
  const dialog = document.getElementById('menu-dialog');
  if (!dialog) return;
  document.getElementById('menu-dialog-close').addEventListener('click', () => dialog.close());
  // 팝업 바깥(어두운 배경)을 누르면 닫기
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}

function openMenuDialog(menu) {
  const dialog = document.getElementById('menu-dialog');
  const img = document.getElementById('menu-dialog-img');
  const imgSrc = resolveImage(menu.image_url);

  img.hidden = !imgSrc;
  img.src = imgSrc || '';
  img.alt = imgSrc ? menu.name : '';

  document.getElementById('menu-dialog-cat').textContent = CATEGORY_LABEL[menu.category] || menu.category;
  document.getElementById('menu-dialog-name').textContent = menu.name;
  document.getElementById('menu-dialog-price').textContent = formatPrice(menu.price);
  document.getElementById('menu-dialog-soldout').hidden = menu.is_available;
  document.getElementById('menu-dialog-desc').textContent = menu.description || '아직 설명이 없어요.';

  dialog.showModal();
}

// ---------- 작은 도우미 ----------
function createEl(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text; // DB 내용은 항상 textContent로 (HTML로 해석하지 않음)
  return el;
}

function formatPrice(price) {
  return `${Number(price).toLocaleString('ko-KR')}원`;
}

// DB에는 'images/xxx.jpg'처럼 저장 → 페이지 위치에 맞게 앞에 경로를 붙임 (Plan B는 '../')
function resolveImage(url) {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return menuState.imageBase + url;
}

// =========================================================
// 우측 상단 로그인 / 로그아웃 (Supabase Auth)
//  - 로그아웃 상태: [로그인] 버튼 → pages/login.html
//  - 로그인 상태: "아이디님" + [로그아웃] 버튼
// =========================================================
async function setupAuthBox() {
  if (!document.getElementById('auth-box')) return;

  let client;
  try {
    client = getSupabaseClient();
  } catch (err) {
    return; // Supabase 설정 전이면 [로그인] 버튼만 그대로 보여 줌
  }

  const loginLink = document.getElementById('auth-login');
  const userBox = document.getElementById('auth-user');
  const render = (session) => {
    const loggedIn = !!session;
    loginLink.hidden = loggedIn;
    userBox.hidden = !loggedIn;
    if (loggedIn) {
      // 이메일 앞부분만 표시 (betterjk73@gmail.com → betterjk73님)
      const name = (session.user.email || '').split('@')[0] || '회원';
      document.getElementById('auth-name').textContent = `${name}님`;
    }
  };

  const { data } = await client.auth.getSession();
  render(data.session);
  client.auth.onAuthStateChange((_event, session) => render(session));

  document.getElementById('auth-logout').addEventListener('click', async () => {
    await client.auth.signOut();
  });
}
