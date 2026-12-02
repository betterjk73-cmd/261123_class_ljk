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
  url: 'https://YOUR-PROJECT-ID.supabase.co',
  key: 'YOUR-PUBLISHABLE-KEY',

  // 로그인용 내부 이메일 도메인 (아이디 → 아이디@이 값). 보통은 바꾸지 않아도 돼요.
  // 회원가입 때 "이메일 형식" 관련 오류가 나면 다른 도메인으로 바꿔 보세요.
  authEmailDomain: 'mellowbean.local',
};
