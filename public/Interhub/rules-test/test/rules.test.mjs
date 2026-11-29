// Kiểm thử Firestore Rules trên Emulator. Chạy: npm install && npm test
import { readFileSync } from "node:fs";
import { before, after, beforeEach, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";

const RULES = readFileSync(new URL("../../data/firestore.rules", import.meta.url), "utf8");
let env;

before(async () => {
  env = await initializeTestEnvironment({ projectId: "internhub-rules-test", firestore: { rules: RULES } });
});
after(async () => { await env.cleanup(); });

const SCORES = Array(15).fill(7);

async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const user = (uid, data) => setDoc(doc(db, "users", uid), { uid, email: `${uid}@test.vn`, fullName: uid, isActive: true, status: "approved", ...data });
    await user("hr1", { role: "hr", department: "" });
    await user("hr2", { role: "hr", department: "", adminGranted: true });
    await user("tbp1", { role: "supervisor", department: "HD" });
    await user("tbp2", { role: "supervisor", department: "CT" });
    await user("mentor1", { role: "mentor", department: "HD" });
    await user("mentor2", { role: "mentor", department: "HD" });
    await user("com1", { role: "committee", department: "" });
    await user("com2", { role: "committee", department: "" });
    await setDoc(doc(db, "users", "pending1"), { uid: "pending1", email: "pending1@test.vn", fullName: "pending1", status: "pending", isActive: false });

    await setDoc(doc(db, "departments", "HD"), { code: "HD", name: "Hành chính" });
    await setDoc(doc(db, "departments", "CT"), { code: "CT", name: "Căn tin" });

    await setDoc(doc(db, "interns", "I1"), { internId: "I1", department: "HD", evaluatorUid: "mentor1", evaluatorAssigned: true, attendance: {} });

    const ticket = (id, o) => setDoc(doc(db, "tickets", id), {
      id, periodId: "EV-2026-11", department: "HD", internId: id, scores: Array(15).fill(null),
      committeeParts: null, committeeScore: null, committeeReason: "", strengths: "", improvements: "",
      sendCount: 0, returnReason: "", history: [], updatedAt: "t0", ...o
    });
    // T1: mentor1 đang chấm; T2: chờ TBP duyệt; T3: TBP tự đánh giá; T4: chờ Tổ CTSV; T5: đã chốt
    await ticket("EV-2026-11-I1", { evaluatorUid: "mentor1", evaluatorAssigned: true, status: "dang_thuc_hien", committeeUid: "com1" });
    await ticket("EV-2026-11-I2", { evaluatorUid: "mentor1", evaluatorAssigned: true, status: "cho_truong_bo_phan", committeeUid: "com1" });
    await ticket("EV-2026-11-I3", { evaluatorUid: null, evaluatorAssigned: true, status: "dang_thuc_hien", committeeUid: "com1" });
    await ticket("EV-2026-11-I4", { evaluatorUid: "mentor1", evaluatorAssigned: true, status: "cho_to_cong_tac", committeeUid: "com1" });
    await ticket("EV-2026-11-I5", { evaluatorUid: "mentor1", evaluatorAssigned: true, status: "da_chot", committeeUid: "com1", committeeScore: 8 });
    // T6: chưa bắt đầu, chưa giao người đánh giá (TBP HD phân công)
    await ticket("EV-2026-11-I6", { evaluatorUid: null, evaluatorAssigned: false, status: "chua_bat_dau", committeeUid: "com1" });

    // Số liệu tổng quan: HD 6 phiếu, 1 đã chốt; CT 2 phiếu, chưa chốt
    const stats = (id, o) => setDoc(doc(db, "dept_stats", id), { periodId: "EV-2026-11", ...o, total: o.total, finalized: o.finalized, updatedAt: "t0" });
    await stats("EV-2026-11__HD", { department: "HD", total: 6, finalized: 1 });
    await stats("EV-2026-11__CT", { department: "CT", total: 2, finalized: 0 });
    // Số theo người đánh giá trong bộ phận HD
    const evalStats = (key, o) => setDoc(doc(db, "dept_stats", "EV-2026-11__HD", "evaluators", key), { periodId: "EV-2026-11", department: "HD", name: key, ...o, updatedAt: "t0" });
    await evalStats("mentor1", { total: 3, finalized: 1 });
    await evalStats("_tbp", { total: 3, finalized: 0 });
    // Tổ CTSV: com1 còn 3 phiếu chưa chốt
    await setDoc(doc(db, "committee_stats", "EV-2026-11__com1"), { periodId: "EV-2026-11", committeeUid: "com1", name: "com1", pending: 3, updatedAt: "t0" });
  });
}

