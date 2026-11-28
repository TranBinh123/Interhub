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
  updateDoc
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

// So sánh không phụ thuộc thứ tự khóa
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.keys(value).sort().reduce((out, key) => {
      out[key] = stable(value[key]);
      return out;
    }, {});
  }
  return value;
}

function sameData(a, b) {
  return JSON.stringify(stable(plain(a))) === JSON.stringify(stable(plain(b)));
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
    if (!sameData(toDoc(id, before[id]), toDoc(id, after[id]))) {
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
    const ref = doc(db, op.col, op.id);
    if (op.remove) batch.delete(ref);
    else batch.set(ref, plain(op.data));
  }
  await batch.commit();
}

// Gửi theo lô; nếu lô bị từ chối thì thử từng document để tách riêng phần bị chặn
async function commit(ops) {
  const rejected = [];
  for (let start = 0; start < ops.length; start += BATCH_LIMIT) {
    const chunk = ops.slice(start, start + BATCH_LIMIT).filter(op => {
      if (validId(op.id)) return true;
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

function onWrite(prev, next) {
  const keys = Object.keys(SYNCED).filter(key => key !== "departments" || writerIsHR);
  const ops = keys.flatMap(key => diffCollection(key, prev, next));
  if (!ops.length) return;
  queue = queue
    .then(() => commit(ops))
    .then(
      rejected => {
        lastError = rejected.length ? friendlyError(rejected[0].error) : "";
        if (rejected.length) {
          console.error("[InternHub] Thay đổi bị từ chối:", rejected);
          // Báo ngay cho người dùng, không để thay đổi chỉ nằm trên máy
          try {
            announce(`${lastError} (${rejected.length} thay đổi chưa lưu)`, "error");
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
// TBP xem phiếu bộ phận đang chờ duyệt và phiếu tự đánh giá; Tổ CTSV xem phiếu được giao.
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
    queries = [
      query(col, where("department", "==", dept), where("status", "==", "cho_truong_bo_phan")),
      query(col, where("department", "==", dept), where("evaluatorAssigned", "==", true), where("evaluatorUid", "==", null)),
      query(col, where("department", "==", dept), where("status", "==", "chua_bat_dau"))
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
    if (tickets) applyRemoteCollection("tickets", tickets);
  });
  return ok;
}

// Admin đổi vai trò/bộ phận: ghi lên hồ sơ users để mọi trình duyệt và ẩn danh đều thấy
export async function saveUserRoleRemote(uid, role, department) {
  await waitForSync();
  await updateDoc(doc(db, "users", uid), { role, department: department || "" });
}
