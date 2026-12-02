-- =========================================================
-- 03. 보안 설정: 방문자는 "읽기만" 가능하게
-- 사용법: 02번 다음에 전체 복사 → SQL Editor에 붙여넣기 → Run
--
-- 왜 필요한가요?
--  사이트에 넣는 공개 키(anon / publishable key)는 누구나 볼 수 있어요.
--  이 설정이 없으면 그 키로 메뉴를 지우거나 가격을 바꿀 수도 있어요.
--  RLS(행 단위 보안)를 켜고 "읽기(select)"만 허락해 두면,
--  방문자는 메뉴를 보기만 하고, 수정은 Supabase 대시보드에서만 할 수 있어요.
-- =========================================================

-- RLS 켜기 (켜는 순간 기본값은 "아무것도 못 함")
alter table public.menus enable row level security;

-- 방문자(anon)·로그인 회원(authenticated)에게 "읽기" 권한 부여
-- (최근 Supabase 프로젝트는 이 줄이 없으면 "permission denied for table menus" 오류가 나요)
grant select on public.menus to anon, authenticated;

-- 누구나 메뉴를 읽을 수 있게 허락 (추가·수정·삭제는 허락하지 않음)
drop policy if exists "누구나 메뉴 읽기 가능" on public.menus;
create policy "누구나 메뉴 읽기 가능"
  on public.menus
  for select
  to anon, authenticated
  using (true);