beforeEach(async () => { await env.clearFirestore(); await seed(); });

const as = (uid, email = `${uid}@test.vn`, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const ref = (db, path) => doc(db, ...path.split("/"));

// ---------- Tài khoản ----------
test("người dùng đọc hồ sơ của mình được, của người khác thì không", async () => {
  await assertSucceeds(getDoc(ref(as("mentor1"), "users/mentor1")));
  await assertFails(getDoc(ref(as("mentor1"), "users/mentor2")));
});

test("người dùng không tự đổi được vai trò của mình", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "users/mentor1"), { role: "hr" }));
});

test("người dùng được đổi tên hiển thị của mình", async () => {
  await assertSucceeds(updateDoc(ref(as("mentor1"), "users/mentor1"), { fullName: "Nguyễn Văn A" }));
});

test("đăng ký mới: tạo hồ sơ chờ duyệt không có vai trò được", async () => {
  const db = as("newuser");
  await assertSucceeds(setDoc(ref(db, "users/newuser"), { uid: "newuser", email: "newuser@test.vn", status: "pending", isActive: false }));
});

test("đăng ký mới đúng như app hiện tại (role: null, isActive: false)", async () => {
  const db = as("newuser3");
  await assertSucceeds(setDoc(ref(db, "users/newuser3"), { uid: "newuser3", email: "newuser3@test.vn", fullName: "Mới", department: "HD", role: null, status: "pending", isActive: false, approvedAt: null }));
});

test("đăng ký mới: không tự gán được vai trò hr", async () => {
  const db = as("newuser2");
  await assertFails(setDoc(ref(db, "users/newuser2"), { uid: "newuser2", email: "newuser2@test.vn", status: "pending", role: "hr" }));
});

test("đăng ký rồi chưa xác minh email: tạo và đọc được hồ sơ của chính mình", async () => {
  const db = as("unverified1", "unverified1@test.vn", false);
  await assertSucceeds(setDoc(ref(db, "users/unverified1"), { uid: "unverified1", email: "unverified1@test.vn", fullName: "Chờ xác minh", department: "HD", role: null, status: "pending", isActive: false }));
  await assertSucceeds(getDoc(ref(db, "users/unverified1")));
});

// Xác minh email đã bật: tài khoản chưa xác minh không đọc được dữ liệu, tài khoản đã xác minh đọc được
test("tài khoản đã duyệt nhưng chưa xác minh email không đọc được danh mục", async () => {
  await assertFails(getDoc(ref(as("mentor1", "mentor1@test.vn", false), "departments/HD")));
});

test("tài khoản đã duyệt và đã xác minh email đọc được danh mục", async () => {
  await assertSucceeds(getDoc(ref(as("mentor1", "mentor1@test.vn", true), "departments/HD")));
});

test("tài khoản chờ duyệt không đọc được danh mục bộ phận", async () => {
  await assertFails(getDoc(ref(as("pending1"), "departments/HD")));
});

test("HR phân công lại TBP/người hướng dẫn/Tổ CTSV và bộ phận cho người đã duyệt", async () => {
  await assertSucceeds(updateDoc(ref(as("hr1"), "users/mentor2"), { role: "supervisor", department: "CT" }));
});

