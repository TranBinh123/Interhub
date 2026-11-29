// ============================================
// components/messages.js
// Thông báo: toast ở app.html, thông báo/loading ở trang quản trị.
// ============================================

import { admin } from "../state.js";

export function showMessage(type, text, duration = 4000) {
  const el = document.getElementById(type + "Message");
  if (el) {
    el.textContent = text;
    el.classList.add("show");
    if (duration) {
      setTimeout(() => el.classList.remove("show"), duration);
    }
  }
}

export function announce(message, type = "success") {
  const target = admin.mountNode?.querySelector("[data-admin-notice]");

  if (!target) {
    console.info(`[InternHub Admin] ${message}`);
    return;
  }

  target.textContent = message;
  target.dataset.type = type;
  target.hidden = false;
}

export function showLoading(isLoading) {
  const node = admin.mountNode?.querySelector("[data-admin-loading]");
  if (node) node.hidden = !isLoading;
}
