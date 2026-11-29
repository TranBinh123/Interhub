import { initializeApp, getApp, getApps } from
  "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

import {
  firebaseConfig,
  COLLECTIONS,
  USER_STATUS,
  ROLES
} from "./firebase-config.js";

const ADMIN_EMAIL = "dptbinh193@gmail.com";

// TẮT (false) khi triển khai thật: người dùng phải xác minh email trước khi vào ứng dụng.
// Chỉ bật true khi cần thử nghiệm nội bộ không gửi email.
const SKIP_EMAIL_VERIFICATION = false; // Tạm tắt cho pilot. Bật lại khi đưa vào các đơn vị (xem rules: signedIn)

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let currentUser = null;
let authInitialized = false;
let authReadyPromise;

const authReady = new Promise(resolve => {
  authReadyPromise = resolve;
});

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isAdminEmail(user) {
  return normalizeEmail(user?.email) === ADMIN_EMAIL;
}

// Quyền quản trị đầy đủ: Admin kỹ thuật (theo email) hoặc tài khoản được cờ adminGranted
// (cấp khi Admin duyệt lần đầu với vai trò Phòng Nhân sự).
let grantedAdmin = false;
// Phòng Nhân sự đã duyệt: được duyệt/từ chối tài khoản chờ (không cần cờ adminGranted)
let grantedHR = false;

export function hasAdminAccess() {
  return isAdminEmail(currentUser) || grantedAdmin;
}

// Duyệt/từ chối tài khoản: Admin, hoặc Phòng Nhân sự đã duyệt
export function canApproveAccounts() {
  return hasAdminAccess() || grantedHR;
}

// Chỉ trang đăng nhập (index.html hoặc thư mục gốc) mới được tự chuyển hướng
// theo trạng thái tài khoản. Các trang khác (app.html, admin.html, ...) chỉ
// dùng user hiện tại; nếu chuyển hướng ở đó sẽ tạo vòng lặp reload.
function isLoginPage() {
  return /(\/|\/index\.html)$/.test(window.location.pathname);
}

function showMessage(elementId, message, type = "error") {
  const el = document.getElementById(elementId);
  if (!el) {
    console.info(message);
    return;
  }

  el.textContent = message;
  // index.html ẩn thông báo bằng class "hidden", nên phải gỡ class này để hiện
  el.classList.remove("hidden", "show");
  el.classList.add("show");
  el.dataset.type = type;
}

function clearMessage(elementId) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = "";
    el.classList.remove("show");
    el.classList.add("hidden");
  }
}

function showSignupForm(user) {
  const loginStep = document.getElementById("userLoginStep");
  const signupForm = document.getElementById("userSignupForm");
  const emailInput = document.getElementById("userEmail");

  showMessage("userSuccess", "Đăng nhập thành công. Hãy điền thông tin để Admin phê duyệt.", "success");

  if (loginStep) loginStep.style.display = "none";
  if (signupForm) signupForm.style.display = "block";
  if (emailInput) emailInput.value = user.email || "";

  clearMessage("userError");
}

function showGoogleLogin() {
  const loginStep = document.getElementById("userLoginStep");
  const signupForm = document.getElementById("userSignupForm");

  if (loginStep) loginStep.style.display = "block";
  if (signupForm) signupForm.style.display = "none";
}

// ✅ FIX 1: Update redirectToApp() để redirect HR/Supervisor sang app.html
function redirectToApp(role) {
  showMessage("userSuccess", "Đăng nhập thành công. Đang chuyển đến trang làm việc…", "success");

  if (role === ROLES.ADMIN) {
    setTimeout(() => {
  window.location.href = "./admin.html";
}, 100);
    return;
  }

  // HR, Trưởng bộ phận, Người hướng dẫn và Tổ Công tác sinh viên chuyển sang app.html
  if (role === ROLES.HR || role === ROLES.SUPERVISOR || role === ROLES.MENTOR || role === ROLES.COMMITTEE) {
    setTimeout(() => {
  window.location.href = "./app.html";
}, 100);
    return;
  }

  console.info("Tài khoản đã được duyệt với vai trò:", role);
}

