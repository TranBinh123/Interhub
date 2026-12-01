// ============================================
// DEMO STORE — DỮ LIỆU MÔ PHỎNG (prototype)
// ============================================
// Không ghi Firestore. Toàn bộ dữ liệu nằm trong localStorage của trình duyệt:
//  - dùng chung giữa các tab trên CÙNG một trình duyệt (admin.html ↔ app.html);
//  - KHÔNG dùng chung giữa các máy hoặc trình duyệt khác nhau.
// Vai trò và bộ phận của user do Admin chỉnh ở đây; hồ sơ thật trên Firestore không đổi.
// Cấu trúc hạng mục, công thức điểm và luồng trạng thái theo README mục 2.3–2.5.
//
// CHỜ XÁC NHẬN (chưa đưa vào quyết định):
//  - Thang điểm: đang dùng 0–10, bước 0.5 (README ghi thang 10).
//  - Thang xếp loại: không hiển thị vì README chưa có quy định.
//  - Làm tròn: chỉ làm tròn 2 chữ số khi hiển thị.
//  - SVTT bắt đầu/kết thúc giữa tháng: hiện tạo phiếu cho mọi SVTT trong danh sách.
//  - Phân công: mỗi phiếu một người hướng dẫn; chưa giao thì Trưởng bộ phận tự chấm.

export const DEMO_BANNER =
  "DỮ LIỆU MÔ PHỎNG — chưa kết nối cơ sở dữ liệu. Dữ liệu chỉ lưu trên trình duyệt này và dùng chung giữa các tab của trình duyệt này.";

const STORAGE_KEY = "internhub-demo-v3";

// Danh mục bộ phận chính thức. Được thêm vào danh mục đúng một lần khi nâng cấp
// (không xóa bộ phận đã có); sau đó Admin thêm/xóa như bình thường.
export const DEFAULT_DEPARTMENTS = [
  { code: "CT", name: "Bếp Căn tin" },
  { code: "CSKH", name: "Bộ phận Chăm sóc khách hàng và y tế" },
  { code: "CU", name: "Bộ phận Cung ứng" },
  { code: "HD", name: "Bộ phận Hướng dẫn" },
  { code: "KD", name: "Bộ phận Kinh doanh và bán lẻ" },
  { code: "KTHT", name: "Bộ phận Kỹ thuật Hạ tầng" },
  { code: "KTTC", name: "Bộ phận Kỹ thuật trò chơi" },
  { code: "BIA", name: "Bộ phận sản xuất Bia" },
  { code: "SV", name: "Bộ phận Soát vé" },
  { code: "TN", name: "Bộ phận thu ngân" },
  { code: "MAR", name: "Bộ phận Truyền thông Marketing" },
  { code: "VHTC", name: "Bộ phận Vận hành trò chơi" },
  { code: "BV", name: "Tổ bán vé" },
  { code: "BTXD", name: "Phòng Bảo trì xây dựng" },
  { code: "BEP", name: "Phòng Bếp" },
  { code: "PCQ", name: "Phòng Cảnh quan" },
  { code: "PHC", name: "Phòng Hành chính" },
  { code: "PKT", name: "Phòng Kế toán" },
  { code: "NH", name: "Phòng Nhà hàng" },
  { code: "PNS", name: "Phòng Nhân sự" },
  { code: "XXX", name: "Phòng Sản xuất" }
];
const LEGACY_KEY = "internhub-demo-v2";

export const STATUS = {
  NOT_STARTED: "chua_bat_dau",
  IN_PROGRESS: "dang_thuc_hien",
  SUP_REVIEW: "cho_truong_bo_phan",
  COMMITTEE: "cho_to_cong_tac",
  RETURNED: "tra_ve",
  FINALIZED: "da_chot"
};

export const STATUS_LABEL = {
  chua_bat_dau: "Chưa bắt đầu",
  dang_thuc_hien: "Đang thực hiện",
  cho_truong_bo_phan: "Chờ Trưởng bộ phận duyệt",
  cho_to_cong_tac: "Chờ Tổ Công tác sinh viên",
  tra_ve: "Trả về bổ sung",
  da_chot: "Đã chốt"
};

// Trạng thái mà người chấm còn được sửa phiếu
const EDITABLE = [STATUS.NOT_STARTED, STATUS.IN_PROGRESS, STATUS.RETURNED];

// Vai trò có thể gán cho tài khoản đã duyệt (Admin không nằm trong danh sách này)
export const MEMBER_ROLES = {
  hr: "Phòng Nhân sự",
  supervisor: "Trưởng bộ phận",
  mentor: "Người hướng dẫn",
  committee: "Tổ Công tác sinh viên"
};

// Vai trò không gắn với bộ phận nào
export const NO_DEPARTMENT_ROLES = ["hr", "committee"];

// 15 hạng mục theo README mục 2.3: Phần I (5), Phần II (4), Phần III (6)
export const ITEMS = [
  { key: "I.1", part: 0, label: "Hình ảnh chỉn chu: trang phục, đầu tóc, khuôn mặt, phụ kiện và vệ sinh." },
  { key: "I.2", part: 0, label: "Ý thức giữ gìn vệ sinh chung và vệ sinh vị trí/khu vực thực tập." },
  { key: "I.3", part: 0, label: "Ý thức kỷ luật, chấp hành nội quy giờ giấc và lịch làm việc." },
  { key: "I.4", part: 0, label: "Không làm việc riêng ngoài phạm vi thực tập trong quá trình thực tập." },
  { key: "I.5", part: 0, label: "Không có phản ánh từ khách hàng/đối tác trong quá trình thực tập." },
  { key: "II.1", part: 1, label: "Ý thức tổ chức và tinh thần phối hợp với đồng nghiệp." },
  { key: "II.2", part: 1, label: "Khả năng lắng nghe, tiếp thu và phản hồi kịp thời, đầy đủ, rõ ràng." },
  { key: "II.3", part: 1, label: "Khả năng thích nghi, linh hoạt và điều chỉnh cách làm việc theo tình huống, yêu cầu công việc." },
  { key: "II.4", part: 1, label: "Mối quan hệ với đồng nghiệp, góp phần tạo môi trường hỗ trợ và cùng tiến bộ." },
  { key: "III.1", part: 2, label: "Khả năng nắm vững kiến thức lý thuyết, công thức, quy trình và nguyên tắc cơ bản của lĩnh vực thực tập." },
  { key: "III.2", part: 2, label: "Khả năng sử dụng các công cụ, phương pháp và kỹ thuật chuyên môn đã được trang bị." },
  { key: "III.3", part: 2, label: "Khả năng phân tích dữ liệu, thông tin và tình huống để đưa ra kết luận hoặc quyết định hợp lý trong phạm vi được giao." },
  { key: "III.4", part: 2, label: "Khả năng làm việc độc lập." },
  { key: "III.5", part: 2, label: "Khả năng làm việc nhóm." },
  { key: "III.6", part: 2, label: "Tính sáng tạo và đề xuất cải tiến." }
];

export const PARTS = [
  { name: "I. Thái độ & Tinh thần thực tập", from: 0, to: 4 },
  { name: "II. Tinh thần phối hợp", from: 5, to: 8 },
  { name: "III. Chuyên môn nghiệp vụ", from: 9, to: 14 }
];

export const SCORE_MIN = 1;
export const SCORE_MAX = 10;
export const SCORE_STEP = 0.5;

// Cột CSV nhập SVTT
export const INTERN_COLUMNS = ["Mã SV", "Họ tên", "Trường", "Bộ phận", "Ngày bắt đầu", "Ngày kết thúc"];

// ============================================
// Tính điểm (README mục 2.4)
// ============================================
export function partScore(scores, partIndex) {
  const { from, to } = PARTS[partIndex];
  const values = scores.slice(from, to + 1);
  if (values.some(v => v === null || v === undefined)) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// Điểm đánh giá trung bình = cột Y của BM03 (xem monthlyAverage); chỉ có khi đã chấm công xong
// Tổ CTSV chấm hai ô điểm, tổng hai ô là Điểm Tổ CTSV
export const COMMITTEE_PARTS = [
  { key: "rules", label: "Chấp hành nội quy, quy định", max: 7 },
  { key: "support", label: "Tích cực hỗ trợ CBQLSV, tham gia HĐ phong trào", max: 3 }
];

export function committeeTotal(parts) {
  if (!Array.isArray(parts) || parts.some(v => typeof v !== "number")) return null;
  return parts.reduce((a, b) => a + b, 0);
}

// Trả về thông báo lỗi nếu hai ô điểm không hợp lệ, null nếu hợp lệ
function checkCommitteeParts(parts) {
  if (!Array.isArray(parts) || parts.length !== COMMITTEE_PARTS.length) return "Thiếu điểm Tổ CTSV.";
  for (let i = 0; i < COMMITTEE_PARTS.length; i++) {
    const v = parts[i];
    const p = COMMITTEE_PARTS[i];
    if (typeof v !== "number" || v < 0 || v > p.max || Math.round(v * 2) !== v * 2) {
      return `"${p.label}" phải từ 0 đến ${p.max} điểm, bước 0.5.`;
    }
  }
  return null;
}

// Xếp loại theo điểm đánh giá trung bình
export function ratingOf(score) {
  if (typeof score !== "number") return "—";
  if (score >= 9.5) return "Xuất sắc 1";
  if (score >= 9) return "Xuất sắc 2";
  if (score >= 8) return "Giỏi";
  if (score >= 7) return "Khá";
  if (score >= 5) return "Trung bình";
  return "Kém";
}

// Điểm đánh giá trung bình tháng = cột Y của BM03: (tổng điểm 3 phần + điểm Tổ CTSV) / 4.
// Chỉ hiển thị khi đã chấm công xong hết (attendanceComplete) và có ít nhất một ngày công;
// nếu chưa đủ thì trả về null để mọi nơi (phiếu in, form, báo cáo) hiện "—".
// Nhận {id, scores, committeeScore} để dùng được cả với điểm đang nhập trên form.
// Số ngày từ `from` đến `to` (tính cả hai đầu)
function daysBetween(from, to) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1;
}

// Ngày công chuẩn của SVTT trong kỳ (month = "YYYY-MM"):
// khoảng thực tập trong kỳ (tháng đầu: ngày bắt đầu đến hết kỳ; tháng cuối: đầu kỳ đến ngày kết thúc; tháng giữa: cả kỳ),
// trừ 1 ngày off cho mỗi 7 ngày trọn. Tuần lẻ (chưa đủ 7 ngày) không có ngày off.
export function standardWorkDaysOf(intern, month) {
  const span = internSpanFor(intern, month);
  if (!span) return 0;
  const calendar = daysBetween(span.start, span.end);
  return calendar - Math.floor(calendar / 7);
}

export function standardWorkDays(ticketId) {
  const state = read();
  const ticket = state.tickets[ticketId];
  const period = ticket && state.periods[ticket.periodId];
  const intern = ticket && state.interns[ticket.internId];
  if (!period || !intern) return 0;
  return standardWorkDaysOf(intern, period.month);
}

// Điểm đánh giá trung bình tháng = cột Y của BM03: (tổng điểm 3 phần + điểm Tổ CTSV) / 4.
// Chỉ hiển thị khi đã chấm công xong hết (attendanceComplete) và có ít nhất một ngày công;
// nếu chưa đủ thì trả về null để mọi nơi (phiếu in, form, báo cáo) hiện "—".
export function monthlyAverage(ticket) {
  const parts = PARTS.map((p, i) => partScore(ticket.scores || [], i));
  const committee = typeof ticket.committeeScore === "number" ? ticket.committeeScore : null;
  if (parts.some(v => v === null) || committee === null) return null;
  if (!attendanceComplete(ticket.id)) return null;
  const workDays = attendanceDays(ticket.id).reduce((sum, d) => sum + (d.code ? workDaysOf(d.code) : 0), 0);
  if (workDays <= 0) return null;
  return (parts.reduce((a, b) => a + b, 0) + committee) / 4;
}

