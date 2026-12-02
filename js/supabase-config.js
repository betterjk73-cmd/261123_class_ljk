// =========================================================
// Supabase 연결 설정 (Plan A · Plan B 공통)
//
// 어디서 찾나요?
//   Supabase 대시보드 > 왼쪽 아래 톱니바퀴(Project Settings)
//   - url : Data API 메뉴의 "Project URL"   (https://xxxx.supabase.co)
//   - key : API Keys 메뉴의 "Publishable key" (sb_publishable_... )
//           예전 화면이면 "anon public" 키 (eyJ... 로 시작)
//
// 주의!
//   - 여기에는 "공개용" 키만 넣으세요. 03_security_policy.sql 덕분에 읽기만 가능해요.
//   - "secret" 키 / "service_role" 키는 절대 넣지 마세요. (DB 전체 권한)
// =========================================================

window.MELLOW_SUPABASE = {
  url: 'https://gilsizrkfvterkgiluwl.supabase.co',
  key: 'sb_publishable_rhhPimdidVGflEGTSdlcnA_yd1jYv7Y',
};
