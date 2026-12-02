-- =========================================================
-- 02. 지금 사이트에 있는 메뉴 넣기
-- 사용법: 01번을 실행한 뒤, 전체 복사 → SQL Editor에 붙여넣기 → Run
-- 같은 이름의 메뉴가 이미 있으면 건너뛰어서, 여러 번 실행해도 중복되지 않아요.
-- =========================================================

insert into public.menus
  (category, name, price, sort_order, is_signature, description, image_url)
values
  -- 커피
  ('coffee',     '아메리카노',      4000, 1, false, null, null),
  ('coffee',     '카페라떼',        4800, 2, false, null, null),
  ('coffee',     '오늘의 핸드드립', 5500, 3, false, null, null),
  ('coffee',     '바닐라 빈 라떼',  5300, 4, false, null, null),

  -- 논커피 (딸기라떼 = 시그니처)
  ('non-coffee', '딸기라떼',        6500, 1, true,
     '생딸기를 듬뿍 으깨 넣은 분홍빛 라떼. 우리 가게 색이 바로 이 색이에요.',
     'images/strawberry-latte.jpg'),
  ('non-coffee', '시트러스 에이드', 5800, 2, false,
     '귤·레몬·자몽을 매일 아침 짜서 탄산에 톡. 우리 가게 귤색이 바로 이 색이에요.',
     'images/citrus-ade.jpg'),
  ('non-coffee', '자몽 에이드',     5800, 3, false, null, null),
  ('non-coffee', '밀크티',          5500, 4, false, null, null),

  -- 디저트
  ('dessert',    '티라미수',        6800, 1, false, null, 'images/tiramisu.jpg'),
  ('dessert',    '초코칩 쿠키',     2800, 2, false, null, null),
  ('dessert',    '버터 스콘',       3500, 3, false, null, null)

on conflict (name) do nothing;

-- 확인: 분류별 → 순서대로 보기
select category, sort_order, name, price, is_signature, is_available
from public.menus
order by category, sort_order;