// Tóm tắt điểm của phiếu. final = điểm đánh giá trung bình tháng (monthlyAverage),
// dùng chung cho báo cáo, phiếu in và form để không còn hai công thức khác nhau.
export function scoreSummary(ticket) {
  const parts = PARTS.map((p, i) => partScore(ticket.scores || [], i));
  const dept = parts.every(v => v !== null) ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
  const committee = typeof ticket.committeeScore === "number" ? ticket.committeeScore : null;
  const final = monthlyAverage(ticket);
  return { parts, dept, committee, final };
}

// Xếp loại theo điểm trung bình tháng (cùng ngưỡng với cột Z của BM03)
export function monthlyRating(y) {
  if (typeof y !== "number") return "—";
  if (y >= 9.5) return "Xuất sắc 1";
  if (y >= 9) return "Xuất sắc 2";
  if (y >= 8) return "Giỏi";
  if (y >= 7) return "Khá";
  if (y >= 5) return "TB";
  return "Kém";
}

export function calcResult(scores) {
  const A = partScore(scores, 0);
  const B = partScore(scores, 1);
  const C = partScore(scores, 2);
  if (A === null || B === null || C === null) return { A, B, C, final: null };
  return { A, B, C, final: (A + B + C) / 3 };
}

// ============================================
// Lưu trữ (localStorage, đọc lại mỗi lần để các tab luôn thấy dữ liệu mới nhất)
// ============================================
function emptyState() {
  return { periods: {}, interns: {}, tickets: {}, departments: {}, members: {}, schoolCommittee: {}, deptStats: {}, deptEvaluators: {}, committeeStats: {}, catalogV4: true, catalogV5: false };
}

// Thêm các bộ phận chính thức còn thiếu (không ghi đè bộ phận đã có)
function seedOfficialDepartments(state) {
  for (const d of DEFAULT_DEPARTMENTS) {
    if (!state.departments[d.code]) {
      state.departments[d.code] = { code: d.code, name: d.name, createdAt: now() };
    }
  }
}

// Bộ nhớ đệm đọc: chỉ phân tích lại JSON khi chuỗi lưu trong localStorage thay đổi
const readMemo = { raw: undefined, value: null };

function read() {
  if (unsavedState) return unsavedState;
  let raw = null;
  try {
    const legacy = !localStorage.getItem(STORAGE_KEY);
    raw = localStorage.getItem(legacy ? LEGACY_KEY : STORAGE_KEY);
  } catch (error) {
    raw = null;
  }
  if (readMemo.value && readMemo.raw === raw) return readMemo.value;
  const value = readFresh();
  readMemo.raw = raw;
  readMemo.value = value;
  return value;
}

function readFresh() {
  try {
    const legacy = !localStorage.getItem(STORAGE_KEY);
    const raw = localStorage.getItem(legacy ? LEGACY_KEY : STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const state = {
        periods: p.periods || {},
        interns: p.interns || {},
        tickets: p.tickets || {},
        departments: p.departments || {},
        members: p.members || {},
        schoolCommittee: p.schoolCommittee || {},
        deptStats: p.deptStats || {},
        deptEvaluators: p.deptEvaluators || {},
        committeeStats: p.committeeStats || {},
        catalogV4: p.catalogV4 === true,
        catalogV5: p.catalogV5 === true
      };
      migrateInternEvaluators(state);
      migrateAttendance(state);
      for (const t of Object.values(state.tickets)) {
        if (t.status === "cho_xac_nhan") t.status = STATUS.COMMITTEE;
        if (t.committeeScore === undefined) {
          const arr = Array.isArray(t.committeeScores) ? t.committeeScores : [];
          const done = arr.length === ITEMS.length && arr.every(v => typeof v === "number");
          t.committeeScore = done ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
        }
        delete t.committeeScores;
        if (t.committeeUid === undefined) t.committeeUid = null;
        if (typeof t.committeeName !== "string") t.committeeName = "";
        if (typeof t.strengths !== "string") t.strengths = t.textPart4 || "";
        if (typeof t.improvements !== "string") t.improvements = "";
      }
      // Tên kỳ cũ có kèm khoảng ngày "(26/09 – 25/10)": chỉ giữ "Kỳ MM/YYYY"
      for (const p of Object.values(state.periods)) {
        if (typeof p.name === "string") p.name = p.name.replace(/\s*\(\d{2}\/\d{2} – \d{2}\/\d{2}\)/, "");
      }
      // Dữ liệu cũ chưa có cờ evaluatorAssigned: suy ra từ thông tin đã có, không làm mất phân công cũ.
      for (const t of Object.values(state.tickets)) {
        if (typeof t.evaluatorAssigned === "boolean") continue;
        const assigned = !!t.evaluatorUid
          || t.status !== STATUS.NOT_STARTED
          || (t.history || []).some(h => h.action === "Phân công");
        t.evaluatorAssigned = assigned;
        if (assigned && !t.evaluatorUid && t.evaluatorName === defaultEvaluatorName(t.department)) {
          const head = Object.values(state.members).find(m => m.role === "supervisor" && m.department === t.department);
          if (head) t.evaluatorName = head.fullName;
        }
      }
      if (!state.catalogV4) {
        // Không xóa bộ phận nào khi nâng cấp dữ liệu; chỉ đánh dấu đã xử lý.
        state.catalogV4 = true;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (error) {
          // storage bị chặn
        }
      }
      // Chuyển từ bản cũ: tạo danh mục bộ phận từ dữ liệu SVTT đã nhập
      if (legacy && Object.keys(state.departments).length === 0) {
        for (const intern of Object.values(state.interns)) {
          state.departments[intern.department] = { code: intern.department, name: intern.department };
        }
      }
      if (!state.catalogV5) {
        seedOfficialDepartments(state);
        state.catalogV5 = true;
        write(state);
      }
      return state;
    }
  } catch (error) {
    // Dữ liệu hỏng hoặc storage bị chặn: coi như chưa có dữ liệu
  }
  const fresh = emptyState();
  seedOfficialDepartments(fresh);
  fresh.catalogV5 = true;
  write(fresh);
  return fresh;
}

// Hook đồng bộ (JS/firestore-sync.js) nhận bản trước và bản sau mỗi lần ghi để gửi phần thay đổi SVTT
let persistHook = null;
export function setPersistHook(fn) {
  persistHook = fn;
}

function readRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

// Dữ liệu mới nhất không lưu được vào localStorage (bộ nhớ đầy): giữ trong bộ nhớ của phiên hiện tại
let unsavedState = null;

function writeLocal(state) {
  readMemo.raw = undefined; // dữ liệu đã đổi: lần đọc sau phân tích lại
  const json = JSON.stringify(state);
  try {
    localStorage.setItem(STORAGE_KEY, json);
    unsavedState = null;
    return true;
  } catch (error) {
    // Bộ nhớ đầy: xóa cache của phiên bản cũ (khóa v2) rồi thử lại một lần
    try {
      localStorage.removeItem(LEGACY_KEY);
      localStorage.setItem(STORAGE_KEY, json);
      unsavedState = null;
      return true;
    } catch (retryError) {
      unsavedState = state;
      return false;
    }
  }
}

// Luôn đẩy thay đổi lên Firestore, kể cả khi localStorage đầy (dữ liệu trên máy chủ không phụ thuộc cache).
// Trả về false nếu không lưu được cả trên trình duyệt lẫn máy chủ.
function write(state) {
  const prev = readRaw();
  const saved = writeLocal(state);
  if (!saved) {
    console.error("[InternHub] Bộ nhớ trình duyệt đầy, thay đổi chỉ được đồng bộ lên máy chủ");
    window.dispatchEvent(new CustomEvent("internhub:storage-full"));
  }
  if (persistHook) {
    try {
      persistHook(prev, state);
    } catch (error) {
      console.error("[InternHub] Lỗi đồng bộ:", error);
      return false;
    }
  }
  return saved || !!persistHook;
}

// Thay một nhóm dữ liệu (interns, periods…) trong trình duyệt bằng dữ liệu đọc từ Firestore (không gửi ngược lên)
export function applyRemoteCollection(key, map) {
  const state = read();
  state[key] = map;
  writeLocal(state);
}

export function applyRemoteInterns(interns) {
  applyRemoteCollection("interns", interns);
}

const STORAGE_FAIL = "Không lưu được dữ liệu trên trình duyệt này (bộ nhớ đầy hoặc đang chặn lưu trữ), nên thao tác chưa được ghi nhận. Hãy mở lại bằng cửa sổ trình duyệt thông thường rồi thử lại.";

function now() {
  return new Date().toISOString();
}

function ok(extra = {}) {
  return { ok: true, ...extra };
}

function fail(error) {
  return { ok: false, error };
}

function addHistory(ticket, actor, action, note = "") {
  ticket.history.push({ at: now(), by: actor?.name || "—", action, note });
  ticket.updatedAt = now();
}

function memberName(state, uid) {
  return (uid && state.members[uid]?.fullName) || "";
}

function defaultEvaluatorName(department) {
  return `Trưởng bộ phận ${department}`;
}

// Giá trị gửi lên khi Trưởng bộ phận chọn "tự đánh giá" (khác với "chưa chọn" = "")
const SELF_EVALUATOR = "__self__";

function normalizeDate(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null; // không hợp lệ
}

// ============================================
// Danh mục bộ phận
// ============================================
export function listDepartments() {
  return Object.values(read().departments).sort((a, b) => a.code.localeCompare(b.code));
}

// Nhận mã hoặc tên bộ phận, trả về mã đã chuẩn hóa hoặc null
function findDepartmentIn(state, value) {
  const v = String(value || "").trim().toLowerCase();
  if (!v) return null;
  const hit = Object.values(state.departments)
    .find(d => d.code.toLowerCase() === v || d.name.toLowerCase() === v);
  return hit ? hit.code : null;
}

// Kiểm tra mã bộ phận của một người có nằm trong danh mục không
export function departmentKnown(code) {
  return !!code && !!read().departments[code];
}

export function departmentName(code) {
  return read().departments[code]?.name || code || "—";
}

export function createDepartment({ code, name }) {
  const state = read();
  const c = String(code || "").trim().toUpperCase();
  const n = String(name || "").trim();
  if (!c) return fail("Mã bộ phận không được để trống.");
  if (!n) return fail("Tên bộ phận không được để trống.");
  if (!/^[A-Z0-9_-]{1,12}$/.test(c)) {
    return fail("Mã bộ phận chỉ gồm chữ không dấu, số, gạch ngang hoặc gạch dưới (tối đa 12 ký tự).");
  }
  if (state.departments[c]) return fail(`Mã bộ phận ${c} đã tồn tại.`);
  if (Object.values(state.departments).some(d => d.name.toLowerCase() === n.toLowerCase())) {
    return fail(`Tên bộ phận "${n}" đã tồn tại.`);
  }
  state.departments[c] = { code: c, name: n };
  write(state);
  return ok({ department: state.departments[c] });
}

// Sửa tên bộ phận. Mã không đổi vì SVTT, tài khoản và phiếu đang tham chiếu tới mã.
export function updateDepartment(code, name) {
  const state = read();
  const dept = state.departments[code];
  if (!dept) return fail("Bộ phận không tồn tại.");
  const n = String(name || "").trim();
  if (!n) return fail("Tên bộ phận không được để trống.");
  if (Object.values(state.departments).some(d => d.code !== code && d.name.toLowerCase() === n.toLowerCase())) {
    return fail(`Tên bộ phận "${n}" đã tồn tại.`);
  }
  dept.name = n;
  write(state);
  return ok({ department: { ...dept } });
}

export function deleteDepartment(code) {
  const state = read();
  if (!state.departments[code]) return fail("Bộ phận không tồn tại.");
  const internCount = Object.values(state.interns).filter(i => i.department === code).length;
  const memberCount = Object.values(state.members).filter(m => m.department === code).length;
  if (internCount || memberCount) {
    return fail(`Không thể xóa: còn ${internCount} SVTT và ${memberCount} tài khoản thuộc bộ phận này.`);
  }
  delete state.departments[code];
  write(state);
  return ok();
}

