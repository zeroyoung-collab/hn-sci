// 호남고 과학과 교사 자료실 — 데이터 계층 (로그인은 ../common/core.js 공용)
// 화면(index.html / admin.html)은 이 파일의 store 인터페이스만 사용합니다.
// 실제 모드 = Firestore tlib_* 컬렉션, 데모 모드(?demo=1) = 허브 루트 _demo/*.json + 메모리(저장 안 됨)
import { startAuth as startCommon, demoJSON } from '../common/core.js';
export { IS_DEMO, isConfigured, isSchoolEmail, isAdminEmail, DOMAIN_MSG, esc, fmtTime } from '../common/core.js';

export const COL = { books: 'tlib_books', publishers: 'tlib_publishers', requests: 'tlib_requests' };

/* ---------------- 실제 모드 ---------------- */
function makeFirestoreStore(fs, db) {
  const { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, where, orderBy,
          serverTimestamp, writeBatch } = fs;
  const list = async (name) => (await getDocs(collection(db, name))).docs.map(d => ({ _id: d.id, ...d.data() }));
  return {
    listBooks: () => list(COL.books),
    listPublishers: () => list(COL.publishers),
    addRequest: (req) => addDoc(collection(db, COL.requests), { ...req, status: '대기', createdAt: serverTimestamp() }),
    myRequests: async (email) => {
      const s = await getDocs(query(collection(db, COL.requests), where('email', '==', email)));
      return s.docs.map(d => ({ _id: d.id, ...d.data() }));
    },
    allRequests: async () => {
      const s = await getDocs(query(collection(db, COL.requests), orderBy('createdAt', 'desc')));
      return s.docs.map(d => ({ _id: d.id, ...d.data() }));
    },
    setRequestStatus: (id, status) => updateDoc(doc(db, COL.requests, id), { status }),
    deleteRequest: (id) => deleteDoc(doc(db, COL.requests, id)),
    listIds: async (name) => (await getDocs(collection(db, name))).docs.map(d => d.id),
    // items: [{id, data}], deleteIds: [id] — 400건씩 나눠 batch 커밋
    writeCollection: async (name, items, deleteIds, onProgress) => {
      const ops = [
        ...items.map(it => b => b.set(doc(db, name, it.id), it.data)),
        ...deleteIds.map(id => b => b.delete(doc(db, name, id)))
      ];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        ops.slice(i, i + 400).forEach(f => f(b));
        await b.commit();
        onProgress && onProgress(Math.min(i + 400, ops.length), ops.length);
      }
    }
  };
}

/* ---------------- 데모 모드 (Firestore를 건드리지 않음) ---------------- */
function makeDemoStore() {
  const json = demoJSON;
  const now = Date.now();
  const ts = (ms) => ({ toDate: () => new Date(ms) });
  let requests = [
    { _id: 'r1', bookId: 'demo-a', bookTitle: '(데모) 샘플 교재 A', email: 'kim.teacher@honam.hs.kr', name: '김교사', when: '12월 둘째 주 점심시간', memo: '', status: '대기', createdAt: ts(now - 3600e3) },
    { _id: 'r2', bookId: 'demo-b', bookTitle: '(데모) 샘플 교재 B', email: 'demo.teacher@honam.hs.kr', name: '데모 교사', when: '방학 전', memo: '2단원만 보면 됩니다', status: '완료', createdAt: ts(now - 86400e3 * 2) }
  ];
  let seq = 3;
  return {
    listBooks: () => json('_demo/demo_books.json').then(a => a.map(b => ({ _id: b.id, ...b }))),
    listPublishers: () => json('_demo/demo_publishers.json').then(a => a.map((p, i) => ({ _id: 'p' + String(i + 1).padStart(2, '0'), order: i, ...p }))),
    addRequest: async (req) => { requests.unshift({ _id: 'r' + seq++, ...req, status: '대기', createdAt: ts(Date.now()) }); },
    myRequests: async (email) => requests.filter(r => r.email === email),
    allRequests: async () => [...requests].sort((a, b) => b.createdAt.toDate() - a.createdAt.toDate()),
    setRequestStatus: async (id, status) => { const r = requests.find(x => x._id === id); if (r) r.status = status; },
    deleteRequest: async (id) => { requests = requests.filter(x => x._id !== id); },
    listIds: async (name) => name === COL.books ? (await json('_demo/demo_books.json')).map(b => b.id) : ['p01', 'p02', 'p03'],
    writeCollection: async (name, items, deleteIds, onProgress) => { onProgress && onProgress(items.length + deleteIds.length, items.length + deleteIds.length); }
  };
}

/* ---------------- 진입점 ----------------
 handlers: { onUser(user, store), onSignedOut(msg?), onError(msg), onNotConfigured() } */
export function startAuth(handlers) {
  return startCommon(handlers, { firestore: makeFirestoreStore, demo: makeDemoStore });
}