async function getUserProfile(uid) {
  const userRef = doc(db, COLLECTIONS.USERS, uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) return null;

  const data = snapshot.data();
  if (currentUser && uid === currentUser.uid) {
    grantedAdmin = data.adminGranted === true && data.status === "approved" && data.isActive === true;
    grantedHR = data.role === "hr" && data.status === "approved" && data.isActive === true;
  }

  return {
    id: snapshot.id,
    ...data
  };
}

async function processSignedInUser(user) {
  if (!user) return;

  // Tài khoản email/mật khẩu phải xác minh email trước khi đi tiếp
  if (!isAdminEmail(user) && !user.emailVerified && !SKIP_EMAIL_VERIFICATION) return;

  if (isAdminEmail(user)) {
    const adminTab = document.getElementById("admin");
    if (adminTab) {
      setTimeout(() => {
  window.location.href = "./admin.html";
}, 100);
    }
    return;
  }

  try {
    const profile = await getUserProfile(user.uid);

    if (!profile) {
      showSignupForm(user);
      return;
    }

    if (profile.status === USER_STATUS.APPROVED && profile.isActive === true) {
      redirectToApp(profile.role);
    } else if (profile.status === USER_STATUS.PENDING) {
      showMessage(
        "userSuccess",
        "Thông tin của bạn đang chờ Admin phê duyệt.",
        "success"
      );
      showGoogleLogin();
    } else if (profile.status === USER_STATUS.REJECTED) {
      showMessage(
        "userError",
        "Tài khoản đã bị từ chối. Vui lòng liên hệ quản trị viên."
      );
      showGoogleLogin();
    } else {
      showSignupForm(user);
    }
  } catch (error) {
    console.error("Không thể kiểm tra hồ sơ:", error);
    showMessage(
      "userError",
      "Không thể kiểm tra tài khoản. Vui lòng kiểm tra Firestore Rules rồi thử lại."
    );
  }
}

export function initializeAuth() {
  if (authInitialized) return;
  authInitialized = true;

  onAuthStateChanged(auth, async user => {
    currentUser = user;

    if (!authReadySettled) {
      authReadySettled = true;
      authReadyResolve(user);
    }

    if (user && isLoginPage()) {
      await processSignedInUser(user);
    }
  });
}

let authReadySettled = false;
let authReadyResolve;

const readyPromise = new Promise(resolve => {
  authReadyResolve = resolve;
});

export async function waitForUser() {
  initializeAuth();

  if (auth.currentUser) {
    currentUser = auth.currentUser;
    return currentUser;
  }

  return await readyPromise;
}

export async function handleGoogleSignIn() {
  clearMessage("userError");
  clearMessage("userSuccess");

  try {
    const result = await signInWithPopup(auth, googleProvider);
    currentUser = result.user;

    if (isAdminEmail(currentUser)) {
      setTimeout(() => {
  window.location.href = "./admin.html";
}, 100);
      return currentUser;
    }

    await processSignedInUser(currentUser);
    return currentUser;
  } catch (error) {
    console.error("Google Sign-in error:", error);

    showMessage(
      "userError",
      error.code === "auth/popup-closed-by-user"
        ? "Bạn đã đóng cửa sổ đăng nhập Google."
        : "Đăng nhập Google thất bại. Vui lòng thử lại."
    );

    throw error;
  }
}

// ✅ FIX 2: Thêm auto-check status sau submit
export async function handleUserSubmit(formData) {
  if (!currentUser) {
    showMessage("userError", "Vui lòng đăng nhập bằng Google trước.");
    return false;
  }

  if (isAdminEmail(currentUser)) {
    setTimeout(() => {
  window.location.href = "./admin.html";
}, 100);
    return false;
  }

  const fullName = String(formData.fullName || "").trim();
  const department = String(formData.department || "").trim();

  if (!fullName || !department) {
    showMessage("userError", "Vui lòng nhập họ tên và chọn bộ phận.");
    return false;
  }

  try {
    const userRef = doc(db, COLLECTIONS.USERS, currentUser.uid);
    const existing = await getDoc(userRef);

    if (existing.exists()) {
      showMessage(
        "userError",
        "Tài khoản đã được đăng ký. Nếu đang chờ duyệt, vui lòng liên hệ Admin."
      );
      return false;
    }

    await setDoc(userRef, {
      uid: currentUser.uid,
      email: normalizeEmail(currentUser.email),
      fullName,
      department,
      role: null,
      status: USER_STATUS.PENDING,
      isActive: false,
      createdAt: serverTimestamp(),
      approvedAt: null,
      approvedBy: null,
      lastLogin: serverTimestamp()
    });

    showMessage(
      "userSuccess",
      "✓ Đã gửi thông tin đăng ký. Vui lòng chờ Admin kiểm tra và phê duyệt.",
      "success"
    );

    const form = document.getElementById("userSignupForm");
    if (form) {
      for (const element of form.elements) {
        if (element.id !== "userEmail") element.disabled = true;
      }
    }

    // Auto-check status after 2 seconds (in case admin approved immediately)
    setTimeout(async () => {
      try {
        const profile = await getUserProfile(currentUser.uid);
        if (profile && profile.status === USER_STATUS.APPROVED && profile.isActive) {
          redirectToApp(profile.role);
        }
      } catch (error) {
        console.log("Auto-check status done");
      }
    }, 2000);

    return true;
  } catch (error) {
    console.error("User registration error:", error);

    showMessage(
      "userError",
      "Không thể gửi đăng ký. Vui lòng kiểm tra Firestore Rules rồi thử lại."
    );
    return false;
  }
}

