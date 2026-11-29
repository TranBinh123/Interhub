// ============================================
// firestore-sync.js — Đồng bộ dữ liệu dùng chung với Firestore
// ============================================
// Đang đồng bộ:
//   interns          — SVTT (đọc theo quyền từng vai trò)
//   periods          — kỳ đánh giá (mọi tài khoản đã duyệt đọc; HR/Admin ghi)
//   tickets          — phiếu đánh giá (đọc theo vai trò; ghi theo Rules từng vai trò)
//   schoolCommittee  — Tổ CTSV phụ trách từng trường (collection school_committees)
//   departments     — danh mục bộ phận (mọi tài khoản đã duyệt đọc; HR/Admin ghi)
//
// Đọc: layout.js gọi các hàm load* khi mở trang, rồi đưa kết quả vào kho mô phỏng (applyRemoteCollection).
// Ghi: mỗi lần demo-store ghi, hook so sánh bản trước và bản sau, chỉ gửi document đã đổi.
//      Thay đổi bị Rules từ chối (ví dụ người hướng dẫn chạm vào trường không được phép) chỉ bị bỏ qua
//      riêng từng document, không làm hỏng các thay đổi khác.

import "./auth.js"; // khởi tạo Firebase app trước khi gọi getFirestore()
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
  updateDoc,
  increment
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { applyRemoteCollection, setPersistHook, syncMembers, DEFAULT_DEPARTMENTS } from "./demo-store.js";
import { announce } from "./components/messages.js";

// key trong kho mô phỏng → cấu hình đồng bộ
// toDoc: chuyển giá trị trong kho thành nội dung document (mặc định: giữ nguyên)
const SYNCED = {
  interns: { col: "interns" },
  periods: { col: "periods" },
  tickets: { col: "tickets" },
  departments: { col: "departments" },
  schoolCommittee: {
    col: "school_committees",
    toDoc: (id, uid) => ({ school: id, committeeUid: uid })
  }
};

const STATS_COL = "dept_stats";
const COMMITTEE_STATS = "committee_stats"; // số phiếu chưa chốt theo từng thành viên Tổ CTSV
const BATCH_LIMIT = 400; // Firestore cho tối đa 500 thao tác mỗi batch

const db = getFirestore();
let queue = Promise.resolve();
let lastError = "";
// Chỉ HR/Admin được ghi danh mục bộ phận lên Firestore
let writerIsHR = false;