// ============================================
// Kỳ đánh giá
// ============================================
export function listPeriods() {
  return Object.values(read().periods).sort((a, b) => b.id.localeCompare(a.id));
}

// month dạng "YYYY-MM"
export function createPeriod({ month, name }) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ""))) {
    return fail("Tháng không hợp lệ. Định dạng đúng: năm-tháng, ví dụ 2026-11.");
  }
  const state = read();
  const id = `EV-${month}`;
  if (state.periods[id]) return fail(`Kỳ ${id} đã tồn tại.`);

  const [y, m] = month.split("-");
  state.periods[id] = {
    id,
    month,
    name: String(name || "").trim() || periodLabel(month),
    status: "dang_mo",
    openMode: "thu_cong",
    createdAt: now()
  };
  write(state);
  const sync = syncPeriodTickets(id);
  return ok({ period: state.periods[id], sync: sync.ok ? sync : null });
}

// Tạo phiếu cho mọi SVTT trong danh sách. Phiếu đã có thì giữ nguyên, không tạo trùng.
// ============================================
// Phiếu theo kỳ — tự động, không chọn từng SVTT
// ============================================
// Giả định (chờ xác nhận README mục 13.4):
//  - Một SVTT thuộc kỳ tháng M nếu có ít nhất 1 ngày thực tập trong tháng M.
//  - Kết thúc sớm: ngày về rơi trong tháng M nhưng trước ngày cuối tháng → phiếu được đánh dấu để ưu tiên.
//  - Về đúng ngày cuối tháng hoặc thực tập tiếp sang tháng sau → phiếu thường.
//  - Bắt đầu giữa tháng: vẫn tính vào tháng đó, được đánh dấu để tham khảo.

// Tên mặc định của kỳ, ví dụ "Kỳ 10/2026"
export function periodLabel(month) {
  const [y, m] = month.split("-").map(Number);
  return `Kỳ ${String(m).padStart(2, "0")}/${y}`;
}

// Kỳ "tháng M": từ ngày 26 tháng M-1 đến ngày 25 tháng M
function monthBounds(month) {
  const [y, m] = month.split("-").map(Number);
  const pad = n => String(n).padStart(2, "0");
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return {
    start: `${prevY}-${pad(prevM)}-26`,
    end: `${y}-${pad(m)}-25`
  };
}

function fmtDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

// true = thuộc kỳ, false = ngoài kỳ, null = thiếu ngày
export function internshipInPeriod(intern, month) {
  if (!intern.startDate || !intern.endDate) return null;
  const { start, end } = monthBounds(month);
  return intern.startDate <= end && intern.endDate >= start;
}

// Loại phiếu cho SVTT trong một tháng
export function evaluationReason(intern, month) {
  const { start, end } = monthBounds(month);
  if (intern.endDate && intern.endDate >= start && intern.endDate < end) {
    return { type: "early_leave", note: `Kết thúc thực tập sớm, ngày về ${fmtDate(intern.endDate)}` };
  }
  if (intern.startDate && intern.startDate > start && intern.startDate <= end) {
    return { type: "start_mid_month", note: `Bắt đầu thực tập ngày ${fmtDate(intern.startDate)}` };
  }
  return { type: "regular", note: "" };
}

// Phân loại toàn bộ SVTT theo kỳ
export function classifyInterns(periodId) {
  const state = read();
  const period = state.periods[periodId];
  const result = { eligible: [], outside: [], noDates: [], early: 0, startMid: 0 };
  if (!period) return result;
  for (const intern of Object.values(state.interns)) {
    const inside = internshipInPeriod(intern, period.month);
    if (inside === null) { result.noDates.push(intern); continue; }
    if (!inside) { result.outside.push(intern); continue; }
    result.eligible.push(intern);
    const reason = evaluationReason(intern, period.month);
    if (reason.type === "early_leave") result.early += 1;
    if (reason.type === "start_mid_month") result.startMid += 1;
  }
  return result;
}

// Đồng bộ phiếu của một kỳ với danh sách SVTT hiện tại:
//  - tạo phiếu còn thiếu cho SVTT thuộc kỳ;
//  - gỡ phiếu chưa được làm gì (chưa chấm, chưa gửi) của SVTT không còn thuộc kỳ.
// Phiếu đã có tiến độ không bị xóa.
// Phiếu mới của một SVTT trong kỳ. Người đánh giá lấy từ phân công của SVTT (áp dụng cho mọi kỳ).
function makeTicket(state, periodId, intern, extra = {}) {
  const period = state.periods[periodId];
  const reason = evaluationReason(intern, period.month);
  const stamp = now();
  const committeeUid = state.schoolCommittee[intern.school || ""] || null;
  const assigned = !!intern.evaluatorAssigned;
  return {
    id: `${periodId}-${intern.internId}`,
    periodId,
    internId: intern.internId,
    internName: intern.fullName,
    school: intern.school || "",
    department: intern.department,
    evaluatorUid: assigned ? (intern.evaluatorUid || null) : null,
    evaluatorName: assigned ? (intern.evaluatorName || "") : "",
    evaluatorAssigned: assigned,
    evaluationType: reason.type,
    evaluationNote: reason.note,
    status: STATUS.NOT_STARTED,
    scores: Array(ITEMS.length).fill(null),
    committeeUid,
    committeeName: memberName(state, committeeUid),
    committeeScore: null,
    strengths: "",
    improvements: "",
    sendCount: 0,
    returnReason: "",
    history: [],
    openedEarly: !!extra.openedEarly,
    openMode: extra.openMode || "",
    createdAt: stamp,
    updatedAt: stamp
  };
}

// Phân công trên phiếu đang có phải khớp với SVTT (chỉ khi phiếu chưa được chấm)
function syncTicketEvaluator(ticket, intern) {
  const assigned = !!intern.evaluatorAssigned;
  const uid = assigned ? (intern.evaluatorUid || null) : null;
  const name = assigned ? (intern.evaluatorName || "") : "";
  if (ticket.evaluatorAssigned === assigned && ticket.evaluatorUid === uid && ticket.evaluatorName === name) return false;
  ticket.evaluatorAssigned = assigned;
  ticket.evaluatorUid = uid;
  ticket.evaluatorName = name;
  ticket.updatedAt = now();
  return true;
}

export function syncPeriodTickets(periodId) {
  const state = read();
  const period = state.periods[periodId];
  if (!period) return fail("Kỳ đánh giá không tồn tại.");

  const groups = classifyInterns(periodId);
  const eligibleIds = new Set(groups.eligible.map(i => i.internId));
  let created = 0;
  let existing = 0;
  let removed = 0;
  let kept = 0;

  for (const intern of groups.eligible) {
    const id = `${periodId}-${intern.internId}`;
    if (state.tickets[id]) {
      existing += 1;
      if (state.tickets[id].status === STATUS.NOT_STARTED) syncTicketEvaluator(state.tickets[id], intern);
      continue;
    }
    state.tickets[id] = makeTicket(state, periodId, intern);
    created += 1;
  }

  for (const [id, t] of Object.entries(state.tickets)) {
    if (t.periodId !== periodId || eligibleIds.has(t.internId)) continue;
    const untouched = t.status === STATUS.NOT_STARTED && t.scores.every(v => v === null) && t.history.length === 0;
    if (untouched) {
      delete state.tickets[id];
      removed += 1;
    } else {
      kept += 1;
    }
  }

  write(state);
  return ok({
    created,
    existing,
    removed,
    kept,
    eligible: groups.eligible.length,
    early: groups.early,
    startMid: groups.startMid,
    outside: groups.outside.length,
    noDates: groups.noDates.length
  });
}

// Chỉ tạo thêm phiếu còn thiếu (giữ tương thích với nút cũ)
export function generateTickets(periodId) {
  const state = read();
  if (!state.periods[periodId]) return fail("Kỳ đánh giá không tồn tại.");
  if (Object.keys(state.interns).length === 0) return fail("Chưa có danh sách SVTT. Hãy nhập hoặc thêm SVTT trước.");
  const result = syncPeriodTickets(periodId);
  if (result.ok && result.eligible === 0) return fail("Không có SVTT nào thực tập trong tháng của kỳ này.");
  return result;
}

// ============================================
// Theo dõi SVTT sắp về và cảnh báo tạo phiếu
// ============================================
// Cảnh báo bắt đầu trước ngày về 14 ngày (README mục 13.4 chờ xác nhận thời hạn chính thức).
export const FOLLOW_UP_DAYS = 14;

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