test("HR không gán vai trò Phòng Nhân sự cho người đã duyệt, không đổi tài khoản Phòng Nhân sự, không đổi chính mình", async () => {
  await assertFails(updateDoc(ref(as("hr1"), "users/mentor2"), { role: "hr" }));
  await assertFails(updateDoc(ref(as("hr1"), "users/hr2"), { role: "supervisor" }));
  await assertFails(updateDoc(ref(as("hr1"), "users/hr1"), { role: "mentor" }));
});

// ---------- Phòng Nhân sự duyệt tài khoản ----------
test("HR duyệt tài khoản chờ thành TBP, người hướng dẫn hoặc Tổ CTSV", async () => {
  await assertSucceeds(updateDoc(ref(as("hr1"), "users/pending1"), { role: "mentor", department: "HD", status: "approved", isActive: true, approvedAt: "t1", approvedBy: "hr1" }));
});

test("HR từ chối tài khoản chờ", async () => {
  await assertSucceeds(updateDoc(ref(as("hr1"), "users/pending1"), { status: "rejected", isActive: false, rejectionReason: "Không thuộc đơn vị", approvedAt: "t1", approvedBy: "hr1" }));
});

test("HR không duyệt được vai trò Phòng Nhân sự", async () => {
  await assertFails(updateDoc(ref(as("hr1"), "users/pending1"), { role: "hr", status: "approved", isActive: true, approvedAt: "t1", approvedBy: "hr1" }));
});

test("HR không tự cấp quyền quản trị khi duyệt", async () => {
  await assertFails(updateDoc(ref(as("hr1"), "users/pending1"), { role: "mentor", status: "approved", isActive: true, adminGranted: true, approvedAt: "t1", approvedBy: "hr1" }));
});

test("HR không duyệt được chính mình và không xóa được tài khoản", async () => {
  await assertFails(updateDoc(ref(as("hr1"), "users/hr1"), { role: "mentor", status: "approved", isActive: true, approvedAt: "t1" }));
  await assertFails(deleteDoc(ref(as("hr1"), "users/mentor2")));
});

test("người hướng dẫn không duyệt được tài khoản", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "users/pending1"), { role: "mentor", status: "approved", isActive: true, approvedAt: "t1", approvedBy: "mentor1" }));
});

test("tài khoản HR có cờ quản trị không gán được vai trò Phòng Nhân sự, nhưng gán được TBP", async () => {
  await assertFails(updateDoc(ref(as("hr2"), "users/mentor2"), { role: "hr" }));
  await assertSucceeds(updateDoc(ref(as("hr2"), "users/mentor2"), { role: "supervisor", department: "HD" }));
});

test("Admin kỹ thuật (đúng email) được gán vai trò Phòng Nhân sự", async () => {
  await assertSucceeds(updateDoc(ref(as("super1", "dptbinh193@gmail.com", true), "users/mentor2"), { role: "hr" }));
});

test("Admin kỹ thuật (đúng email) được đổi vai trò", async () => {
  const db = as("super1", "dptbinh193@gmail.com", true);
  await assertSucceeds(updateDoc(ref(db, "users/mentor2"), { role: "supervisor", department: "CT" }));
});

// ---------- Phiếu: đọc ----------
test("người hướng dẫn đọc được phiếu của mình, không đọc được phiếu của người khác cùng bộ phận", async () => {
  await assertSucceeds(getDoc(ref(as("mentor1"), "tickets/EV-2026-11-I1")));
  await assertFails(getDoc(ref(as("mentor2"), "tickets/EV-2026-11-I1")));
});

test("TBP đọc được phiếu chờ duyệt của bộ phận mình", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "tickets/EV-2026-11-I2")));
});

test("TBP không đọc được phiếu đang do người hướng dẫn làm (số liệu lấy từ dept_stats)", async () => {
  await assertFails(getDoc(ref(as("tbp1"), "tickets/EV-2026-11-I1")));
  await assertFails(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I1"), { scores: SCORES, updatedAt: "t1" }));
});

// ---------- Số liệu tổng quan (dept_stats) ----------
test("TBP đọc được số liệu bộ phận mình, không đọc được bộ phận khác", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "dept_stats/EV-2026-11__HD")));
  await assertFails(getDoc(ref(as("tbp2"), "dept_stats/EV-2026-11__HD")));
});

