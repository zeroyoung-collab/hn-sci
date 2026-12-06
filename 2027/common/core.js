// 호남고 2027학년도 과학과 교사 허브 — 공용 로그인 계층 (허브·교사 자료실 공용)
// 각 화면은 자기 데이터 계층(store)을 만드는 함수만 넘기고, 로그인·도메인 검사는 여기서 한 번에 처리합니다.
// 실제 모드 = Firebase Auth + Firestore, 데모 모드(?demo=1) = 로컬 _demo/*.json + 메모리(저장 안 됨)
// 같은 Firebase 프로젝트·같은 주소(origin)를 쓰므로 허브에서 한 번 로그인하면 자료실도 그대로 열립니다.
import { firebaseConfig, SCHOOL_DOMAIN, ADMIN_EMAILS } from '../config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export const IS_DEMO = new URLSearchParams(location.search).get('demo') === '1';

// 허브 루트 기준 경로(데모 JSON 등). common/ 의 한 단계 위 = 허브 루트
export const ROOT = new URL('../', import.meta.url).href;

export function isConfigured() {
  const c = firebaseConfig || {};
  const bad = v => !v || /YOUR_|\.\.\./.test(String(v));
  return !bad(c.apiKey) && !bad(c.projectId) && !bad(c.appId) && !bad(c.authDomain);
}

export function isSchoolEmail(email) {
  return typeof email === 'string' && email.toLowerCase().endsWith('@' + SCHOOL_DOMAIN.toLowerCase());
}

export function isAdminEmail(email) {
  if (!email) return false;
  return ADMIN_EMAILS.map(e => e.toLowerCase()).includes(email.toLowerCase());
}

export const DOMAIN_MSG = `호남고 계정(@${SCHOOL_DOMAIN})으로만 들어올 수 있습니다.`;

function authErrorMessage(e) {
  const code = (e && e.code) || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  if (code === 'auth/popup-blocked') return '로그인 창이 차단되었습니다. 브라우저의 팝업 차단을 해제한 뒤 다시 눌러 주세요.';
  if (code === 'auth/unauthorized-domain') return '이 주소가 Firebase의 승인된 도메인에 없습니다. 관리자에게 알려 주세요(README 4단계).';
  if (code === 'auth/operation-not-allowed') return 'Firebase에서 Google 로그인이 꺼져 있습니다. 관리자에게 알려 주세요(README 3단계).';
  if (code === 'auth/network-request-failed') return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.';
  return '로그인 중 문제가 생겼습니다. (' + (code || (e && e.message) || '알 수 없음') + ')';
}

/* ---------------- 실제 모드 ---------------- */
async function startFirebase(handlers, makeStore) {
  const [appM, authM, fs] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js')
  ]);
  const app = appM.initializeApp(firebaseConfig);
  const auth = authM.getAuth(app);
  const db = fs.getFirestore(app);
  const provider = new authM.GoogleAuthProvider();
  provider.setCustomParameters({ hd: SCHOOL_DOMAIN, prompt: 'select_account' });

  const store = makeStore(fs, db);

  authM.onAuthStateChanged(auth, async user => {
    if (!user) { handlers.onSignedOut(); return; }
    if (!isSchoolEmail(user.email) || !user.emailVerified) {
      await authM.signOut(auth);
      handlers.onSignedOut(DOMAIN_MSG + (user.email ? ` (시도한 계정: ${user.email})` : ''));
      return;
    }
    handlers.onUser({ email: user.email, name: user.displayName || '' }, store);
  });

  return {
    signIn: async () => {
      try { await authM.signInWithPopup(auth, provider); }
      catch (e) { const m = authErrorMessage(e); if (m) handlers.onError(m); }
    },
    signOut: () => authM.signOut(auth)
  };
}

/* ---------------- 진입점 ----------------
 handlers: { onUser(user, store), onSignedOut(msg?), onError(msg), onNotConfigured() }
 stores:   { firestore(fs, db) → store, demo() → store } */
export async function startAuth(handlers, stores) {
  if (IS_DEMO) {
    const store = stores.demo();
    const user = { email: 'demo.teacher@honam.hs.kr', name: '데모 교사', demo: true };
    setTimeout(() => handlers.onUser(user, store), 0);
    return { signIn: () => handlers.onUser(user, store), signOut: () => { location.href = location.pathname; } };
  }
  if (!isConfigured()) {
    handlers.onNotConfigured();
    return { signIn: () => handlers.onNotConfigured(), signOut: () => {} };
  }
  try {
    return await startFirebase(handlers, stores.firestore);
  } catch (e) {
    handlers.onError('Firebase를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요. (' + (e.message || e) + ')');
    return { signIn: () => {}, signOut: () => {} };
  }
}

export async function demoJSON(path) {
  try { const r = await fetch(ROOT + path); return r.ok ? r.json() : []; } catch { return []; }
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmtTime(t) {
  if (!t) return '방금';
  const d = typeof t.toDate === 'function' ? t.toDate() : new Date(t);
  if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}. ${d.getDate()}. ${p(d.getHours())}:${p(d.getMinutes())}`;
}
