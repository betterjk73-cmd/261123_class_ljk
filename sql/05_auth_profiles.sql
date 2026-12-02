-- =========================================================
-- 05. 회원(로그인) 준비
-- 사용법: 전체 복사 → Supabase > SQL Editor > New query에 붙여넣기 → Run
--
-- 만드는 것
--  1) profiles 테이블 : 회원 아이디 저장 (아이디 중복 불가)
--  2) 가입하면 profiles에 아이디가 자동으로 저장되는 트리거
--  3) is_username_available() : 아이디 중복 확인용 함수
--     → 회원 목록은 밖에서 볼 수 없고, "있다/없다"만 알려줘요.
--
-- ※ SQL과 별개로 Supabase 화면에서 한 가지 설정이 필요해요.
--    Authentication > Sign In / Providers > Email > "Confirm email" 끄기
--    (아이디로 가입하는 방식이라 확인 메일을 받을 수 없기 때문)
-- =========================================================

-- 1) 회원 아이디 테이블
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{4,20}$'),  -- 영문 소문자·숫자·_ 4~20자
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 본인 정보만 읽을 수 있음 (다른 사람 아이디 목록은 볼 수 없음)
drop policy if exists "본인 프로필만 읽기" on public.profiles;
create policy "본인 프로필만 읽기"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);


-- 2) 회원가입하면 profiles에 아이디 자동 저장
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 3) 아이디 중복 확인 함수: 사용 가능하면 true, 이미 있으면 false
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles where username = lower(p_username)
  );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;