function authErrorText(error) {
  const code = error?.code || "";
  if (code === "auth/email-already-in-use") return "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng quên mật khẩu.";
  if (code === "auth/invalid-email") return "Email không hợp lệ.";
  if (code === "auth/weak-password") return "Mật khẩu tối thiểu 8 ký tự.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found")
    return "Email hoặc mật khẩu không đúng.";
  if (code === "auth/too-many-requests") return "Thử quá nhiều lần. Vui lòng đợi một lát rồi thử lại.";
  return "Thao tác thất bại. Vui lòng thử lại.";
}

// Đăng ký bằng email + mật khẩu tự nhập; gửi email xác minh rồi yêu cầu đăng nhập lại
export async function handleEmailRegister(email, password) {
  clearMessage("userError");
  clearMessage("userSuccess");

  const address = normalizeEmail(email);
  if (String(password || "").length < 8) {
    showMessage("userError", "Mật khẩu tối thiểu 8 ký tự.");
    return false;
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, address, password);
    if (SKIP_EMAIL_VERIFICATION) {
      // Demo: vào thẳng bước điền thông tin (onAuthStateChanged xử lý)
      showMessage("userSuccess", "Tạo tài khoản thành công. Hãy điền thông tin để Admin phê duyệt.", "success");
      return true;
    }
    await sendEmailVerification(credential.user);
    await signOut(auth);
    currentUser = null;
    showMessage(
      "userSuccess",
      `Đã gửi email xác minh tới ${address}. Hãy bấm link trong email (kiểm tra cả thư rác), rồi đăng nhập lại.`,
      "success"
    );
    return true;
  } catch (error) {
    console.error("Email register error:", error);
    showMessage("userError", authErrorText(error));
    return false;
  }
}

// Đăng nhập email + mật khẩu. Email chưa xác minh: gửi lại email xác minh và không cho vào.
export async function handleEmailLogin(email, password) {
  clearMessage("userError");
  clearMessage("userSuccess");

  try {
    const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
    currentUser = credential.user;

    if (!credential.user.emailVerified && !SKIP_EMAIL_VERIFICATION) {
      await sendEmailVerification(credential.user);
      await signOut(auth);
      currentUser = null;
      showMessage(
        "userError",
        "Email chưa được xác minh. Chúng tôi vừa gửi lại email xác minh, hãy bấm link trong email rồi đăng nhập lại."
      );
      return false;
    }
    // Phần còn lại (chuyển trang hoặc form đăng ký thông tin) do onAuthStateChanged xử lý
    return true;
  } catch (error) {
    console.error("Email login error:", error);
    showMessage("userError", authErrorText(error));
    return false;
  }
}

export async function handlePasswordReset(email) {
  clearMessage("userError");
  clearMessage("userSuccess");

  const address = normalizeEmail(email);
  if (!address) {
    showMessage("userError", "Nhập email để nhận link đặt lại mật khẩu.");
    return false;
  }
  try {
    await sendPasswordResetEmail(auth, address);
  } catch (error) {
    console.error("Password reset error:", error);
  }
  // Thông báo chung để không tiết lộ email nào đã đăng ký
  showMessage("userSuccess", "Nếu email đã đăng ký, bạn sẽ nhận được link đặt lại mật khẩu.", "success");
  return true;
}

