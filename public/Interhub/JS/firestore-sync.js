// ============================================
// firestore-sync.js — Đồng bộ dữ liệu dùng chung với Firestore
// ============================================
// Đang đồng bộ:
//   interns  — SVTT (đọc theo quyền từng vai trò; ghi theo Rules)
//   periods  — kỳ đánh giá (mọi tài khoản đã duyệt đọc; chỉ HR/Admin ghi)
// Chưa đồng bộ: tickets (phiếu), departments, school_committees.
//
// Đọc: layout.js gọi loadInternsFromFirestore() và loadPeriodsFromFirestore() khi mở trang,
//      rồi đưa kết quả vào kho mô phỏng (applyRemoteCollection).
// Ghi: mỗi lần demo-store ghi dữ liệu, hook so sánh bản trước và bản sau,
//      chỉ gửi các document đã đổi. Các lượt ghi được xếp hàng để không chèn lên nhau.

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
import { setPersistHook } from "./demo-store.js";

// key trong kho mô phỏng → tên collection trên Firestore
const SYNCED = {
  interns: "interns",
  periods: "periods"
};

const BATCH_LIMIT = 400; // Firestore cho tối đa 500 thao tác mỗi batch

const db = getFirestore();
let queue = Promise.resolve();
let lastError = "";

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

// Danh sách thao tác: document mới hoặc đổi là set, document bị xóa là delete
function diffCollection(key, prev, next) {
  const before = prev?.[key] || {};
  const after = next?.[key] || {};
  const ops = [];
  for (const id of Object.keys(after)) {
    if (!sameData(before[id], after[id])) ops.push({ col: SYNCED[key], id, data: after[id] });
  }
  for (const id of Object.keys(before)) {
    if (!(id in after)) ops.push({ col: SYNCED[key], id, remove: true });
  }
  return ops;
}

async function commit(ops) {
  for (let start = 0; start < ops.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const op of ops.slice(start, start + BATCH_LIMIT)) {
      if (!validId(op.id)) throw new Error(`Mã không hợp lệ để lưu: "${op.id}"`);
      const ref = doc(db, op.col, op.id);
      if (op.remove) batch.delete(ref);
      else batch.set(ref, plain(op.data));
    }
    await batch.commit();
  }
}

function friendlyError(error) {
  if (error?.code === "permission-denied") {
    return "Tài khoản này không có quyền lưu thay đổi này. Chỉ HR và Admin được sửa SVTT và kỳ đánh giá; người hướng dẫn chỉ lưu chấm công của SVTT được giao.";
  }
  return `Không lưu được dữ liệu lên Firestore: ${error?.message || error}`;
}

function onWrite(prev, next) {
  const ops = Object.keys(SYNCED).flatMap(key => diffCollection(key, prev, next));
  if (!ops.length) return;
  queue = queue
    .then(() => commit(ops))
    .then(
      () => {
        lastError = "";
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

  const col = collection(db, SYNCED.interns);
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

  const snapshot = await getDocs(q);
  const interns = {};
  snapshot.forEach(item => {
    interns[item.id] = item.data();
  });
  return interns;
}

// Admin đổi vai trò/bộ phận: ghi lên hồ sơ users để mọi trình duyệt và ẩn danh đều thấy
export async function saveUserRoleRemote(uid, role, department) {
  await waitForSync();
  await updateDoc(doc(db, "users", uid), { role, department: department || "" });
}

// Đọc toàn bộ kỳ đánh giá (mọi tài khoản đã duyệt được đọc)
export async function loadPeriodsFromFirestore() {
  await waitForSync();
  const snapshot = await getDocs(collection(db, SYNCED.periods));
  const periods = {};
  snapshot.forEach(item => {
    periods[item.id] = item.data();
  });
  return periods;
}
