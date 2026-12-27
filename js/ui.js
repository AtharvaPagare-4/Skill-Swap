/**
 * ui.js
 * -----
 * Shared UI helper functions for safe HTML escaping, avatars, custom modal
 * dialogs, confirmation prompts, toast messages, and formatting.
 */

/**
 * Escapes user-provided strings before injecting into HTML templates so
 * malicious text can never break markup or execute scripts.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Extracts 1-2 initials from a full name for monogram avatars.
 */
export function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renders either a real student portrait (with inline fallback) or a clean
 * tinted monogram circle when no photo is assigned.
 */
export function renderAvatar(student, size = "md") {
  const initials = escapeHtml(getInitials(student.name));
  const toneIndex = Number.isInteger(student.tone) ? student.tone % 6 : 0;

  if (student.avatar) {
    return `
      <span class="avatar avatar-${size} avatar-tone-${toneIndex}">
        <img
          src="${escapeHtml(student.avatar)}"
          alt="${escapeHtml(student.name)}"
          referrerpolicy="no-referrer"
          onerror="this.parentElement.textContent='${initials}'"
        />
      </span>
    `;
  }

  return `<span class="avatar avatar-${size} avatar-tone-${toneIndex}" aria-hidden="true">${initials}</span>`;
}

/**
 * Returns today's date in YYYY-MM-DD format for inputs and timestamps.
 */
export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD into a readable short label like "26 Dec 2026".
 */
export function formatShortDate(dateString) {
  if (!dateString) return "—";
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

/**
 * Formats 24-hour time (e.g. "18:00") into "6:00 PM".
 */
export function formatTime(timeStr) {
  if (!timeStr || !timeStr.includes(":")) return timeStr || "—";
  const [rawH, rawM] = timeStr.split(":");
  const h = Number(rawH);
  const suffix = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 || 12;
  return `${displayH}:${rawM} ${suffix}`;
}

/**
 * Returns a current readable timestamp for in-app notifications.
 */
export function getNotificationTimestamp() {
  const now = new Date();
  const date = getTodayISO();
  const hours = String(now.getHours()).padStart(2, "0");
  const mins = String(now.getMinutes()).padStart(2, "0");
  return `${date} ${hours}:${mins}`;
}

/**
 * Shows a subtle non-blocking toast notification at the bottom-right corner.
 */
export function showToast(message, variant = "default") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${variant === "success" ? "toast-success" : variant === "error" ? "toast-error" : variant === "warning" ? "toast-warning" : ""}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="toast-close" aria-label="Dismiss message">&times;</button>
  `;

  const removeToast = () => {
    if (toast.parentElement) toast.remove();
  };

  toast.querySelector(".toast-close").addEventListener("click", removeToast);
  container.appendChild(toast);

  window.setTimeout(removeToast, 3800);
}

/**
 * Opens the shared custom modal dialog with provided HTML content.
 */
export function openModal(title, bodyHtml) {
  const backdrop = document.getElementById("modal-root");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");

  if (!backdrop || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

/**
 * Closes the active modal dialog.
 */
export function closeModal() {
  const backdrop = document.getElementById("modal-root");
  if (!backdrop) return;
  backdrop.hidden = true;
  document.body.style.overflow = "";
}

/**
 * Opens a clean custom confirmation modal instead of window.confirm().
 */
export function openConfirmModal({ title, message, confirmLabel = "Confirm", isDanger = false, onConfirm }) {
  openModal(
    title,
    `
      <p style="font-size: 0.94rem; color: var(--color-text-secondary); line-height: 1.6;">
        ${escapeHtml(message)}
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="button" class="btn ${isDanger ? "btn-danger-solid" : "btn-primary"}" id="modal-confirm-btn">
          ${escapeHtml(confirmLabel)}
        </button>
      </div>
    `
  );

  const confirmBtn = document.getElementById("modal-confirm-btn");
  if (confirmBtn) {
    confirmBtn.addEventListener("click", () => {
      closeModal();
      if (typeof onConfirm === "function") onConfirm();
    });
  }
}

/**
 * Reusable empty state block so every list view handles zero results gracefully.
 */
export function createEmptyState(title, message, actionLabel = "", actionRoute = "") {
  const actionHtml =
    actionLabel && actionRoute
      ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top: 6px;" data-route="${escapeHtml(actionRoute)}">${escapeHtml(actionLabel)}</button>`
      : "";

  return `
    <div class="empty-state">
      <h3 class="empty-title">${escapeHtml(title)}</h3>
      <p class="empty-text">${escapeHtml(message)}</p>
      ${actionHtml}
    </div>
  `;
}

/**
 * Computes a student's profile completion percentage from real fields.
 */
export function calculateProfileCompletion(student) {
  let score = 0;
  if (student.name && student.name.trim().length >= 2) score += 15;
  if (student.course && student.course.trim().length >= 2) score += 10;
  if (student.bio && student.bio.trim().length >= 20) score += 20;
  if (student.skillsTeach && student.skillsTeach.length > 0) score += 20;
  if (student.skillsLearn && student.skillsLearn.length > 0) score += 20;
  if (student.availability && student.availability.length > 0) score += 15;
  return score;
}