// Số ngày từ fromIso đến toIso (âm nếu toIso đã qua)
function diffDays(fromIso, toIso) {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// Theo dõi từng SVTT có ngày về, tính theo ngày kiểm tra today
// level: "alert" (cần làm ngay), "info" (chưa đến hạn), null (đã có phiếu)
export function followUp(today = todayIso()) {
  const state = read();
  const rows = [];
  for (const intern of Object.values(state.interns)) {
    if (!intern.endDate) continue;

    const daysLeft = diffDays(today, intern.endDate);
    const month = periodMonthOf(intern.endDate);
    const periodId = `EV-${month}`;
    const periodExists = !!state.periods[periodId];
    const hasTicket = !!state.tickets[`${periodId}-${intern.internId}`];
    const dueDate = addDays(intern.endDate, -FOLLOW_UP_DAYS);
    const leavingSoon = daysLeft >= 0 && daysLeft <= FOLLOW_UP_DAYS;

    // Đã về rồi mà vẫn chưa có phiếu: bỏ qua nếu phiếu đã có
    if (daysLeft < 0 && hasTicket) continue;
    // Chưa đến hạn và còn xa: không cần theo dõi ở đây
    if (daysLeft > FOLLOW_UP_DAYS + 30 && !hasTicket) continue;

    const monthLabel = `${month.slice(5)}/${month.slice(0, 4)}`;
    let level = null;
    let message = "";
    if (hasTicket) {
      message = "Đã có phiếu";
    } else if (daysLeft < 0) {
      level = "alert";
      message = `Đã về ngày ${fmtDate(intern.endDate)} nhưng chưa có phiếu tháng ${monthLabel}`;
    } else if (today >= dueDate) {
      level = "alert";
      message = `Đến hạn tạo phiếu tháng ${monthLabel} (về ngày ${fmtDate(intern.endDate)})`;
    } else {
      level = "info";
      message = `Đến hạn tạo phiếu ngày ${fmtDate(dueDate)}`;
    }
    if (level === "alert" && !periodExists) {
      message += ` — chưa có kỳ tháng ${monthLabel}, cần tạo kỳ`;
    }

    rows.push({
      internId: intern.internId,
      internName: intern.fullName,
      department: intern.department,
      endDate: intern.endDate,
      daysLeft,
      leavingSoon,
      dueDate,
      periodId,
      periodExists,
      hasTicket,
      level,
      message
    });
  }
  return rows.sort((a, b) => a.endDate.localeCompare(b.endDate));
}

// Cảnh báo hiển thị theo vai trò: Phòng Nhân sự và Admin xem tất cả; Trưởng bộ phận chỉ xem bộ phận mình
export function followUpFor(actor, today = todayIso()) {
  if (!actor) return [];
  const rows = followUp(today);
  if (actor.role === "hr" || actor.role === "admin") return rows;
  if (actor.role === "supervisor") return rows.filter(r => r.department === actor.department);
  return [];
}

// Đồng bộ mọi kỳ đang mở; gọi khi SVTT thay đổi
export function syncOpenPeriods() {
  for (const period of Object.values(read().periods)) {
    if (period.status === "dang_mo" && isFullyOpen(period)) syncPeriodTickets(period.id);
  }
}

// ============================================
// Sinh viên thực tập (SVTT)
// ============================================
// Kiểm tra và chuẩn hóa một SVTT. Bộ phận phải đã có trong danh mục.
function cleanIntern(input, state) {
  const internId = String(input.internId || "").trim().toUpperCase();
  const fullName = String(input.fullName || "").trim();
  const school = String(input.school || "").trim();
  const rawDept = String(input.department || "").trim();
  const department = findDepartmentIn(state, rawDept);
  const startDate = normalizeDate(input.startDate);
  const endDate = normalizeDate(input.endDate);

  const problems = [];
  if (!internId) problems.push("thiếu Mã SV");
  if (!fullName) problems.push("thiếu Họ tên");
  if (!rawDept) problems.push("thiếu Bộ phận");
  else if (!department) problems.push(`Bộ phận "${rawDept}" chưa có trong danh mục`);
  if (startDate === null) problems.push("Ngày bắt đầu không đúng định dạng");
  if (endDate === null) problems.push("Ngày kết thúc không đúng định dạng");

  if (problems.length) return { error: problems.join("; ") };
  return {
    value: { internId, fullName, school, department, startDate: startDate || "", endDate: endDate || "" }
  };
}

export function listInterns() {
  return Object.values(read().interns).sort((a, b) => a.internId.localeCompare(b.internId));
}

export function createIntern(input) {
  const state = read();
  const cleaned = cleanIntern(input, state);
  if (cleaned.error) return fail(cleaned.error);
  const { value } = cleaned;
  if (state.interns[value.internId]) return fail(`Mã SV ${value.internId} đã tồn tại.`);

  state.interns[value.internId] = { ...value, importedAt: now(), updatedAt: now() };
  write(state);
  syncOpenPeriods();
  return ok({ intern: state.interns[value.internId] });
}

// Sửa SVTT. Mã SV không đổi. Phiếu chưa gửi được cập nhật theo; phiếu đã chốt giữ nguyên snapshot.
export function updateIntern(internId, input) {
  const state = read();
  const existing = state.interns[internId];
  if (!existing) return fail("SVTT không tồn tại.");

  const cleaned = cleanIntern({ ...input, internId }, state);
  if (cleaned.error) return fail(cleaned.error);
  const next = cleaned.value;

  const ticketList = Object.values(state.tickets).filter(t => t.internId === internId);
  const deptChanged = next.department !== existing.department;
  if (deptChanged && ticketList.some(t => ![STATUS.NOT_STARTED, STATUS.IN_PROGRESS].includes(t.status))) {
    return fail("Không đổi bộ phận: SVTT này đã có phiếu được gửi, trả về hoặc chốt.");
  }

  for (const t of ticketList) {
    if (t.status === STATUS.FINALIZED) continue;
    t.internName = next.fullName;
    t.school = next.school;
    if (deptChanged) {
      t.department = next.department;
      t.evaluatorUid = null;
      t.evaluatorName = "";
      t.evaluatorAssigned = false;
      t.updatedAt = now();
      t.history.push({ at: now(), by: "Admin", action: "Đổi bộ phận", note: `Chuyển sang ${next.department}` });
    }
  }

  state.interns[internId] = { ...existing, ...next, updatedAt: now() };
  if (deptChanged) setInternEvaluator(state, internId, { uid: null, name: "", assigned: false, by: "Admin" });
  write(state);
  syncOpenPeriods();
  return ok({ intern: state.interns[internId] });
}

export function deleteIntern(internId) {
  const state = read();
  if (!state.interns[internId]) return fail("SVTT không tồn tại.");
  const own = Object.values(state.tickets).filter(t => t.internId === internId);
  // Phiếu tự sinh nhưng chưa ai chấm/gửi thì được xóa cùng SVTT; phiếu đã có tiến độ thì giữ lại để lưu lịch sử
  const touched = own.some(t =>
    t.status !== STATUS.NOT_STARTED ||
    (t.scores || []).some(v => v !== null && v !== undefined && v !== "") ||
    (t.sendCount || 0) > 0
  );
  if (touched) return fail("Không xóa được: SVTT đã có phiếu đã chấm hoặc đã gửi. Cần giữ lại để lưu lịch sử.");
  own.forEach(t => { delete state.tickets[t.id]; });
  delete state.interns[internId];
  write(state);
  return ok();
}

// rows: kết quả của parseCsv().rows. Không ghi đè SVTT đã có.
export function importInterns(rows) {
  const state = read();
  const seenInFile = new Set();
  const errors = [];
  let added = 0;
  let skipped = 0;

  for (const row of rows) {
    const [internId, fullName, school, department, startDate, endDate] = row.cells;
    const cleaned = cleanIntern({ internId, fullName, school, department, startDate, endDate }, state);
    if (cleaned.error) {
      errors.push({ line: row.line, message: cleaned.error });
      continue;
    }
    const id = cleaned.value.internId;
    if (seenInFile.has(id)) {
      errors.push({ line: row.line, message: `Mã SV ${id} bị trùng trong file` });
      continue;
    }
    seenInFile.add(id);

    if (state.interns[id]) {
      skipped += 1;
      continue;
    }
    state.interns[id] = { ...cleaned.value, importedAt: now(), updatedAt: now() };
    added += 1;
  }

  write(state);
  syncOpenPeriods();
  return { added, skipped, errors, total: rows.length };
}

// ============================================
// CSV
// ============================================
function splitCsvLine(line, delimiter) {
  const cells = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

// Trả về { headers, rows: [{ line, cells }] }. Dòng trống bị bỏ qua.
export function parseCsv(text) {
  const lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/);
  const first = lines.find(l => l.trim() !== "") || "";
  const delimiter = first.split(";").length > first.split(",").length ? ";" : ",";
  const all = [];
  lines.forEach((raw, idx) => {
    if (raw.trim() === "") return;
    all.push({ line: idx + 1, cells: splitCsvLine(raw, delimiter) });
  });
  if (all.length === 0) return { headers: [], rows: [] };
  return { headers: all[0].cells, rows: all.slice(1) };
}

// ============================================
// Tài khoản: vai trò và bộ phận do Admin chỉnh (mô phỏng)
// ============================================
// users: danh sách hồ sơ từ Firestore. Chỉ đồng bộ tài khoản đã duyệt có vai trò nội bộ.
// Giữ nguyên vai trò/bộ phận Admin đã chỉnh trước đó.
export function syncMembers(users) {
  const state = read();
  const approved = new Set();

  for (const u of users) {
    const uid = u.id || u.uid;
    if (!uid) continue;
    if (u.status !== "approved" || u.isActive !== true) continue;
    if (!Object.keys(MEMBER_ROLES).includes(u.role)) continue;

    approved.add(uid);
    const existing = state.members[uid];
    if (existing) {
      existing.email = u.email || existing.email;
      existing.fullName = u.fullName || existing.fullName;
      // Vai trò và bộ phận theo Firestore (không giữ bản cũ trên máy)
      existing.role = u.role;
      existing.department = u.department || "";
    } else {
      state.members[uid] = {
        uid,
        email: u.email || "",
        fullName: u.fullName || u.email || "",
        role: u.role,
        department: u.department || ""
      };
    }
  }

  for (const uid of Object.keys(state.members)) {
    if (!approved.has(uid)) delete state.members[uid];
  }

  write(state);
  return Object.keys(state.members).length;
}

// Gỡ tài khoản khỏi danh bạ và bỏ phân công của người đó ở các phiếu chưa chốt
export function removeMember(uid) {
  const state = read();
  delete state.members[uid];
  for (const t of Object.values(state.tickets)) {
    if (t.evaluatorUid === uid && EDITABLE.includes(t.status)) {
      t.evaluatorUid = null;
      t.evaluatorName = ""; t.evaluatorAssigned = false;
      addHistory(t, { name: "Admin" }, "Bỏ phân công", "Người đánh giá đã bị xóa khỏi hệ thống");
    }
  }
  unassignCommittee(state, uid);
  write(state);
  return ok();
}

// Bỏ phân công Tổ CTSV của tài khoản ở các phiếu chưa chốt
function unassignCommittee(state, uid) {
  for (const [school, id] of Object.entries(state.schoolCommittee)) {
    if (id === uid) delete state.schoolCommittee[school];
  }
  for (const t of Object.values(state.tickets)) {
    if (t.committeeUid === uid && t.status !== STATUS.FINALIZED) {
      t.committeeUid = null;
      t.committeeName = "";
      addHistory(t, { name: "Admin" }, "Bỏ phân công Tổ CTSV", "Tài khoản đã bị gỡ hoặc đổi vai trò");
    }
  }
}

export function listMembers() {
  return Object.values(read().members).sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function getMember(uid) {
  return read().members[uid] || null;
}

// Người hướng dẫn thuộc một bộ phận
export function mentorsOf(department) {
  return listMembers().filter(m => m.role === "mentor" && m.department === department);
}

// Ghi đè vai trò/bộ phận cho tài khoản đã đồng bộ
export function updateMember(uid, { role, department }) {
  const state = read();
  const member = state.members[uid];
  if (!member) return fail("Tài khoản không tồn tại hoặc chưa được duyệt.");
  if (!Object.keys(MEMBER_ROLES).includes(role)) return fail("Vai trò không hợp lệ.");

  let dept = "";
  if (!NO_DEPARTMENT_ROLES.includes(role)) {
    dept = findDepartmentIn(state, department);
    if (!dept) return fail("Trưởng bộ phận và người hướng dẫn phải thuộc một bộ phận có trong danh mục.");
  }

  const changed = member.role !== role || member.department !== dept;
  if (changed) {
    // Bỏ phân công của tài khoản này ở các phiếu chưa gửi
    for (const t of Object.values(state.tickets)) {
      if (t.evaluatorUid === uid && EDITABLE.includes(t.status)) {
        t.evaluatorUid = null;
        t.evaluatorName = ""; t.evaluatorAssigned = false;
        addHistory(t, { name: "Admin" }, "Bỏ phân công", "Vai trò hoặc bộ phận của người đánh giá đã thay đổi");
      }
    }
  }

  if (changed && member.role === "committee") unassignCommittee(state, uid);
  member.role = role;
  member.department = dept;
  write(state);
  return ok({ member: { ...member } });
}

// Hồ sơ hiệu lực: áp dụng vai trò/bộ phận Admin đã chỉnh lên hồ sơ Firestore
// Vai trò và bộ phận lấy đúng từ hồ sơ Firestore (không còn đổi vai trò mô phỏng trên từng trình duyệt)
export function effectiveProfile(uid, profile) {
  return profile;
}

// ============================================
// Phân quyền (mô phỏng — quy tắc thật phải nằm ở máy chủ/Firestore Rules)
// ============================================
function isEvaluatorOf(ticket, actor) {
  if (ticket.evaluatorUid) return ticket.evaluatorUid === actor.uid;
  return isSelfAssignedSupervisor(ticket, actor);
}

export function canView(ticket, actor) {
  if (!ticket || !actor) return false;
  if (actor.role === "hr") return true;
  // Trưởng bộ phận: chỉ phiếu tự đánh giá của mình hoặc phiếu người hướng dẫn gửi lên chờ duyệt
  if (actor.role === "supervisor") {
    return actor.department === ticket.department
      && (isSelfAssignedSupervisor(ticket, actor) || ticket.status === STATUS.SUP_REVIEW);
  }
  if (actor.role === "mentor") return ticket.evaluatorUid === actor.uid;
  if (actor.role === "committee") return ticket.committeeUid === actor.uid;
  return false;
}

// Bộ phận của chính Phòng Nhân sự. Phòng Nhân sự có người hướng dẫn riêng, và
// chính người dùng Phòng Nhân sự cũng có thể chấm SVTT thuộc bộ phận này.
export const HR_DEPARTMENT = "PNS";

function rolePermissions(ticket, actor) {
  const none = {
    scores: false, committeeScores: false, strengths: false, improvements: false,
    submit: false, finalize: false, reopen: false,
    assign: false, committeeAssign: false, approve: false, supReturn: false, print: false
  };
  if (!ticket || !actor) return none;

  const editable = EDITABLE.includes(ticket.status);
  const finalized = ticket.status === STATUS.FINALIZED;

  // Phòng Nhân sự: phân công người hướng dẫn (mọi bộ phận) và Tổ Công tác sinh viên; không còn bước chốt
  if (actor.role === "hr") {
    const base = { ...none, assign: !finalized, committeeAssign: !finalized, reopen: finalized, print: finalized };
    // SVTT của Phòng Nhân sự: tự chấm như Trưởng bộ phận
    if (ticket.department === HR_DEPARTMENT && editable) {
      return { ...base, scores: true, strengths: true, improvements: true, submit: true };
    }
    return base;
  }

  // Tổ Công tác sinh viên: chỉ phiếu được Phòng Nhân sự giao; chấm điểm và chốt ở bước Tổ
  if (actor.role === "committee") {
    if (ticket.committeeUid !== actor.uid) return none;
    const scoring = ticket.status === STATUS.COMMITTEE;
    // Tổ CTSV không trả về: nhập điểm và xác nhận chốt là một bước
    return { ...none, committeeScores: scoring, finalize: scoring };
  }

  if (!canView(ticket, actor)) return none;

  const base = { ...none, assign: actor.role === "supervisor" && editable };
  // Phiếu người hướng dẫn gửi lên: Trưởng bộ phận duyệt (gửi Tổ CTSV) hoặc trả về người hướng dẫn
  if (actor.role === "supervisor" && ticket.status === STATUS.SUP_REVIEW) {
    return { ...base, approve: true, supReturn: true };
  }
  if (isEvaluatorOf(ticket, actor)) {
    return { ...base, scores: editable, strengths: editable, improvements: editable, submit: editable };
  }
  return base;
}

// Chấm công do Người hướng dẫn được phân công thực hiện (cùng quyền với điểm)
export function permissionsFor(ticket, actor) {
  const p = rolePermissions(ticket, actor);
  // In phiếu: chỉ PNS, Trưởng bộ phận và Người hướng dẫn được in phiếu đã chốt mình xem được
  const print = ticket?.status === STATUS.FINALIZED
    && ["hr", "supervisor", "mentor"].includes(actor?.role)
    && canView(ticket, actor);
  const month = read().periods[ticket?.periodId]?.month || "";
  return { ...p, print, attendance: attendanceAllowed(ticket, actor) && attendanceWindowOpen(month, actor) };
}

// Chấm công là công việc hằng ngày, không khóa theo trạng thái chốt: Tổ CTSV có thể chốt
// trước khi bộ phận chấm công xong. Quyền chấm công theo vai trò như trước.
function attendanceAllowed(ticket, actor) {
  if (!ticket || !actor) return false;
  if (isSelfAssignedSupervisor(ticket, actor)) return true;
  // Xét quyền chấm điểm như thể phiếu đang mở, để chấm công không bị khóa theo trạng thái
  return rolePermissions({ ...ticket, status: STATUS.IN_PROGRESS }, actor).scores;
}

// Trưởng bộ phận được phân công tự đánh giá SVTT thì được chấm công
function isSelfAssignedSupervisor(ticket, actor) {
  return actor?.role === "supervisor"
    && actor.department === ticket.department
    && ticket.department !== HR_DEPARTMENT
    && !!ticket.evaluatorAssigned && !ticket.evaluatorUid;
}

// Phòng Nhân sự chỉ tự đánh giá SVTT của chính Phòng Nhân sự
function selfAllowed(ticket, actor) {
  return actor.role !== "hr" || ticket.department === HR_DEPARTMENT;
}

// Trưởng bộ phận giao phiếu cho người hướng dẫn cùng bộ phận (mentorUid = null: tự chấm)
export function assignEvaluator(ticketId, actor, mentorUid) {
  const state = read();
  const ticket = state.tickets[ticketId];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).assign) {
    return fail("Bạn không có quyền phân công phiếu này, hoặc phiếu đã chốt.");
  }

  if (!mentorUid) return fail("Hãy chọn người đánh giá hoặc \"Trưởng bộ phận tự đánh giá\" trước khi lưu.");
  if (mentorUid === SELF_EVALUATOR) {
    if (!selfAllowed(ticket, actor)) return fail("Phòng Nhân sự chỉ tự đánh giá SVTT của Phòng Nhân sự.");
    ticket.evaluatorUid = null;
    ticket.evaluatorName = actor.name || defaultEvaluatorName(ticket.department);
    ticket.evaluatorAssigned = true;
    addHistory(ticket, actor, "Phân công", "Trưởng bộ phận tự đánh giá");
    setInternEvaluator(state, ticket.internId, { uid: null, name: ticket.evaluatorName, by: actor.name });
  } else {
    const mentor = state.members[mentorUid];
    if (!mentor || mentor.role !== "mentor" || mentor.department !== ticket.department) {
      return fail("Người hướng dẫn phải là tài khoản thuộc đúng bộ phận của phiếu.");
    }
    ticket.evaluatorUid = mentorUid;
    ticket.evaluatorName = mentor.fullName;
    ticket.evaluatorAssigned = true;
    addHistory(ticket, actor, "Phân công", `Giao cho ${mentor.fullName}`);
    setInternEvaluator(state, ticket.internId, { uid: mentorUid, name: mentor.fullName, by: actor.name });
  }

  write(state);
  return ok({ ticket: { ...ticket } });
}