test("người hướng dẫn không đọc được số liệu bộ phận", async () => {
  await assertFails(getDoc(ref(as("mentor1"), "dept_stats/EV-2026-11__HD")));
  await assertFails(getDoc(ref(as("mentor1"), "dept_stats/EV-2026-11__CT")));
});

test("TBP đọc được số theo người đánh giá trong bộ phận mình; người hướng dẫn và TBP khác thì không", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "dept_stats/EV-2026-11__HD/evaluators/mentor1")));
  await assertFails(getDoc(ref(as("mentor1"), "dept_stats/EV-2026-11__HD/evaluators/mentor1")));
  await assertFails(getDoc(ref(as("tbp2"), "dept_stats/EV-2026-11__HD/evaluators/mentor1")));
});

test("TBP không ghi được số theo người đánh giá", async () => {
  await assertFails(updateDoc(ref(as("tbp1"), "dept_stats/EV-2026-11__HD/evaluators/mentor1"), { finalized: 2, updatedAt: "t1" }));
});

// ---------- Số chưa chốt của Tổ CTSV (committee_stats) ----------
test("thành viên Tổ CTSV đọc được số chưa chốt của cả Tổ; người hướng dẫn và TBP thì không", async () => {
  await assertSucceeds(getDoc(ref(as("com2"), "committee_stats/EV-2026-11__com1")));
  await assertFails(getDoc(ref(as("mentor1"), "committee_stats/EV-2026-11__com1")));
  await assertFails(getDoc(ref(as("tbp1"), "committee_stats/EV-2026-11__com1")));
});

test("thành viên Tổ CTSV chốt phiếu của mình được giảm số chưa chốt đúng 1", async () => {
  await assertSucceeds(updateDoc(ref(as("com1"), "committee_stats/EV-2026-11__com1"), { pending: 2, updatedAt: "t1" }));
  await assertFails(updateDoc(ref(as("com1"), "committee_stats/EV-2026-11__com1"), { pending: 0, updatedAt: "t1" }));
});

test("thành viên Tổ CTSV khác không giảm được số chưa chốt của người khác", async () => {
  await assertFails(updateDoc(ref(as("com2"), "committee_stats/EV-2026-11__com1"), { pending: 2, updatedAt: "t1" }));
});

test("Tổ CTSV chốt phiếu được tăng số đã chốt của người đánh giá đúng 1, không tăng quá", async () => {
  await assertSucceeds(updateDoc(ref(as("com1"), "dept_stats/EV-2026-11__HD/evaluators/mentor1"), { finalized: 2, updatedAt: "t1" }));
  await assertFails(updateDoc(ref(as("com1"), "dept_stats/EV-2026-11__HD/evaluators/mentor1"), { finalized: 4, updatedAt: "t1" }));
});

test("HR đọc được số liệu mọi bộ phận; tài khoản chờ duyệt không đọc được", async () => {
  await assertSucceeds(getDoc(ref(as("hr1"), "dept_stats/EV-2026-11__CT")));
  await assertFails(getDoc(ref(as("pending1"), "dept_stats/EV-2026-11__HD")));
});

test("người hướng dẫn và TBP không ghi được số liệu bộ phận", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "dept_stats/EV-2026-11__HD"), { finalized: 2, updatedAt: "t1" }));
  await assertFails(updateDoc(ref(as("tbp1"), "dept_stats/EV-2026-11__HD"), { finalized: 2, updatedAt: "t1" }));
});

test("Tổ CTSV chốt phiếu được tăng số đã chốt đúng 1", async () => {
  await assertSucceeds(updateDoc(ref(as("com1"), "dept_stats/EV-2026-11__HD"), { finalized: 2, updatedAt: "t1" }));
});