// Bỏ giá trị undefined (Firestore không nhận), giữ null
function plain(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

// So sánh nhanh: dữ liệu trong kho đều được tạo và ghi theo cùng một cách nên thứ tự khóa ổn định
function jsonOf(value) {
  return value === undefined ? "" : JSON.stringify(value);
}

function validId(id) {
  return typeof id === "string" && id.length > 0 && !id.includes("/");
}

// Các mục có giá trị (bỏ null/undefined, nghĩa là đã gỡ)
function present(map) {
  const out = {};
  for (const [id, value] of Object.entries(map || {})) {
    if (value !== null && value !== undefined) out[id] = value;
  }
  return out;
}

// Danh sách thao tác: document mới hoặc đổi là set, document bị gỡ là delete
function diffCollection(key, prev, next) {
  const cfg = SYNCED[key];
  const before = present(prev?.[key]);
  const after = present(next?.[key]);
  const toDoc = cfg.toDoc || ((id, value) => value);
  const ops = [];
  for (const id of Object.keys(after)) {
    if (jsonOf(toDoc(id, before[id])) !== jsonOf(toDoc(id, after[id]))) {
      ops.push({ col: cfg.col, id, data: toDoc(id, after[id]) });
    }
  }
  for (const id of Object.keys(before)) {
    if (!(id in after)) ops.push({ col: cfg.col, id, remove: true });
  }
  return ops;
}

async function commitChunk(ops) {
  const batch = writeBatch(db);
  for (const op of ops) {
    const ref = op.path ? doc(db, ...op.path.split("/")) : doc(db, op.col, op.id);
    if (op.remove) batch.delete(ref);
    else if (op.incFields) {
      const change = { updatedAt: new Date().toISOString() };
      for (const [field, delta] of Object.entries(op.incFields)) change[field] = increment(delta);
      batch.update(ref, change);
    }
    else batch.set(ref, plain(op.data));
  }
  await batch.commit();
}

// Gửi theo lô; nếu lô bị từ chối thì thử từng document để tách riêng phần bị chặn
async function commit(ops) {
  const rejected = [];
  for (let start = 0; start < ops.length; start += BATCH_LIMIT) {
    const chunk = ops.slice(start, start + BATCH_LIMIT).filter(op => {
      if (op.path ? op.path.split("/").every(Boolean) : validId(op.id)) return true;
      rejected.push(op);
      return false;
    });
    try {
      await commitChunk(chunk);
    } catch (batchError) {
      for (const op of chunk) {
        try {
          await commitChunk([op]);
        } catch (error) {
          rejected.push({ ...op, error });
        }
      }
    }
  }
  return rejected;
}

function friendlyError(error) {
  if (error?.code === "permission-denied") {
    return "Một số thay đổi không được lưu vì tài khoản này không có quyền. Tải lại trang để xem dữ liệu thật.";
  }
  return `Không lưu được dữ liệu lên Firestore: ${error?.message || error}`;
}

// ---------- Số liệu tổng quan (dept_stats) ----------
// dept_stats/{kỳ__bộ phận}: tổng phiếu và số đã chốt của bộ phận (HR và TBP đọc)
// dept_stats/{kỳ__bộ phận}/evaluators/{người đánh giá}: cùng số liệu theo người hướng dẫn / TBP (TBP đọc)
// Không có điểm, nhận xét hay tên SVTT.
export function statsId(periodId, department) {
  return `${periodId}__${department || "_"}`;
}

function evaluatorKey(t) {
  return t.evaluatorUid || (t.evaluatorAssigned ? "_tbp" : "_none");
}

function evaluatorName(t) {
  return t.evaluatorName || (t.evaluatorAssigned ? "Trưởng bộ phận" : "Chưa giao");
}

// Toàn bộ số liệu: { "đường dẫn document": dữ liệu }
export function computeDeptStats(tickets) {
  const out = {};
  for (const t of Object.values(tickets || {})) {
    if (!t || !t.periodId) continue;
    const parent = `${STATS_COL}/${statsId(t.periodId, t.department)}`;
    const child = `${parent}/evaluators/${evaluatorKey(t)}`;
    const base = { periodId: t.periodId, department: t.department || "" };
    if (!out[parent]) out[parent] = { ...base, total: 0, finalized: 0 };
    if (!out[child]) out[child] = { ...base, name: evaluatorName(t), total: 0, finalized: 0 };
    out[parent].total += 1;
    out[child].total += 1;
    if (t.status === "da_chot") {
      out[parent].finalized += 1;
      out[child].finalized += 1;
    }
    // Tổ CTSV: số phiếu được giao cho từng thành viên mà chưa chốt
    if (t.committeeUid && t.status !== "da_chot") {
      const cpath = `${COMMITTEE_STATS}/${t.periodId}__${t.committeeUid}`;
      if (!out[cpath]) out[cpath] = { periodId: t.periodId, committeeUid: t.committeeUid, name: t.committeeName || "Tổ CTSV", pending: 0 };
      out[cpath].pending += 1;
    }
  }
  return out;
}

// So hai bản số liệu theo đường dẫn; chỉ so các trường có trong bản mới (bỏ qua updatedAt)
function diffStats(prevMap, nextMap) {
  const ops = [];
  for (const [path, data] of Object.entries(nextMap)) {
    const old = prevMap[path];
    const same = !!old && Object.keys(data).every(k => jsonOf(old[k]) === jsonOf(data[k]));
    if (!same) ops.push({ path, data });
  }
  for (const path of Object.keys(prevMap)) {
    if (!(path in nextMap)) ops.push({ path, remove: true });
  }
  return ops;
}

// HR/Admin: tính lại toàn bộ số liệu từ phiếu.
// Tổ CTSV: khi phiếu vừa chuyển sang đã chốt, tăng số của bộ phận (bắt buộc)
// và của người đánh giá (phụ: nếu chưa có document thì HR sẽ tính lại khi mở ứng dụng).
function statsOps(prev, next) {
  if (writerIsHR) {
    return diffStats(computeDeptStats(prev?.tickets), computeDeptStats(next?.tickets));
  }
  const before = prev?.tickets || {};
  const ops = [];
  for (const [id, t] of Object.entries(next?.tickets || {})) {
    const old = before[id];
    if (!t || !t.periodId || t.status !== "da_chot" || (old && old.status === "da_chot")) continue;
    const parent = `${STATS_COL}/${statsId(t.periodId, t.department)}`;
    ops.push({ path: parent, incFields: { finalized: 1 } });
    ops.push({ path: `${parent}/evaluators/${evaluatorKey(t)}`, incFields: { finalized: 1 }, optional: true });
    if (t.committeeUid) {
      ops.push({ path: `${COMMITTEE_STATS}/${t.periodId}__${t.committeeUid}`, incFields: { pending: -1 }, optional: true });
    }
  }
  return ops;
}

function onWrite(prev, next) {
  const keys = Object.keys(SYNCED).filter(key => key !== "departments" || writerIsHR);
  const ops = keys.flatMap(key => diffCollection(key, prev, next)).concat(statsOps(prev, next));
  if (!ops.length) return;
  queue = queue
    .then(() => commit(ops))
    .then(
      rejected => {
        // Phần phụ (số theo người đánh giá) không báo cho người dùng
        const real = rejected.filter(op => !op.optional);
        lastError = real.length ? friendlyError(real[0].error) : "";
        if (real.length) {
          console.error("[InternHub] Thay đổi bị từ chối:", real);
          // Báo ngay cho người dùng, không để thay đổi chỉ nằm trên máy
          try {
            announce(`${lastError} (${real.length} thay đổi chưa lưu)`, "error");
          } catch (error) {
            // không có vùng thông báo trên trang này
          }
        }
      },
      error => {
        lastError = friendlyError(error);
        console.error("[InternHub]", lastError, error);
      }
    );
}

setPersistHook(onWrite);

// Chờ các lượt ghi đang xếp hàng xong trước khi đọc lại (tránh đọc đè lên dữ liệu vừa sửa)
export function waitForSync() {
  return queue;
}

export function internSyncError() {
  return lastError;
}

// Đọc SVTT theo quyền của tài khoản. Trả về null nếu vai trò không được đọc SVTT.
export async function loadInternsFromFirestore(profile, uid) {
  await waitForSync();
  if (!profile || !uid) return null;

  const col = collection(db, "interns");
  const role = profile.role;
  const isAdmin = role === "admin" || profile.adminGranted === true;

  let q = null;
  if (isAdmin || role === "hr") {
    q = col;
  } else if (role === "mentor") {
    q = query(col, where("evaluatorUid", "==", uid));
  } else if (role === "supervisor" && profile.department) {
    q = query(col, where("department", "==", profile.department));
  }
  if (!q) return null;
  return docsToMap(await getDocs(q));
}

// Đọc phiếu theo quyền: HR/Admin xem tất cả; người hướng dẫn xem phiếu mình chấm;
// TBP xem phiếu bộ phận đang chờ duyệt, chưa bắt đầu và phiếu tự đánh giá; Tổ CTSV xem phiếu được giao.
export async function loadTicketsFromFirestore(profile, uid) {
  await waitForSync();
  if (!profile || !uid) return null;

  const col = collection(db, "tickets");
  const role = profile.role;
  const isAdmin = role === "admin" || profile.adminGranted === true;
  const dept = profile.department;

  let queries = null;
  if (isAdmin || role === "hr") {
    queries = [col];
  } else if (role === "mentor") {
    queries = [query(col, where("evaluatorUid", "==", uid))];
  } else if (role === "supervisor" && dept) {
    // Chỉ các phiếu thuộc bước của TBP (khớp Rules). Số liệu tổng quan lấy từ dept_stats.
    queries = [
      query(col, where("department", "==", dept), where("status", "==", "cho_truong_bo_phan")),
      query(col, where("department", "==", dept), where("status", "==", "chua_bat_dau")),
      query(col, where("department", "==", dept), where("status", "==", "da_chot")),
      query(col, where("department", "==", dept), where("evaluatorAssigned", "==", true), where("evaluatorUid", "==", null))
    ];
  } else if (role === "committee") {
    queries = [query(col, where("committeeUid", "==", uid))];
  }
  if (!queries) return null;

  const merged = {};
  for (const q of queries) {
    const snapshot = await getDocs(q);
    snapshot.forEach(item => {
      merged[item.id] = item.data();
    });
  }
  return merged;
}

// Đọc số liệu: HR/Admin đọc mọi bộ phận (chỉ tổng theo bộ phận);
// TBP đọc bộ phận mình kèm số theo người đánh giá; vai trò khác không đọc.
export async function loadDeptStatsFromFirestore(profile) {
  await waitForSync();
  const empty = { parents: {}, evaluators: {}, committee: {} };
  if (!profile) return empty;
  const role = profile.role;
  const isAdmin = role === "admin" || profile.adminGranted === true;
  if (isAdmin || role === "hr") {
    return { parents: docsToMap(await getDocs(collection(db, STATS_COL))), evaluators: {}, committee: {} };
  }
  if (role === "committee") {
    return { parents: {}, evaluators: {}, committee: docsToMap(await getDocs(collection(db, COMMITTEE_STATS))) };
  }
  if (role !== "supervisor" || !profile.department) return empty;
  const parents = docsToMap(
    await getDocs(query(collection(db, STATS_COL), where("department", "==", profile.department)))
  );
  const evaluators = {};
  for (const sid of Object.keys(parents)) {
    const subs = await getDocs(collection(db, STATS_COL, sid, "evaluators"));
    subs.forEach(item => {
      evaluators[`${STATS_COL}/${sid}/evaluators/${item.id}`] = item.data();
    });
  }
  return { parents, evaluators, committee: {} };
}

// Toàn bộ số liệu đang có trên Firestore (HR), gồm cả số theo người đánh giá
async function readAllStats() {
  const out = {};
  const ids = [];
  const parents = await getDocs(collection(db, STATS_COL));
  parents.forEach(item => {
    out[`${STATS_COL}/${item.id}`] = item.data();
    ids.push(item.id);
  });
  for (const sid of ids) {
    const subs = await getDocs(collection(db, STATS_COL, sid, "evaluators"));
    subs.forEach(item => {
      out[`${STATS_COL}/${sid}/evaluators/${item.id}`] = item.data();
    });
  }
  const committee = await getDocs(collection(db, COMMITTEE_STATS));
  committee.forEach(item => {
    out[`${COMMITTEE_STATS}/${item.id}`] = item.data();
  });
  return out;
}

// HR/Admin: so khớp số liệu trên Firestore với phiếu vừa tải, sửa phần lệch
async function reconcileDeptStats(tickets) {
  await waitForSync();
  const ops = diffStats(await readAllStats(), computeDeptStats(tickets));
  if (!ops.length) return;
  const rejected = await commit(ops);
  if (rejected.length) console.error("[InternHub] Không đồng bộ được số liệu tổng quan:", rejected);
}

// Tổ CTSV phụ trách từng trường: kết quả dạng { "Tên trường": uid }
export async function loadSchoolCommitteesFromFirestore() {
  await waitForSync();
  const snapshot = await getDocs(collection(db, SYNCED.schoolCommittee.col));
  const out = {};
  snapshot.forEach(item => {
    const data = item.data();
    if (data.committeeUid) out[data.school || item.id] = data.committeeUid;
  });
  return out;
}

// Đọc toàn bộ kỳ đánh giá (mọi tài khoản đã duyệt được đọc)
// Danh mục bộ phận. HR/Admin: bổ sung các bộ phận chính thức còn thiếu trên Firestore.
export async function loadDepartmentsFromFirestore() {
  await waitForSync();
  const remote = docsToMap(await getDocs(collection(db, SYNCED.departments.col)));
  if (writerIsHR) {
    const now = new Date().toISOString();
    const missing = DEFAULT_DEPARTMENTS
      .filter(d => !remote[d.code])
      .map(d => ({ col: SYNCED.departments.col, id: d.code, data: { code: d.code, name: d.name, createdAt: now } }));
    if (missing.length) {
      for (const op of missing) remote[op.id] = op.data;
      queue = queue.then(() => commit(missing)).then(() => undefined, error => {
        console.error("[InternHub] Không bổ sung được bộ phận chính thức:", error);
      });
    }
  }
  return remote;
}

export async function loadPeriodsFromFirestore() {
  await waitForSync();
  return docsToMap(await getDocs(collection(db, SYNCED.periods.col)));
}

function docsToMap(snapshot) {
  const out = {};
  snapshot.forEach(item => {
    out[item.id] = item.data();
  });
  return out;
}

// Đọc toàn bộ dữ liệu dùng chung cho tài khoản đang đăng nhập (mọi trang đều gọi hàm này khi mở)
export async function syncAllFromServer(profile, uid) {
  let ok = true;
  const role = profile?.role;
  writerIsHR = role === "hr" || role === "admin" || profile?.adminGranted === true;
  const step = async (label, run) => {
    try {
      await run();
    } catch (error) {
      ok = false;
      console.error(`[InternHub] Không tải được ${label} từ Firestore:`, error);
    }
  };
  // Danh sách tài khoản đã duyệt (người hướng dẫn, TBP, Tổ CTSV) để chọn khi phân công.
  // Rules cho phép HR, Admin và TBP đọc danh sách này; vai trò khác bỏ qua.
  await step("danh sách tài khoản", async () => {
    const role = profile?.role;
    const isAdmin = role === "admin" || profile?.adminGranted === true;
    if (!(isAdmin || role === "hr" || role === "supervisor")) return;
    const snapshot = await getDocs(collection(db, "users"));
    const users = [];
    snapshot.forEach(item => users.push({ id: item.id, ...item.data() }));
    syncMembers(users);
  });
  await step("SVTT", async () => {
    const interns = await loadInternsFromFirestore(profile, uid);
    if (interns) applyRemoteCollection("interns", interns);
  });
  await step("bộ phận", async () => applyRemoteCollection("departments", await loadDepartmentsFromFirestore()));
  await step("kỳ đánh giá", async () => applyRemoteCollection("periods", await loadPeriodsFromFirestore()));
  await step("phân công Tổ CTSV", async () => applyRemoteCollection("schoolCommittee", await loadSchoolCommitteesFromFirestore()));
  await step("phiếu", async () => {
    const tickets = await loadTicketsFromFirestore(profile, uid);
    if (tickets) {
      applyRemoteCollection("tickets", tickets);
      if (writerIsHR) await reconcileDeptStats(tickets);
    }
  });
  await step("số liệu tổng quan", async () => {
    const stats = await loadDeptStatsFromFirestore(profile);
    applyRemoteCollection("deptStats", stats.parents);
    applyRemoteCollection("deptEvaluators", stats.evaluators);
    applyRemoteCollection("committeeStats", stats.committee);
  });
  return ok;
}

// Admin đổi vai trò/bộ phận: ghi lên hồ sơ users để mọi trình duyệt và ẩn danh đều thấy
export async function saveUserRoleRemote(uid, role, department) {
  await waitForSync();
  await updateDoc(doc(db, "users", uid), { role, department: department || "" });
}
