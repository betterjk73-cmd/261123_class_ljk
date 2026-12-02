-- =========================================================
-- 01. 메뉴 테이블 만들기
-- 사용법: 전체 복사 → Supabase > SQL Editor > New query에 붙여넣기 → Run
-- 여러 번 실행해도 안전해요. (이미 있으면 건너뜀)
-- =========================================================

create table if not exists public.menus (
  id            bigint generated always as identity primary key,

  -- 메뉴판의 분류: 'coffee'(커피) / 'non-coffee'(논커피) / 'dessert'(디저트)
  category      text    not null check (category in ('coffee', 'non-coffee', 'dessert')),

  name          text    not null unique,              -- 메뉴 이름 (중복 불가)
  price         integer not null check (price >= 0),  -- 가격 (원, 숫자만)

  description   text,                                 -- 설명 (시그니처 카드에 표시)
  image_url     text,                                 -- 사진 파일 경로 (예: images/tiramisu.jpg)

  is_signature  boolean not null default false,       -- 시그니처 메뉴 여부
  is_available  boolean not null default true,        -- 판매 중 여부 (false = 품절)
  sort_order    integer not null default 0,           -- 같은 분류 안에서의 순서 (작을수록 위)

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 보안(RLS) 바로 켜기 — 읽기 허용 규칙은 03번 파일에서 추가
alter table public.menus enable row level security;

-- 수정할 때마다 updated_at(수정 시각)이 자동으로 바뀌게 하기
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger menus_set_updated_at
  before update on public.menus
  for each row execute function public.set_updated_at();