test("Tổ CTSV không tăng số đã chốt quá 1, không sửa được tổng phiếu", async () => {
  await assertFails(updateDoc(ref(as("com1"), "dept_stats/EV-2026-11__HD"), { finalized: 3, updatedAt: "t1" }));
  await assertFails(updateDoc(ref(as("com1"), "dept_stats/EV-2026-11__HD"), { finalized: 2, total: 9, updatedAt: "t1" }));
});

test("HR tính lại được số liệu bộ phận", async () => {
  await assertSucceeds(setDoc(ref(as("hr1"), "dept_stats/EV-2026-11__HD"), { periodId: "EV-2026-11", department: "HD", total: 7, finalized: 2, updatedAt: "t1" }));
  await assertSucceeds(deleteDoc(ref(as("hr1"), "dept_stats/EV-2026-11__CT")));
});

test("TBP khác bộ phận không đọc được phiếu chờ duyệt", async () => {
  await assertFails(getDoc(ref(as("tbp2"), "tickets/EV-2026-11-I2")));
});

test("TBP đọc được phiếu tự đánh giá của bộ phận mình", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "tickets/EV-2026-11-I3")));
});

test("TBP đọc được phiếu đã chốt của bộ phận mình (để in báo cáo), khác bộ phận thì không", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "tickets/EV-2026-11-I5")));
  await assertFails(getDoc(ref(as("tbp2"), "tickets/EV-2026-11-I5")));
});

test("Tổ CTSV đọc được phiếu được giao, không đọc được phiếu khác", async () => {
  await assertSucceeds(getDoc(ref(as("com1"), "tickets/EV-2026-11-I4")));
  await assertFails(getDoc(ref(as("mentor2"), "tickets/EV-2026-11-I4")));
});

// ---------- Phiếu: ghi ----------
test("người hướng dẫn lưu điểm phiếu của mình", async () => {
  await assertSucceeds(updateDoc(ref(as("mentor1"), "tickets/EV-2026-11-I1"), { scores: SCORES, updatedAt: "t1" }));
});

test("người hướng dẫn gửi phiếu lên TBP", async () => {
  await assertSucceeds(updateDoc(ref(as("mentor1"), "tickets/EV-2026-11-I1"), { status: "cho_truong_bo_phan", updatedAt: "t1" }));
});

test("người hướng dẫn không tự chốt được phiếu", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "tickets/EV-2026-11-I1"), { status: "da_chot", updatedAt: "t1" }));
});

test("người hướng dẫn không sửa được phiếu đang chờ TBP", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "tickets/EV-2026-11-I2"), { scores: SCORES, updatedAt: "t1" }));
});

test("người hướng dẫn không ghi được điểm Tổ CTSV", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "tickets/EV-2026-11-I1"), { committeeScore: 8, updatedAt: "t1" }));
});