// Gán hàng loạt: chọn nhiều phiếu, giao cho cùng một người hướng dẫn (hoặc tự đánh giá khi mentorUid = null).
// Chỉ xử lý phiếu mà actor được phép phân công; phần còn lại được báo lại là bỏ qua.
export function assignEvaluatorBulk(ticketIds, actor, mentorUid) {
  const state = read();
  const ids = [...new Set(ticketIds || [])];
  if (!ids.length) return fail("Chưa chọn phiếu nào.");

  if (!mentorUid) return fail("Hãy chọn người đánh giá hoặc \"Trưởng bộ phận tự đánh giá\" trước khi gán.");
  const isSelf = mentorUid === SELF_EVALUATOR;
  let mentor = null;
  if (!isSelf) {
    mentor = state.members[mentorUid];
    if (!mentor || mentor.role !== "mentor") return fail("Người hướng dẫn không hợp lệ.");
  }

  let updated = 0;
  let skipped = 0;
  for (const id of ids) {
    const ticket = state.tickets[id];
    if (!ticket || !permissionsFor(ticket, actor).assign) { skipped++; continue; }
    if (isSelf && !selfAllowed(ticket, actor)) { skipped++; continue; }
    if (!isSelf) {
      if (mentor.department !== ticket.department) { skipped++; continue; }
      ticket.evaluatorUid = mentorUid;
      ticket.evaluatorName = mentor.fullName;
      ticket.evaluatorAssigned = true;
      addHistory(ticket, actor, "Phân công", `Giao cho ${mentor.fullName} (gán hàng loạt)`);
      setInternEvaluator(state, ticket.internId, { uid: mentorUid, name: mentor.fullName, by: actor.name });
    } else {
      ticket.evaluatorUid = null;
      ticket.evaluatorName = actor.name || defaultEvaluatorName(ticket.department);
      ticket.evaluatorAssigned = true;
      addHistory(ticket, actor, "Phân công", "Trưởng bộ phận tự đánh giá (gán hàng loạt)");
      setInternEvaluator(state, ticket.internId, { uid: null, name: ticket.evaluatorName, by: actor.name });
    }
    updated++;
  }

  if (!updated) return fail("Không gán được phiếu nào: phiếu đã chốt, ngoài quyền của bạn, hoặc người hướng dẫn khác bộ phận.");
  write(state);
  return ok({ updated, skipped });
}

// ============================================
// Phòng Nhân sự giao Tổ Công tác sinh viên theo Trường: áp dụng cho mọi phiếu chưa chốt của Trường đó
// và cho phiếu tạo sau này. Mỗi Trường có một người phụ trách.
export function assignCommitteeToSchool(school, actor, committeeUid) {
  if (!actor || actor.role !== "hr") return fail("Chỉ Phòng Nhân sự mới được phân công Tổ Công tác sinh viên.");
  const state = read();
  const key = String(school ?? "");
  const member = state.members[committeeUid];
  if (!member || member.role !== "committee") return fail("Hãy chọn một tài khoản Tổ Công tác sinh viên.");

  state.schoolCommittee[key] = committeeUid;
  let updated = 0;
  for (const t of Object.values(state.tickets)) {
    if ((t.school || "") !== key || t.status === STATUS.FINALIZED) continue;
    t.committeeUid = committeeUid;
    t.committeeName = member.fullName;
    addHistory(t, actor, "Phân công Tổ CTSV", `Giao cho ${member.fullName} (theo Trường ${key || "chưa có"})`);
    updated++;
  }
  write(state);
  return ok({ updated });
}

// Giao nhiều Trường cho một Tổ CTSV trong một lần ghi
export function assignCommitteeToSchools(schools, actor, committeeUid) {
  if (!actor || actor.role !== "hr") return fail("Chỉ Phòng Nhân sự mới được phân công Tổ Công tác sinh viên.");
  const keys = [...new Set((schools || []).map(x => String(x ?? "")))];
  if (!keys.length) return fail("Chưa chọn Trường nào.");
  const state = read();
  const member = state.members[committeeUid];
  if (!member || member.role !== "committee") return fail("Hãy chọn một tài khoản Tổ Công tác sinh viên.");

  let updated = 0;
  for (const key of keys) state.schoolCommittee[key] = committeeUid;
  for (const t of Object.values(state.tickets)) {
    const key = t.school || "";
    if (!keys.includes(key) || t.status === STATUS.FINALIZED) continue;
    t.committeeUid = committeeUid;
    t.committeeName = member.fullName;
    addHistory(t, actor, "Phân công Tổ CTSV", `Giao cho ${member.fullName} (theo Trường ${key || "chưa có"})`);
    updated++;
  }
  write(state);
  return ok({ updated, schools: keys.length });
}

// Danh sách SVTT trong phạm vi người xem, không phụ thuộc kỳ đang mở.
// HR: tất cả; Trưởng bộ phận: SVTT của bộ phận; Người hướng dẫn: SVTT được giao cho mình.
// Có periodId thì chỉ lấy SVTT có thực tập trong tháng của kỳ và gắn kèm trạng thái phiếu của kỳ đó.
export function rosterFor(actor, periodId = null) {
  if (!actor) return [];
  const state = read();
  const month = periodId ? String(periodId).replace(/^EV-/, "") : null;
  return Object.values(state.interns)
    .filter(i => {
      if (actor.role === "hr") return true;
      if (actor.role === "supervisor") return i.department === actor.department;
      if (actor.role === "mentor") return !!i.evaluatorUid && i.evaluatorUid === actor.uid;
      return false;
    })
    .filter(i => !month || internSpanFor(i, month))
    .sort((a, b) => a.internId.localeCompare(b.internId))
    .map(i => {
      const ticket = periodId ? state.tickets[`${periodId}-${i.internId}`] : null;
      return {
        internId: i.internId,
        fullName: i.fullName,
        department: i.department,
        school: i.school || "",
        startDate: i.startDate,
        endDate: i.endDate,
        evaluatorAssigned: !!i.evaluatorAssigned,
        evaluatorUid: i.evaluatorUid || null,
        evaluatorName: i.evaluatorName || "",
        ticketStatus: ticket ? ticket.status : null
      };
    });
}

