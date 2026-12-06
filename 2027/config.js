// 호남고 2027학년도 과학과 교사 허브 — 설정 파일 (허브·교사 자료실 공용, 이 파일 하나만 고치면 됩니다)
// Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹)에서 복사한 값을 아래에 붙여 넣으세요.
// (README_설정.md 2단계 참고)
export const firebaseConfig = {
  apiKey: "AIzaSyCMaQ0mBw3WFRknz6D3Wkm1BIOZHjGXZQk",
  authDomain: "hn-sci-2027.firebaseapp.com",
  projectId: "hn-sci-2027",
  appId: "1:935242720578:web:d07e6e4835cae3c9c914db"
};

// 이 도메인의 구글 계정만 들어올 수 있습니다.
export const SCHOOL_DOMAIN = "honam.hs.kr";

// 관리자(허브 메뉴 관리·자료실 업로드·열람 요청 관리) 이메일 — firestore.rules의 admin() 목록과 똑같이 맞추세요.
export const ADMIN_EMAILS = ["zeroyoung@honam.hs.kr"];