test("TBP duyệt phiếu chờ duyệt rồi gửi Tổ CTSV", async () => {
  await assertSucceeds(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I2"), { status: "cho_to_cong_tac", updatedAt: "t1" }));
});

test("TBP trả phiếu về người hướng dẫn", async () => {
  await assertSucceeds(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I2"), { status: "tra_ve", returnReason: "Bổ sung nhận xét", updatedAt: "t1" }));
});

test("TBP không đổi được người đánh giá của phiếu", async () => {
  await assertFails(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I2"), { status: "cho_to_cong_tac", evaluatorUid: "mentor2", updatedAt: "t1" }));
});

test("TBP phân công người đánh giá cho phiếu chưa bắt đầu của bộ phận mình", async () => {
  await assertSucceeds(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I6"), { evaluatorUid: "mentor1", evaluatorName: "mentor1", evaluatorAssigned: true, updatedAt: "t1" }));
});

test("TBP đọc được phiếu chưa bắt đầu của bộ phận mình (để phân công)", async () => {
  await assertSucceeds(getDoc(ref(as("tbp1"), "tickets/EV-2026-11-I6")));
  await assertFails(getDoc(ref(as("tbp2"), "tickets/EV-2026-11-I6")));
});

test("TBP khác bộ phận không phân công được phiếu", async () => {
  await assertFails(updateDoc(ref(as("tbp2"), "tickets/EV-2026-11-I6"), { evaluatorUid: "mentor1", evaluatorAssigned: true, updatedAt: "t1" }));
});

test("TBP không đổi được người đánh giá của phiếu đã bắt đầu", async () => {
  await assertFails(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I1"), { evaluatorUid: null, evaluatorAssigned: true, updatedAt: "t1" }));
});

test("TBP phân công SVTT của bộ phận mình, TBP khác bộ phận thì không", async () => {
  await assertSucceeds(updateDoc(ref(as("tbp1"), "interns/I1"), { evaluatorUid: "tbp1", evaluatorName: "tbp1", evaluatorAssigned: true, updatedAt: "t1" }));
  await assertFails(updateDoc(ref(as("tbp2"), "interns/I1"), { evaluatorUid: "tbp2", evaluatorAssigned: true, updatedAt: "t1" }));
});

test("HR được xóa phiếu", async () => {
  await assertSucceeds(deleteDoc(ref(as("hr1"), "tickets/EV-2026-11-I6")));
});

test("TBP tự đánh giá lưu điểm được", async () => {
  await assertSucceeds(updateDoc(ref(as("tbp1"), "tickets/EV-2026-11-I3"), { scores: SCORES, updatedAt: "t1" }));
});

test("Tổ CTSV chốt phiếu khi có điểm", async () => {
  await assertSucceeds(updateDoc(ref(as("com1"), "tickets/EV-2026-11-I4"), {
    committeeParts: [4, 3], committeeScore: 7, committeeReason: "Chấp hành nội quy tốt, tích cực tham gia phong trào", status: "da_chot", updatedAt: "t1"
  }));
});

test("Tổ CTSV không sửa được phiếu đã chốt", async () => {
  await assertFails(updateDoc(ref(as("com1"), "tickets/EV-2026-11-I5"), { committeeScore: 9, updatedAt: "t1" }));
});

test("HR được mở lại phiếu đã chốt", async () => {
  await assertSucceeds(updateDoc(ref(as("hr1"), "tickets/EV-2026-11-I5"), { status: "tra_ve", returnReason: "Mở lại sau khi chốt: sửa lỗi nhập", updatedAt: "t1" }));
});

// ---------- Thực tập sinh & chấm công ----------
test("người hướng dẫn chấm công SVTT của mình", async () => {
  await assertSucceeds(updateDoc(ref(as("mentor1"), "interns/I1"), { attendance: { "2026-11-03": "X" }, updatedAt: "t1" }));
});

test("người hướng dẫn khác không chấm công được SVTT này", async () => {
  await assertFails(updateDoc(ref(as("mentor2"), "interns/I1"), { attendance: { "2026-11-03": "X" }, updatedAt: "t1" }));
});

test("người hướng dẫn không sửa được hồ sơ SVTT (tên, bộ phận)", async () => {
  await assertFails(updateDoc(ref(as("mentor1"), "interns/I1"), { fullName: "Sửa tên" }));
});

test("HR quản lý được hồ sơ SVTT", async () => {
  await assertSucceeds(updateDoc(ref(as("hr1"), "interns/I1"), { fullName: "Nguyễn Văn B" }));
});

// ---------- Danh mục ----------
test("HR ghi được danh mục bộ phận và kỳ", async () => {
  await assertSucceeds(setDoc(ref(as("hr1"), "periods/EV-2026-12"), { id: "EV-2026-12", month: "2026-12", status: "dang_mo" }));
});

test("người hướng dẫn không ghi được danh mục bộ phận", async () => {
  await assertFails(setDoc(ref(as("mentor1"), "departments/XX"), { code: "XX", name: "Sai" }));
});