// Các Trường trong kỳ: số SVTT/phiếu, số phiếu đang chờ Tổ CTSV, số đã có điểm Tổ CTSV, người phụ trách
export function listCommitteeSchools(periodId = null) {
  const state = read();
  const groups = new Map();
  const group = key => {
    if (!groups.has(key)) {
      groups.set(key, {
        school: key, total: 0, open: 0, finalized: 0, toCommittee: 0, scored: 0,
        committeeUid: state.schoolCommittee[key] || null, committeeName: ""
      });
    }
    return groups.get(key);
  };
  // Mọi Trường có SVTT, kể cả khi chưa có kỳ mở
  for (const i of Object.values(state.interns)) group(i.school || "").total += 1;
  for (const t of Object.values(state.tickets)) {
    if (periodId && t.periodId !== periodId) continue;
    const g = group(t.school || "");
    if (t.status === STATUS.FINALIZED) g.finalized += 1; else g.open += 1;
    if (t.status === STATUS.COMMITTEE) g.toCommittee += 1;
    if (typeof t.committeeScore === "number") g.scored += 1;
  }
  for (const g of groups.values()) g.committeeName = memberName(state, g.committeeUid);
  return [...groups.values()].sort((a, b) => a.school.localeCompare(b.school, "vi"));
}

// ============================================
// Kỳ hiện hành và truy vấn phiếu
// ============================================
// Tổng hợp tiến độ từng người hướng dẫn trong bộ phận (Trưởng bộ phận xem)
export function mentorProgress(actor, periodId = null) {
  const rows = new Map();
  for (const t of listTickets(actor, periodId)) {
    const key = !t.evaluatorAssigned ? "__waiting__" : (t.evaluatorUid || "__self__");
    if (!rows.has(key)) {
      rows.set(key, {
        key,
        name: key === "__waiting__" ? "Chưa giao người đánh giá"
          : key === "__self__" ? "Trưởng bộ phận tự đánh giá"
          : (t.evaluatorName || "Chưa rõ tên"),
        waiting: key === "__waiting__",
        self: key === "__self__",
        total: 0, todo: 0, review: 0, committee: 0, finalized: 0
      });
    }
    const r = rows.get(key);
    r.total += 1;
    if (EDITABLE.includes(t.status)) r.todo += 1;
    else if (t.status === STATUS.SUP_REVIEW) r.review += 1;
    else if (t.status === STATUS.COMMITTEE) r.committee += 1;
    else if (t.status === STATUS.FINALIZED) r.finalized += 1;
  }
  const rank = r => (r.waiting ? 2 : r.self ? 1 : 0);
  return [...rows.values()].sort((a, b) => rank(a) - rank(b) || b.todo - a.todo || a.name.localeCompare(b.name, "vi"));
}

// Thống kê: Trưởng bộ phận xem toàn bộ phiếu của bộ phận (không giới hạn phiếu được thao tác)
export function listDeptTickets(actor, periodId = null) {
  if (actor?.role !== "supervisor") return listTickets(actor, periodId);
  return listAllTickets(periodId).filter(t => t.department === actor.department);
}

export function activePeriod() {
  return listPeriods().find(p => p.status === "dang_mo") || null;
}

export function listTickets(actor, periodId = null) {
  return Object.values(read().tickets)
    .filter(t => canView(t, actor))
    .filter(t => !periodId || t.periodId === periodId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(t => ({ ...t }));
}

// Số liệu tổng quan theo bộ phận (kéo từ dept_stats, chỉ có tổng và số đã chốt)
export function listDeptStats(periodId = null) {
  return Object.values(read().deptStats || {})
    .filter(s => !periodId || s.periodId === periodId)
    .map(s => ({ ...s }));
}

export function listDeptEvaluators(periodId = null) {
  return Object.values(read().deptEvaluators || {})
    .filter(s => !periodId || s.periodId === periodId)
    .map(s => ({ ...s }));
}

export function listCommitteeStats(periodId = null) {
  return Object.values(read().committeeStats || {})
    .filter(s => !periodId || s.periodId === periodId)
    .map(s => ({ ...s }));
}

export function listAllTickets(periodId = null) {
  return Object.values(read().tickets)
    .filter(t => !periodId || t.periodId === periodId)
    .map(t => ({ ...t }));
}

export function getTicket(id) {
  const t = read().tickets[id];
  return t ? { ...t } : null;
}

// Việc cần làm theo vai trò
export function todoFor(actor, periodId = null) {
  const tickets = listTickets(actor, periodId);
  if (actor.role === "supervisor") {
    // Phiếu chưa giao người hướng dẫn còn mở, và phiếu người hướng dẫn gửi lên đang chờ duyệt
    return tickets.filter(t => (!t.evaluatorUid && EDITABLE.includes(t.status)) || t.status === STATUS.SUP_REVIEW);
  }
  if (actor.role === "committee") {
    return tickets.filter(t => t.status === STATUS.COMMITTEE);
  }
  if (actor.role === "mentor") {
    return tickets.filter(t => EDITABLE.includes(t.status));
  }
  if (actor.role === "hr") {
    return tickets.filter(t => t.status === STATUS.COMMITTEE);
  }
  return [];
}

// ============================================
// Thao tác (mô phỏng)
// ============================================
// Lưu nháp: điểm và nhận xét. Chỉ ghi phần người dùng được phép sửa.
export function saveDraft(id, actor, { scores, committeeScore, committeeParts, committeeReason, notes = {} }) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  const p = permissionsFor(ticket, actor);

  if (scores) {
    if (!p.scores) return fail("Bạn không có quyền sửa điểm của phiếu này.");
    for (const v of scores) {
      if (v === null) continue;
      if (typeof v !== "number" || v < SCORE_MIN || v > SCORE_MAX) {
        return fail(`Điểm phải từ ${SCORE_MIN} đến ${SCORE_MAX}.`);
      }
    }
    ticket.scores = [...scores];
    if (ticket.status === STATUS.NOT_STARTED) ticket.status = STATUS.IN_PROGRESS;
    addHistory(ticket, actor, "Lưu điểm");
  }

  if (committeeReason !== undefined) {
    if (!p.committeeScores) return fail("Bạn không có quyền nhập lý do chấm điểm Tổ Công tác sinh viên.");
    ticket.committeeReason = String(committeeReason ?? "").trim();
  }

  if (committeeParts !== undefined) {
    if (!p.committeeScores) return fail("Bạn không có quyền chấm điểm Tổ Công tác sinh viên cho phiếu này.");
    if (committeeParts !== null) {
      const err = checkCommitteeParts(committeeParts);
      if (err) return fail(err);
    }
    ticket.committeeParts = committeeParts ? [...committeeParts] : null;
    ticket.committeeScore = committeeTotal(committeeParts);
    addHistory(ticket, actor, "Lưu điểm Tổ CTSV");
  } else if (committeeScore !== undefined) {
    if (!p.committeeScores) return fail("Bạn không có quyền chấm điểm Tổ Công tác sinh viên cho phiếu này.");
    const v = committeeScore;
    if (v !== null && (typeof v !== "number" || v < SCORE_MIN || v > SCORE_MAX || Math.round(v * 2) !== v * 2)) {
      return fail(`Điểm Tổ Công tác sinh viên phải từ ${SCORE_MIN} đến ${SCORE_MAX}, bước 0.5.`);
    }
    ticket.committeeScore = v;
    addHistory(ticket, actor, "Lưu điểm Tổ CTSV");
  }

  const fieldPerm = { strengths: p.strengths, improvements: p.improvements };
  for (const [field, value] of Object.entries(notes)) {
    if (!(field in fieldPerm) || !fieldPerm[field]) continue;
    ticket[field] = String(value ?? "");
  }

  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

export const MIN_NOTE = 30;
export const MIN_COMMITTEE_REASON = 30;

// Các điều kiện còn thiếu trước khi gửi phê duyệt (rỗng nếu đã đủ)
export function submitBlockers({ scores = [], strengths = "", improvements = "" } = {}) {
  const blockers = [];
  const unscored = ITEMS.filter((item, i) => scores[i] === null || scores[i] === undefined).map(item => item.key);
  if (unscored.length) blockers.push(`Chưa chấm ${unscored.length} hạng mục: ${unscored.join(", ")}`);
  const lenStrengths = String(strengths || "").trim().length;
  const lenImprovements = String(improvements || "").trim().length;
  if (lenStrengths < MIN_NOTE) blockers.push(`Ô "Ưu điểm" còn thiếu ${MIN_NOTE - lenStrengths} ký tự (tối thiểu ${MIN_NOTE})`);
  if (lenImprovements < MIN_NOTE) blockers.push(`Ô "Điểm hạn chế" còn thiếu ${MIN_NOTE - lenImprovements} ký tự (tối thiểu ${MIN_NOTE})`);
  return blockers;
}

export function submit(id, actor) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).submit) return fail("Phiếu này không ở trạng thái có thể gửi.");

  const blockers = submitBlockers({ scores: ticket.scores, strengths: ticket.strengths, improvements: ticket.improvements });
  if (blockers.length) return fail("Chưa thể gửi: " + blockers.join("; ") + ".");

  // Phòng Nhân sự tự chấm SVTT của PNS: phải qua Trưởng bộ phận Nhân sự duyệt
  const hrOwn = actor.role === "hr" && ticket.department === HR_DEPARTMENT;
  if (hrOwn && !hasSupervisorOf(all, HR_DEPARTMENT)) {
    return fail("Chưa có Trưởng bộ phận Nhân sự. Phòng Nhân sự cần duyệt tài khoản Trưởng bộ phận thuộc bộ phận PNS trước khi gửi phiếu.");
  }
  // Người hướng dẫn gửi thì phải qua Trưởng bộ phận duyệt; Trưởng bộ phận tự chấm (hoặc tự gửi) thì gửi thẳng Tổ Công tác sinh viên
  const viaMentor = hrOwn || (actor.role === "mentor" && !!ticket.evaluatorUid && ticket.evaluatorUid === actor.uid);
  ticket.status = viaMentor ? STATUS.SUP_REVIEW : STATUS.COMMITTEE;
  ticket.sendCount += viaMentor ? 0 : 1;
  ticket.returnReason = "";
  addHistory(ticket, actor, viaMentor ? "Gửi Trưởng bộ phận duyệt" : "Gửi Tổ Công tác sinh viên");
  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

// Trưởng bộ phận duyệt phiếu của người hướng dẫn rồi gửi lên Tổ Công tác sinh viên
export function approveTicket(id, actor) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).approve) return fail("Chỉ Trưởng bộ phận của bộ phận này mới được duyệt phiếu đang chờ.");

  ticket.status = STATUS.COMMITTEE;
  ticket.sendCount += 1;
  addHistory(ticket, actor, "Trưởng bộ phận duyệt", "Đã gửi Tổ Công tác sinh viên");
  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

// Trưởng bộ phận trả phiếu về người hướng dẫn để bổ sung; bắt buộc có lý do
export function supervisorReturn(id, actor, reason) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).supReturn) return fail("Chỉ phiếu đang chờ Trưởng bộ phận duyệt mới được trả về.");
  const text = String(reason || "").trim();
  if (!text) return fail("Phải nhập lý do khi trả phiếu về người hướng dẫn.");

  ticket.status = STATUS.RETURNED;
  ticket.returnReason = text;
  addHistory(ticket, actor, "Trưởng bộ phận trả về", text);
  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

// Phòng Nhân sự mở lại phiếu đã chốt để chỉnh sửa; bắt buộc có lý do (ghi vào lịch sử)
export function reopen(id, actor, reason) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).reopen) return fail("Chỉ phiếu đã chốt mới được mở lại.");
  const text = String(reason || "").trim();
  if (text.length < 10) return fail("Nhập lý do mở lại, ít nhất 10 ký tự.");

  ticket.status = STATUS.RETURNED;
  ticket.returnReason = `Mở lại sau khi chốt: ${text}`;
  addHistory(ticket, actor, "Mở lại phiếu", text);
  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

