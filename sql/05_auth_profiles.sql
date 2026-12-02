-- =========================================================
-- 05. 회원(로그인) 준비 — 이메일을 아이디로 사용
-- 사용법: 전체 복사 → Supabase > SQL Editor > New query에 붙여넣기 → Run
-- (예전 버전의 05번을 이미 실행했다면 06_email_login.sql을 실행하세요)
--
-- 만드는 것
--  1) profiles 테이블 : 회원 이메일 저장 (중복 불가)
--  2) 가입하면 profiles에 이메일이 자동으로 저장되는 트리거
--  3) is_email_available() : 이메일(아이디) 중복 확인용 함수
--     → 회원 목록은 밖에서 볼 수 없고, "있다/없다"만 알려줘요.
--
-- ※ 연습용으로는 Supabase 화면에서 "Confirm email"을 꺼 두면 편해요.
--    Authentication > Sign In / Providers > Email > Confirm email 끄기
--    (켜 두면 가입 후 메일의 인증 링크를 눌러야 로그인할 수 있어요)
-- =========================================================

-- 1) 회원 테이블
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 본인 정보만 읽을 수 있음
drop policy if exists "본인 프로필만 읽기" on public.profiles;
create policy "본인 프로필만 읽기"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);


-- 2) 회원가입하면 profiles에 이메일 자동 저장
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(new.email));
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 3) 이메일 중복 확인 함수: 사용 가능하면 true, 이미 가입돼 있으면 false
create or replace function public.is_email_available(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from auth.users where lower(email) = lower(trim(p_email))
  );
$$;

grant execute on function public.is_email_available(text) to anon, authenticated;
