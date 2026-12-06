// 허브 메뉴 데이터 계층 — Firestore hub_links / 데모(_demo/demo_links.json + sessionStorage)
// 화면(index.html / admin.html)은 이 store 인터페이스와 linkTarget()만 사용합니다.
// 문서 필드: { title, desc, url, tag, order, enabled }
import { startAuth as startCommon, demoJSON, IS_DEMO, ROOT } from './core.js';
export { IS_DEMO, isAdminEmail, esc } from './core.js';

export const HUB_COL = 'hub_links';

// [기본 메뉴 만들기]로 생성되는 처음 메뉴 (사용자 지시: 1개만)
export const DEFAULT_LINKS = [
  { title: '교사 자료실', desc: '2022 개정 교재 목록·열람 요청, 출판사 교사 자료실 안내', url: 'tlib/', tag: '자료', order: 10, enabled: true }
];

export function cleanLink(d) {
  return {
    title: String(d.title || '').trim(),
    desc: String(d.desc || '').trim(),
    url: String(d.url || '').trim(),
    tag: String(d.tag || '').trim(),
    order: Number.isFinite(+d.order) ? +d.order : 999,
    enabled: d.enabled !== false
  };
}

export function sortLinks(list) {
  return [...list].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.title).localeCompare(String(b.title), 'ko'));
}

// 허용 주소: http(s)://… 절대 주소 또는 허브 기준 상대 주소(tlib/ 등). 그 밖의 스킴(javascript: 등)은 거부
export function urlProblem(url) {
  const u = String(url || '').trim();
  if (!u) return '주소를 적어 주세요.';
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^https?:\/\//i.test(u)) return 'http(s):// 주소나 tlib/ 같은 상대 주소만 쓸 수 있습니다.';
  if (/^\/\//.test(u)) return '//로 시작하는 주소는 쓸 수 없습니다. https://를 붙여 주세요.';
  return '';
}

// 실제 이동 주소. 상대 주소는 허브 루트 기준으로 풀고, 데모 모드면 ?demo=1을 이어 붙임
export function linkTarget(url) {
  if (urlProblem(url)) return null;
  const u = String(url).trim();
  if (/^https?:\/\//i.test(u)) return { href: u, external: true };
  const abs = new URL(u, ROOT);
  if (IS_DEMO && abs.origin === location.origin) abs.searchParams.set('demo', '1');
  return { href: abs.href, external: false };
}

/* ---------------- 실제 모드 ---------------- */
function makeFirestoreStore(fs, db) {
  const { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch, serverTimestamp } = fs;
  return {
    listLinks: async () => (await getDocs(collection(db, HUB_COL))).docs.map(d => ({ _id: d.id, ...d.data() })),
    addLink: (d) => addDoc(collection(db, HUB_COL), { ...cleanLink(d), updatedAt: serverTimestamp() }),
    updateLink: (id, d) => updateDoc(doc(db, HUB_COL, id), { ...cleanLink(d), updatedAt: serverTimestamp() }),
    deleteLink: (id) => deleteDoc(doc(db, HUB_COL, id)),
    // changes: [{id, order}]
    setOrders: async (changes) => {
      const b = writeBatch(db);
      changes.forEach(c => b.update(doc(db, HUB_COL, c.id), { order: c.order }));
      await b.commit();
    }
  };
}

/* ---------------- 데모 모드 (Firestore를 건드리지 않음, 탭을 닫으면 사라짐) ---------------- */
function makeDemoStore() {
  const KEY = 'hub_demo_links';
  let cache = null;
  const load = async () => {
    if (cache) return cache;
    try { const s = sessionStorage.getItem(KEY); if (s) return (cache = JSON.parse(s)); } catch {}
    const arr = await demoJSON('_demo/demo_links.json');
    cache = (Array.isArray(arr) ? arr : []).map((d, i) => ({ _id: d.id || 'd' + (i + 1), ...cleanLink(d) }));
    return cache;
  };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(cache)); } catch {} };
  let seq = Date.now() % 100000;
  return {
    listLinks: async () => (await load()).map(x => ({ ...x })),
    addLink: async (d) => { await load(); cache.push({ _id: 'n' + seq++, ...cleanLink(d) }); save(); },
    updateLink: async (id, d) => { await load(); const i = cache.findIndex(x => x._id === id); if (i >= 0) cache[i] = { _id: id, ...cleanLink(d) }; save(); },
    deleteLink: async (id) => { await load(); cache = cache.filter(x => x._id !== id); save(); },
    setOrders: async (changes) => { await load(); changes.forEach(c => { const x = cache.find(y => y._id === c.id); if (x) x.order = c.order; }); save(); }
  };
}

/* handlers: { onUser(user, store), onSignedOut(msg?), onError(msg), onNotConfigured() } */
export function startAuth(handlers) {
  return startCommon(handlers, { firestore: makeFirestoreStore, demo: makeDemoStore });
}