// Tổ Công tác sinh viên: nhập điểm và xác nhận chốt trong cùng một bước
export function finalize(id, actor, committeeParts, committeeReason) {
  const all = read();
  const ticket = all.tickets[id];
  if (!ticket) return fail("Phiếu không tồn tại.");
  if (!permissionsFor(ticket, actor).finalize) return fail("Chỉ Tổ Công tác sinh viên được chốt phiếu đang chờ chấm điểm.");
  if (committeeReason !== undefined) ticket.committeeReason = String(committeeReason ?? "").trim();
  const reasonLen = String(ticket.committeeReason || "").trim().length;
  if (reasonLen < MIN_COMMITTEE_REASON) {
    return fail(`Lý do được điểm phải có ít nhất ${MIN_COMMITTEE_REASON} ký tự (hiện ${reasonLen}).`);
  }

  if (Array.isArray(committeeParts)) {
    const err = checkCommitteeParts(committeeParts);
    if (err) return fail(err);
    ticket.committeeParts = [...committeeParts];
    ticket.committeeScore = committeeTotal(committeeParts);
  }

  const v = ticket.committeeScore;
  if (typeof v !== "number") return fail("Hãy nhập đủ hai ô điểm Tổ CTSV trước khi xác nhận chốt.");
  if (v < SCORE_MIN || v > SCORE_MAX || Math.round(v * 2) !== v * 2) {
    return fail(`Điểm Tổ Công tác sinh viên phải từ ${SCORE_MIN} đến ${SCORE_MAX}, bước 0.5.`);
  }

  ticket.committeeScore = v;
  ticket.status = STATUS.FINALIZED;
  addHistory(ticket, actor, "Xác nhận chốt", `Điểm Tổ CTSV: ${v}`);
  if (!write(all)) return fail(STORAGE_FAIL);
  return ok({ ticket: { ...ticket } });
}

// ============================================
// Chấm công: khoảng ngày của phiếu = kỳ ∩ thời gian thực tập của SVTT
function ticketSpan(state, ticket) {
  const period = state.periods[ticket.periodId];
  const intern = state.interns[ticket.internId];
  if (!period || !intern?.startDate || !intern?.endDate) return null;
  const { start, end } = monthBounds(period.month);
  const from = intern.startDate > start ? intern.startDate : start;
  const to = intern.endDate < end ? intern.endDate : end;
  return from <= to ? { start: from, end: to } : null;
}

function weekdayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Chủ nhật
}

// Danh sách ngày chấm công: o (đi làm), v (vắng), Off (nghỉ trong tuần) do người hướng dẫn chọn. Chưa ghi thì để trống.
// Chấm công gắn với SVTT theo từng ngày (intern.attendance). Không phụ thuộc phiếu hay kỳ đang mở.
function internSpanFor(intern, month) {
  if (!intern?.startDate || !intern?.endDate) return null;
  const { start, end } = monthBounds(month);
  const from = intern.startDate > start ? intern.startDate : start;
  const to = intern.endDate < end ? intern.endDate : end;
  return from <= to ? { start: from, end: to } : null;
}

function daysOfIntern(intern, month) {
  const span = internSpanFor(intern, month);
  if (!span) return [];
  const days = [];
  for (let d = span.start; d <= span.end; d = addDays(d, 1)) {
    const recorded = !!intern.attendance?.[d];
    days.push({ date: d, weekday: weekdayOf(d), code: recorded ? intern.attendance[d] : "", recorded });
  }
  return days;
}

// Chuyển chấm công cũ lưu trên phiếu sang SVTT (mỗi ngày chỉ thuộc một kỳ nên không trùng)
function migrateAttendance(state) {
  for (const t of Object.values(state.tickets)) {
    if (!t.attendance) continue;
    const intern = state.interns[t.internId];
    if (intern) {
      intern.attendance = { ...(intern.attendance || {}), ...t.attendance };
    }
    delete t.attendance;
  }
  for (const intern of Object.values(state.interns)) {
    if (!intern.attendance) continue;
    for (const d of Object.keys(intern.attendance)) {
      if (LEGACY_ATTENDANCE[intern.attendance[d]]) intern.attendance[d] = LEGACY_ATTENDANCE[intern.attendance[d]];
    }
  }
}

// Tương thích: lấy ngày chấm công của một phiếu (qua SVTT và kỳ của phiếu)
export function attendanceDays(ticketId) {
  const state = read();
  const ticket = state.tickets[ticketId];
  const period = ticket && state.periods[ticket.periodId];
  const intern = ticket && state.interns[ticket.internId];
  if (!period || !intern) return [];
  return daysOfIntern(intern, period.month);
}

// Đã chấm công xong: mọi ngày trong khoảng thực tập của kỳ đều đã có ký hiệu (khớp với "Đã ghi X/N")
export function attendanceComplete(ticketId) {
  const state = read();
  const ticket = state.tickets[ticketId];
  const period = ticket && state.periods[ticket.periodId];
  const intern = ticket && state.interns[ticket.internId];
  if (!period || !intern) return false;
  const days = daysOfIntern(intern, period.month);
  return days.length > 0 && days.every(d => d.recorded);
}

// Chấm công theo SVTT trong một kỳ (month = "YYYY-MM" của kỳ)
export function internAttendanceDays(internId, month) {
  const intern = read().interns[internId];
  return intern ? daysOfIntern(intern, month) : [];
}

// SVTT chưa có người hướng dẫn: người đánh giá là chính Trưởng bộ phận
function isSelfIntern(intern) {
  return !!intern?.evaluatorAssigned && !intern.evaluatorUid;
}

// Quyền chấm công: HR mọi SVTT; Trưởng bộ phận chỉ SVTT tự đánh giá; người hướng dẫn chỉ SVTT được giao cho mình
export function internAttendanceAllowed(internId, actor) {
  const intern = read().interns[internId];
  if (!intern || !actor) return false;
  if (actor.role === "hr") return true;
  if (actor.department !== intern.department) return false;
  // Trưởng bộ phận chỉ chấm công SVTT do chính mình tự đánh giá (không áp dụng cho bộ phận PNS)
  if (actor.role === "supervisor") return isSelfIntern(intern) && intern.department !== HR_DEPARTMENT;
  if (actor.role === "mentor") return !!intern.evaluatorUid && intern.evaluatorUid === actor.uid;
  return false;
}

// Danh sách chấm công của một kỳ: mọi SVTT thuộc phạm vi xem và có ngày trong kỳ, kể cả chưa có phiếu
export function timesheetInterns(actor, month) {
  const state = read();
  return Object.values(state.interns)
    .filter(i => actor?.role === "hr"
      || (actor?.role === "supervisor" && i.department === actor.department && i.department !== HR_DEPARTMENT && isSelfIntern(i))
      || (actor?.role === "mentor" && !!i.evaluatorUid && i.evaluatorUid === actor.uid))
    .filter(i => internSpanFor(i, month))
    .sort((a, b) => a.internId.localeCompare(b.internId))
    .map(intern => {
      const ticket = state.tickets[`EV-${month}-${intern.internId}`] || null;
      return {
        intern: { ...intern },
        ticket: ticket ? { ...ticket } : null,
        days: daysOfIntern(intern, month),
        canEdit: internAttendanceAllowed(intern.internId, actor) && attendanceWindowOpen(month, actor)
      };
    });
}

// Ký hiệu chấm công: X = đi làm (1 công), X/2 = nửa buổi (0,5 công), O = ngày off, V = vắng
export const ATTENDANCE_CODES = ["X", "X/2", "O", "V"];
const LEGACY_ATTENDANCE = { o: "X", v: "V", Off: "O" };

export function workDaysOf(code) {
  if (code === "X") return 1;
  if (code === "X/2") return 0.5;
  return 0;
}

// Thời hạn chỉnh sửa chấm công: đến hết 5 ngày sau ngày kết thúc kỳ; sau đó chỉ xem. HR không bị giới hạn.
export const ATTENDANCE_GRACE_DAYS = 5;
export function attendanceWindowOpen(month, actor, today = todayIso()) {
  if (actor?.role === "hr") return true;
  if (!/^\d{4}-\d{2}$/.test(month || "")) return false;
  return today <= addDays(monthBounds(month).end, ATTENDANCE_GRACE_DAYS);
}

export function setInternAttendance(internId, actor, date, code) {
  const state = read();
  const intern = state.interns[internId];
  if (!intern) return fail("SVTT không tồn tại.");
  if (!internAttendanceAllowed(internId, actor)) return fail("Bạn không có quyền chấm công SVTT này.");
  if (code && !ATTENDANCE_CODES.includes(code)) return fail("Ký hiệu chấm công: X (đi làm), X/2 (nửa buổi), O (off), V (vắng).");
  const span = internSpanFor(intern, periodMonthOf(date));
  if (!span || date < span.start || date > span.end) return fail("Ngày không thuộc thời gian thực tập của SVTT.");
  if (!attendanceWindowOpen(periodMonthOf(date), actor)) return fail("Đã quá thời hạn chỉnh sửa chấm công (5 ngày sau ngày kết thúc kỳ). Chỉ còn xem.");

  intern.attendance = { ...(intern.attendance || {}) };
  if (code) intern.attendance[date] = code;
  else delete intern.attendance[date];
  write(state);
  return ok({ intern: { ...intern } });
}

// ============================================
// Phân công theo SVTT và mở kỳ đánh giá
// ============================================
// Kỳ tháng M: từ ngày 26 tháng M-1 đến ngày 25 tháng M. Kỳ tự động mở vào ngày 11 của tháng M.
export const PERIOD_OPEN_DAY = 11;

