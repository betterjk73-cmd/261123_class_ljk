-- =========================================================
-- 06. 아이디 → "이메일 아이디" 방식으로 바꾸기
-- 사용법: 전체 복사 → Supabase > SQL Editor > New query에 붙여넣기 → Run
-- 05번을 이미 실행한 경우 이 파일을 실행하세요. (여러 번 실행해도 안전)
--
-- 바뀌는 것
--  1) profiles 테이블의 username 칸 → email 칸 (이메일 형식만 허용)
--  2) 가입하면 profiles에 "이메일"이 자동 저장되도록 트리거 수정
--  3) 중복 확인 함수: is_username_available → is_email_available
-- =========================================================

-- 1) username 칸 이름을 email로 변경 (이미 바꿨으면 건너뜀)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'username'
  ) then
    alter table public.profiles rename column username to email;
  end if;
end $$;

-- 예전 규칙(영문·숫자 4~20자) 제거
alter table public.profiles drop constraint if exists profiles_username_check;

-- 이미 가입된 테스트 계정이 있다면, 실제 로그인 이메일로 채워 넣기
update public.profiles p
set email = lower(u.email)
from auth.users u
where u.id = p.id and p.email is distinct from lower(u.email);

-- 새 규칙: 이메일 형식만 허용
alter table public.profiles drop constraint if exists profiles_email_check;
alter table public.profiles
  add constraint profiles_email_check check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');


-- 2) 가입하면 profiles에 이메일 자동 저장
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
--    (회원 목록은 밖에서 볼 수 없고 "있다/없다"만 알려줌)
drop function if exists public.is_username_available(text);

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