export async function handleAdminLogin() {
  clearMessage("adminError");

  try {
    const result = await signInWithPopup(auth, googleProvider);
    currentUser = result.user;
    await getUserProfile(currentUser.uid).catch(() => null);

    if (!hasAdminAccess()) {
      await signOut(auth);
      currentUser = null;
      grantedAdmin = false;
      grantedHR = false;

      showMessage(
        "adminError",
        "Không có quyền Admin. Hãy đăng nhập bằng email được cấp quyền."
      );
      return false;
    }

    setTimeout(() => {
  window.location.href = "./admin.html";
}, 100);
    return true;
  } catch (error) {
    console.error("Admin sign-in error:", error);

    showMessage(
      "adminError",
      "Không thể đăng nhập Admin bằng Google. Vui lòng thử lại."
    );
    return false;
  }
}

export async function approveUser(userId, role, department = "") {
  if (!canApproveAccounts()) {
    showMessage("adminError", "Bạn không có quyền duyệt tài khoản.");
    return false;
  }

  // Vai trò Phòng Nhân sự chỉ do Admin kỹ thuật duyệt (vì kèm quyền quản trị)
  if (role === ROLES.HR && !isAdminEmail(currentUser)) {
    showMessage("adminError", "Chỉ Admin kỹ thuật duyệt vai trò Phòng Nhân sự.");
    return false;
  }

  if (![ROLES.HR, ROLES.SUPERVISOR, ROLES.MENTOR, ROLES.COMMITTEE].includes(role)) {
    showMessage("adminError", "Vai trò được chọn không hợp lệ.");
    return false;
  }

  try {
    const ref = doc(db, COLLECTIONS.USERS, userId);
    const current = await getDoc(ref);
    const data = {
      role,
      department: department || "",
      status: USER_STATUS.APPROVED,
      isActive: true,
      approvedAt: serverTimestamp(),
      approvedBy: currentUser.uid
    };
    // Lần đầu duyệt với vai trò Phòng Nhân sự: cấp quyền quản trị đầy đủ (giữ nguyên về sau)
    if (role === ROLES.HR && current.exists() && current.data().adminGranted !== true) {
      data.adminGranted = true;
      data.adminGrantedAt = serverTimestamp();
    }
    await updateDoc(ref, data);

    return true;
  } catch (error) {
    console.error("Approve user error:", error);
    return false;
  }
}

export async function rejectUser(userId, reason) {
  if (!canApproveAccounts()) {
    showMessage("adminError", "Bạn không có quyền từ chối tài khoản.");
    return false;
  }

  try {
    await updateDoc(doc(db, COLLECTIONS.USERS, userId), {
      status: USER_STATUS.REJECTED,
      isActive: false,
      approvedAt: serverTimestamp(),
      approvedBy: currentUser.uid,
      rejectionReason: String(reason || "Không nêu lý do").trim()
    });

    return true;
  } catch (error) {
    console.error("Reject user error:", error);
    return false;
  }
}

// Xóa hồ sơ người dùng trên Firestore (Firebase Auth account vẫn còn; cần Firebase Console để vô hiệu hóa hẳn)
export async function deleteUserProfile(userId) {
  if (!hasAdminAccess()) {
    showMessage("adminError", "Bạn không có quyền xóa tài khoản.");
    return false;
  }

  try {
    await deleteDoc(doc(db, COLLECTIONS.USERS, userId));
    return true;
  } catch (error) {
    console.error("Delete user error:", error);
    return false;
  }
}

export async function handleSignOut() {
  try {
    await signOut(auth);
    currentUser = null;
  } catch (error) {
    console.error("Sign out error:", error);
  }
}

export const Auth = {
  init: initializeAuth,
  waitForUser,
  getProfile: getUserProfile,
  googleSignIn: handleGoogleSignIn,
  emailRegister: handleEmailRegister,
  emailLogin: handleEmailLogin,
  resetPassword: handlePasswordReset,
  userSubmit: handleUserSubmit,
  adminLogin: handleAdminLogin,
  hasAdminAccess,
  approveUser,
  rejectUser,
  canApproveAccounts,
  deleteUserProfile,
  signOut: handleSignOut,
  getCurrentUser: () => currentUser,
  getCurrentEmail: () => currentUser?.email || null
};