function shiftMonth(month, n) {
  const [y, m] = month.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Kỳ chứa một ngày: từ ngày 26 trở đi thuộc kỳ của tháng sau
export function periodMonthOf(iso) {
  const day = Number(iso.slice(8));
  return day >= 26 ? shiftMonth(iso.slice(0, 7), 1) : iso.slice(0, 7);
}

export function periodOpenDate(month) {
  return `${month}-${String(PERIOD_OPEN_DAY).padStart(2, "0")}`;
}

// Kỳ đã mở cho tất cả SVTT: mở thủ công, kỳ cũ (chưa có openMode) hoặc đã đến ngày 11.
// Kỳ tự tạo sớm chỉ cho SVTT sắp về thì chưa mở cho cả kỳ.
function isFullyOpen(period, today = todayIso()) {
  return period.openMode !== "tu_dong" || periodOpenDate(period.month) <= today;
}

// Kỳ đang mở đầy đủ cho mọi SVTT (không tính kỳ chỉ mở sớm)
export function fullyOpenPeriod(today = todayIso()) {
  const p = activePeriod();
  return p && isFullyOpen(p, today) ? p : null;
}

function hasSupervisorOf(state, department) {
  return Object.values(state.members).some(m => m.role === "supervisor" && m.department === department);
}

function setInternEvaluator(state, internId, { uid = null, name = "", assigned = true, by = "" }) {
  const intern = state.interns[internId];
  if (!intern) return;
  intern.evaluatorUid = uid;
  intern.evaluatorName = name;
  intern.evaluatorAssigned = assigned;
  intern.evaluatorBy = by;
  intern.evaluatorAt = now();
}

// Dữ liệu cũ chưa có phân công theo SVTT: lấy từ phiếu gần nhất đã được phân công
function migrateInternEvaluators(state) {
  const missing = Object.values(state.interns).filter(i => typeof i.evaluatorAssigned !== "boolean");
  if (!missing.length) return;
  const latest = new Map();
  for (const t of Object.values(state.tickets)) {
    if (!t.evaluatorAssigned) continue;
    const prev = latest.get(t.internId);
    if (!prev || (t.updatedAt || "") > (prev.updatedAt || "")) latest.set(t.internId, t);
  }
  for (const intern of missing) {
    const t = latest.get(intern.internId);
    intern.evaluatorUid = t ? t.evaluatorUid : null;
    intern.evaluatorName = t ? t.evaluatorName : "";
    intern.evaluatorAssigned = !!t;
  }
}

// SVTT chưa có người đánh giá (trong bộ phận nếu có)
export function unassignedInterns(department = "") {
  return listInterns().filter(i => !i.evaluatorAssigned && (!department || i.department === department));
}

// Giao người đánh giá cho nhiều SVTT. Ghi vào SVTT và vào phiếu của mọi kỳ chưa chốt.
// Phiếu đã bắt đầu chấm: chỉ Phòng Nhân sự đổi được, và phải có lý do.
export function assignInternEvaluators(internIds, actor, mentorUid, reason = "") {
  const state = read();
  const ids = [...new Set(internIds || [])];
  if (!ids.length) return fail("Chưa chọn SVTT nào.");
  if (!mentorUid) return fail("Hãy chọn người đánh giá hoặc \"Trưởng bộ phận tự đánh giá\" trước khi gán.");
  const isSelf = mentorUid === SELF_EVALUATOR;
  let mentor = null;
  if (!isSelf) {
    mentor = state.members[mentorUid];
    if (!mentor || mentor.role !== "mentor") return fail("Người hướng dẫn không hợp lệ.");
  }

  const allowed = intern => {
    if (actor.role === "hr") return isSelf ? intern.department === HR_DEPARTMENT : mentor.department === intern.department;
    if (actor.role !== "supervisor" || actor.department !== intern.department) return false;
    return isSelf ? true : mentor.department === intern.department;
  };
  const targets = ids.map(id => state.interns[id]).filter(Boolean).filter(allowed);
  if (!targets.length) return fail("Không gán được SVTT nào: ngoài quyền của bạn hoặc người hướng dẫn khác bộ phận.");

  const started = targets.filter(i => Object.values(state.tickets).some(t =>
    t.internId === i.internId && t.status !== STATUS.NOT_STARTED && t.status !== STATUS.FINALIZED));
  if (started.length && actor.role === "hr" && !String(reason).trim()) {
    return fail(`${started.length} SVTT đã có phiếu đang chấm hoặc đã gửi: nhập lý do đổi phân công.`);
  }

  let tickets = 0;
  let locked = 0;
  for (const intern of targets) {
    const value = isSelf
      ? { uid: null, name: actor.name || defaultEvaluatorName(intern.department) }
      : { uid: mentorUid, name: mentor.fullName };
    for (const t of Object.values(state.tickets)) {
      if (t.internId !== intern.internId || t.status === STATUS.FINALIZED) continue;
      if (t.status !== STATUS.NOT_STARTED && actor.role !== "hr") { locked += 1; continue; }
      t.evaluatorUid = value.uid;
      t.evaluatorName = value.name;
      t.evaluatorAssigned = true;
      addHistory(t, actor, "Phân công", `${isSelf ? "Trưởng bộ phận tự đánh giá" : `Giao cho ${value.name}`}${t.status !== STATUS.NOT_STARTED ? ` — lý do: ${String(reason).trim()}` : ""}`);
      tickets += 1;
    }
    setInternEvaluator(state, intern.internId, { uid: value.uid, name: value.name, by: actor.name });
  }
  write(state);
  return ok({ updated: targets.length, tickets, locked, skipped: ids.length - targets.length });
}

// Tạo phiếu sớm cho một SVTT sắp về (ghi kỳ nếu chưa có, không mở cả kỳ)
function openEarlyFor(state, intern, mode, actorName) {
  const month = periodMonthOf(intern.endDate);
  const period = ensurePeriodRecord(state, month, mode);
  const id = `${period.id}-${intern.internId}`;
  if (state.tickets[id]) return false;
  if (!internshipInPeriod(intern, month)) return false;
  const ticket = makeTicket(state, period.id, intern, { openedEarly: true, openMode: mode });
  ticket.history.push({ at: now(), by: actorName, action: "Mở đánh giá sớm", note: mode === "thu_cong" ? "Phòng Nhân sự mở thủ công" : "Tự động trước ngày về 14 ngày" });
  state.tickets[id] = ticket;
  return true;
}

function ensurePeriodRecord(state, month, mode) {
  const id = `EV-${month}`;
  if (!state.periods[id]) {
    state.periods[id] = { id, month, name: periodLabel(month), status: "dang_mo", openMode: mode, openedAt: now(), createdAt: now() };
  }
  return state.periods[id];
}

// Mở sớm thủ công cho một SVTT sắp về. Chỉ Phòng Nhân sự.
export function openInternEarly(internId, actor) {
  if (actor?.role !== "hr") return fail("Chỉ Phòng Nhân sự được mở đánh giá thủ công.");
  const state = read();
  const intern = state.interns[internId];
  if (!intern) return fail("SVTT không tồn tại.");
  if (!intern.endDate) return fail("SVTT chưa có ngày kết thúc thực tập.");
  const created = openEarlyFor(state, intern, "thu_cong", actor.name);
  if (!created) return fail("SVTT này đã có phiếu trong kỳ, hoặc không thuộc kỳ của ngày về.");
  write(state);
  return ok();
}

// Chạy khi HR mở app: mở kỳ đến ngày 11 và mở phiếu cho SVTT sắp về (trước 14 ngày). Chạy lặp lại không tạo trùng.
export function runAutoOpen(today = todayIso()) {
  const state = read();
  const opened = [];
  const current = today.slice(0, 7);
  for (const month of [shiftMonth(current, -1), current]) {
    if (periodOpenDate(month) <= today && !state.periods[`EV-${month}`]) {
      ensurePeriodRecord(state, month, "tu_dong");
      opened.push(month);
    }
  }
  let early = 0;
  for (const intern of Object.values(state.interns)) {
    if (!intern.endDate) continue;
    if (intern.endDate < today) continue;
    if (addDays(intern.endDate, -FOLLOW_UP_DAYS) > today) continue;
    if (openEarlyFor(state, intern, "tu_dong", "Hệ thống")) early += 1;
  }
  write(state);
  for (const period of listPeriods()) {
    if (period.status === "dang_mo" && isFullyOpen(period, today)) syncPeriodTickets(period.id);
  }
  return ok({ opened, early });
}

// Dữ liệu mẫu (chỉ khi Admin chủ động nạp)
// ============================================
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadSampleData() {
  const rnd = mulberry32(20261027);
  const pick = list => list[Math.floor(rnd() * list.length)];
  const departments = DEFAULT_DEPARTMENTS;
  const surnames = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ"];
  const middle = ["Văn", "Thị", "Minh", "Thu", "Hoàng", "Quốc", "Ngọc", "Anh"];
  const given = ["An", "Bình", "Châu", "Dũng", "Hà", "Khang", "Linh", "Nam", "Phương", "Quân", "Trang", "Uyên", "Việt"];
  const schools = ["Trường ĐH Demo A", "Trường ĐH Demo B", "Trường CĐ Demo C", "Trường ĐH Demo D"];

  const state = emptyState();
  for (const d of departments) state.departments[d.code] = d;

  const period = { id: "EV-2026-10", month: "2026-10", name: "Kỳ 10/2026 (dữ liệu mẫu)", status: "dang_mo", createdAt: now() };
  state.periods[period.id] = period;

  for (let i = 1; i <= 520; i++) {
    const internId = `SV${String(i).padStart(4, "0")}`;
    const dept = pick(departments).code;
    state.interns[internId] = {
      internId,
      fullName: `${pick(surnames)} ${pick(middle)} ${pick(given)}`,
      school: pick(schools),
      department: dept,
      startDate: "2026-10-01",
      endDate: "2026-12-31",
      importedAt: now(),
      updatedAt: now()
    };

    const r = rnd();
    const status =
      r < 0.3 ? STATUS.NOT_STARTED :
      r < 0.5 ? STATUS.IN_PROGRESS :
      r < 0.75 ? STATUS.COMMITTEE :
      r < 0.85 ? STATUS.RETURNED : STATUS.FINALIZED;

    const scores = Array(ITEMS.length).fill(null);
    const filled =
      status === STATUS.NOT_STARTED ? 0 :
      status === STATUS.IN_PROGRESS ? Math.floor(rnd() * ITEMS.length) : ITEMS.length;
    for (let k = 0; k < filled; k++) scores[k] = Math.round((rnd() * 9 + 1) * 2) / 2;
    const committeeParts = status === STATUS.FINALIZED ? [Math.round(rnd() * 14) / 2, Math.round(rnd() * 6) / 2] : null;
    const committeeScore = committeeParts ? committeeParts[0] + committeeParts[1] : null;

    const stamp = new Date(Date.UTC(2026, 9, 1, 8, 0, 0) + i * 600000).toISOString();
    const id = `${period.id}-${internId}`;
    const sent = [STATUS.COMMITTEE, STATUS.FINALIZED, STATUS.RETURNED].includes(status);
    state.tickets[id] = {
      id,
      periodId: period.id,
      internId,
      internName: state.interns[internId].fullName,
      school: state.interns[internId].school,
      department: dept,
      evaluatorUid: null,
      evaluatorName: "",
      evaluatorAssigned: false,
      status,
      scores,
      committeeUid: null,
      committeeName: "",
      committeeScore,
      committeeParts,
      strengths: status === STATUS.NOT_STARTED ? "" : "Nhận xét mẫu về ưu điểm (dữ liệu giả lập).",
      improvements: status === STATUS.NOT_STARTED ? "" : "Nhận xét mẫu về điểm cần cải thiện (dữ liệu giả lập).",
      sendCount: sent ? 1 : 0,
      returnReason: status === STATUS.RETURNED ? "Bổ sung nhận xét chi tiết (dữ liệu giả lập)." : "",
      history: [],
      createdAt: stamp,
      updatedAt: stamp
    };
  }

  write(state);
  return ok({ interns: 520, tickets: 520 });
}

export function resetDemo() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch (error) {
    // bỏ qua
  }
}

// ============================================
// Thống kê và định dạng
// ============================================
// Theo README mục 7.2: chỉ "đã chốt" mới tính là hoàn tất
export function stats(list) {
  const finalized = list.filter(t => t.status === STATUS.FINALIZED).length;
  return {
    total: list.length,
    finalized,
    pending: list.length - finalized,
    waiting: list.filter(t => t.status === STATUS.COMMITTEE).length,
    returned: list.filter(t => t.status === STATUS.RETURNED).length
  };
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

export const DemoStore = {
  applyRemoteInterns,
  listDepartments,
  approveTicket,
  supervisorReturn,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  departmentName,
  departmentKnown,
  listPeriods,
  createPeriod,
  generateTickets,
  syncPeriodTickets,
  syncOpenPeriods,
  classifyInterns,
  evaluationReason,
  followUp,
  followUpFor,
  todayIso,
  FOLLOW_UP_DAYS,
  internshipInPeriod,
  listInterns,
  createIntern,
  updateIntern,
  deleteIntern,
  parseCsv,
  importInterns,
  syncMembers,
  listMembers,
  getMember,
  mentorsOf,
  updateMember,
  removeMember,
  effectiveProfile,
  loadSampleData,
  resetDemo,
  listTickets,
  listAllTickets,
  listDeptStats,
  listDeptEvaluators,
  listCommitteeStats,
  getTicket,
  activePeriod,
  todoFor,
  mentorProgress,
  canView,
  permissionsFor,
  assignEvaluator,
  assignEvaluatorBulk,
  assignCommitteeToSchool,
  assignCommitteeToSchools,
  rosterFor,
  listCommitteeSchools,
  assignInternEvaluators,
  unassignedInterns,
  openInternEarly,
  runAutoOpen,
  periodMonthOf,
  periodOpenDate,
  PERIOD_OPEN_DAY,
  saveDraft,
  submit,
  finalize,
  reopen,
  stats,
  scoreSummary,
  listDeptTickets,
  attendanceWindowOpen,
  MIN_COMMITTEE_REASON,
  attendanceDays,
  internAttendanceDays,
  internAttendanceAllowed,
  setInternAttendance,
  timesheetInterns,
  fullyOpenPeriod,
  ATTENDANCE_CODES,
  workDaysOf,
  COMMITTEE_PARTS,
  committeeTotal,
  ratingOf,
  monthlyAverage,
  standardWorkDays,
  standardWorkDaysOf,
  monthlyRating,
  attendanceComplete,
  submitBlockers,
  MIN_NOTE,
  formatDateTime
};
