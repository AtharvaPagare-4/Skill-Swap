/**
 * sessions.js
 * -----------
 * Manages peer exchange sessions:
 *   - Scheduling accepted requests into dated sessions (with validation)
 *   - Viewing Upcoming & Completed sessions
 *   - Marking sessions as Completed (awards +10 teaching credits & updates badges)
 *   - Submitting peer reviews that update real average ratings
 */

import { LEARNING_MODES } from "./data.js";
import { CREDIT_RULES, recordCreditTransaction } from "./credits.js";
import { pushNotification } from "./requests.js";
import {
  closeModal,
  createEmptyState,
  escapeHtml,
  formatShortDate,
  formatTime,
  getTodayISO,
  openModal,
  renderAvatar,
  showToast
} from "./ui.js";

/**
 * Opens a modal to schedule an accepted exchange request into a real session.
 */
export function openScheduleSessionModal(state, currentUser, requestId, onSave) {
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return;

  const partnerId = req.senderId === currentUser.id ? req.receiverId : req.senderId;
  const partner = state.students.find((s) => s.id === partnerId);
  if (!partner) return;

  const today = getTodayISO();

  openModal(
    `Schedule Session with ${partner.name}`,
    `
      <p style="font-size: 0.9rem; color: var(--color-text-secondary); margin-bottom: 18px;">
        Exchange: <strong>${escapeHtml(req.offeredSkill)}</strong> ↔ <strong>${escapeHtml(req.requestedSkill)}</strong>
      </p>

      <form id="schedule-session-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="ses-date">Session date</label>
            <input type="date" id="ses-date" class="form-control" min="${today}" value="${today}" />
            <span class="form-error" id="ses-date-error" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="ses-time">Start time</label>
            <input type="time" id="ses-time" class="form-control" value="18:00" />
            <span class="form-error" id="ses-time-error" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="ses-mode">Session mode</label>
            <select id="ses-mode" class="form-control">
              ${LEARNING_MODES.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="ses-role">Your primary role in this session</label>
            <select id="ses-role" class="form-control">
              <option value="teacher">Teaching ${escapeHtml(req.senderId === currentUser.id ? req.offeredSkill : req.requestedSkill)} (+10 credits)</option>
              <option value="learner">Learning ${escapeHtml(req.senderId === currentUser.id ? req.requestedSkill : req.offeredSkill)}</option>
            </select>
          </div>

          <div class="form-group full-width">
            <label class="form-label" for="ses-notes">Agenda or location notes</label>
            <textarea id="ses-notes" class="form-control" placeholder="e.g. Library Studio Room B or video call agenda..."></textarea>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Confirm Session</button>
        </div>
      </form>
    `
  );

  const form = document.getElementById("schedule-session-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const date = document.getElementById("ses-date").value;
    const time = document.getElementById("ses-time").value;
    const mode = document.getElementById("ses-mode").value;
    const role = document.getElementById("ses-role").value;
    const notes = document.getElementById("ses-notes").value.trim();

    const dateErr = document.getElementById("ses-date-error");
    const timeErr = document.getElementById("ses-time-error");

    let valid = true;
    if (!date || date < today) {
      dateErr.textContent = "Please choose today or a future date.";
      dateErr.hidden = false;
      valid = false;
    } else {
      dateErr.hidden = true;
    }

    if (!time) {
      timeErr.textContent = "Please choose a start time.";
      timeErr.hidden = false;
      valid = false;
    } else {
      timeErr.hidden = true;
    }

    if (!valid) return;

    closeModal();
    onSave({
      requestId: req.id,
      partnerId: partner.id,
      teacherId: role === "teacher" ? currentUser.id : partner.id,
      learnerId: role === "teacher" ? partner.id : currentUser.id,
      skillTaught: role === "teacher" ? (req.senderId === currentUser.id ? req.offeredSkill : req.requestedSkill) : (req.senderId === currentUser.id ? req.requestedSkill : req.offeredSkill),
      skillLearned: role === "teacher" ? (req.senderId === currentUser.id ? req.requestedSkill : req.offeredSkill) : (req.senderId === currentUser.id ? req.offeredSkill : req.requestedSkill),
      date,
      time,
      mode,
      notes: notes || "Bring notes and practice exercises."
    });
  });
}

/**
 * Adds a scheduled session to state and sends a notification.
 */
export function createSession(state, currentUser, payload) {
  const partner = state.students.find((s) => s.id === payload.partnerId);
  state.sessions.unshift({
    id: `ses-${Date.now()}`,
    ...payload,
    status: "Upcoming",
    reviewed: false
  });

  pushNotification(
    state,
    `Session scheduled with ${partner ? partner.name : "peer"} on ${formatShortDate(payload.date)} at ${formatTime(payload.time)}.`,
    "sessions"
  );
  showToast("Session added to your calendar.", "success");
}

/**
 * Marks a session as completed, updates stats, marks the linked request
 * Completed, and awards +10 credits if the current user taught the session.
 */
export function completeSession(state, currentUser, sessionId) {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session || session.status === "Completed") return false;

  session.status = "Completed";

  const partner = state.students.find((s) => s.id === session.partnerId);
  const partnerName = partner ? partner.name : "student";

  // Mark linked request completed if it exists
  const req = state.requests.find((r) => r.id === session.requestId);
  if (req) req.status = "Completed";

  // Increment exchange counters
  currentUser.completedExchanges = (currentUser.completedExchanges || 0) + 1;
  if (partner) {
    partner.completedExchanges = (partner.completedExchanges || 0) + 1;
  }

  if (session.teacherId === currentUser.id) {
    currentUser.sessionsTaught = (currentUser.sessionsTaught || 0) + 1;
    if (partner) partner.sessionsLearned = (partner.sessionsLearned || 0) + 1;

    recordCreditTransaction(
      state,
      currentUser.id,
      CREDIT_RULES.TEACH_SESSION_REWARD,
      `Completed teaching session: ${session.skillTaught} with ${partnerName}`,
      "earned"
    );

    pushNotification(
      state,
      `Session completed! You earned +${CREDIT_RULES.TEACH_SESSION_REWARD} credits for teaching ${session.skillTaught}.`,
      "credits"
    );
    showToast(`Session completed! You earned +${CREDIT_RULES.TEACH_SESSION_REWARD} credits.`, "success");
  } else {
    currentUser.sessionsLearned = (currentUser.sessionsLearned || 0) + 1;
    if (partner) {
      partner.sessionsTaught = (partner.sessionsTaught || 0) + 1;
      partner.credits += CREDIT_RULES.TEACH_SESSION_REWARD;
      partner.totalCreditsEarned = (partner.totalCreditsEarned || 0) + CREDIT_RULES.TEACH_SESSION_REWARD;
    }

    pushNotification(
      state,
      `Completed learning session (${session.skillTaught}) with ${partnerName}. Leave a quick review!`,
      "sessions"
    );
    showToast(`Learning session with ${partnerName} marked complete.`, "success");
  }

  return true;
}

/**
 * Opens a simple review modal after a session is completed.
 */
export function openReviewModal(state, sessionId, onSubmit) {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session) return;
  const partner = state.students.find((s) => s.id === session.partnerId);
  if (!partner) return;

  openModal(
    `Review ${partner.name}`,
    `
      <form id="review-form" novalidate>
        <div class="form-group" style="margin-bottom: 16px;">
          <label class="form-label" for="rev-rating">Rating</label>
          <select id="rev-rating" class="form-control">
            <option value="5">5 — Excellent exchange</option>
            <option value="4.5">4.5 — Very helpful</option>
            <option value="4">4 — Good session</option>
            <option value="3.5">3.5 — Satisfactory</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="rev-comment">Feedback</label>
          <textarea id="rev-comment" class="form-control" placeholder="Share what went well during your session..."></textarea>
          <span class="form-error" id="rev-error" hidden></span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Submit Review</button>
        </div>
      </form>
    `
  );

  const form = document.getElementById("review-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const rating = Number(document.getElementById("rev-rating").value);
    const comment = document.getElementById("rev-comment").value.trim();
    const errEl = document.getElementById("rev-error");

    if (comment.length < 8) {
      errEl.textContent = "Please write a short comment (at least 8 characters).";
      errEl.hidden = false;
      return;
    }

    closeModal();
    onSubmit(sessionId, partner.id, rating, comment);
  });
}

/**
 * Renders the My Sessions view.
 */
export function renderSessionsView(state, currentUser, activeTab = "upcoming") {
  const upcoming = state.sessions
    .filter((s) => s.status === "Upcoming")
    .sort((a, b) => a.date.localeCompare(b.date));
  const completed = state.sessions
    .filter((s) => s.status === "Completed")
    .sort((a, b) => b.date.localeCompare(a.date));

  const list = activeTab === "completed" ? completed : upcoming;

  // Accepted requests that have not been scheduled yet
  const unscheduledAccepted = state.requests.filter(
    (r) =>
      r.status === "Accepted" &&
      (r.senderId === currentUser.id || r.receiverId === currentUser.id) &&
      !state.sessions.some((s) => s.requestId === r.id)
  );

  const unscheduledBanner =
    unscheduledAccepted.length > 0
      ? `
        <div class="panel" style="margin-bottom: 20px;">
          <div class="panel-header" style="margin-bottom: 10px;">
            <h2 class="panel-title">Ready to schedule (${unscheduledAccepted.length})</h2>
          </div>
          <div class="list-rows">
            ${unscheduledAccepted
              .map((req) => {
                const partnerId = req.senderId === currentUser.id ? req.receiverId : req.senderId;
                const partner = state.students.find((s) => s.id === partnerId);
                return `
                  <div class="list-row">
                    <div class="list-row-main">
                      ${partner ? renderAvatar(partner, "sm") : ""}
                      <div>
                        <div class="list-row-title">${escapeHtml(partner ? partner.name : "Student")}</div>
                        <div class="list-row-meta">${escapeHtml(req.offeredSkill)} ↔ ${escapeHtml(req.requestedSkill)}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" data-action="open-schedule" data-request-id="${escapeHtml(req.id)}">
                      Schedule Date
                    </button>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `
      : "";

  const cardsHtml = list
    .map((ses) => {
      const partner = state.students.find((s) => s.id === ses.partnerId);
      const isTeacher = ses.teacherId === currentUser.id;
      return `
        <article class="session-card">
          <div class="session-card-top">
            <div class="list-row-main">
              ${partner ? renderAvatar(partner, "md") : ""}
              <div>
                <h3 class="student-name">${escapeHtml(partner ? partner.name : "Student")}</h3>
                <p class="student-course">${isTeacher ? "You are teaching" : "You are learning"} · ${escapeHtml(ses.mode)}</p>
              </div>
            </div>
            <span class="status-label ${ses.status === "Completed" ? "status-completed" : "status-upcoming"}">
              ${escapeHtml(ses.status)}
            </span>
          </div>

          <div class="student-details">
            <div class="meta-inline">
              <strong style="color: var(--color-text);">${escapeHtml(ses.skillTaught)}</strong>
              <span class="meta-sep">·</span>
              <span class="tabular-nums">${escapeHtml(formatShortDate(ses.date))} at ${escapeHtml(formatTime(ses.time))}</span>
            </div>
            <p style="font-size: 0.84rem; color: var(--color-text-secondary); line-height: 1.5;">
              ${escapeHtml(ses.notes)}
            </p>
          </div>

          <div class="session-footer">
            <span class="meta-inline">
              ${
                ses.status === "Upcoming"
                  ? isTeacher
                    ? "Earns +10 credits on completion"
                    : "Peer learning session"
                  : ses.reviewed
                    ? "Review submitted"
                    : "Ready for review"
              }
            </span>

            ${
              ses.status === "Upcoming"
                ? `<button type="button" class="btn btn-success btn-sm" data-action="complete-session" data-session-id="${escapeHtml(ses.id)}">Mark Completed</button>`
                : !ses.reviewed
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-action="open-review" data-session-id="${escapeHtml(ses.id)}">Leave Review</button>`
                  : `<button type="button" class="btn btn-ghost btn-sm" data-action="view-profile" data-student-id="${escapeHtml(ses.partnerId)}">View Partner</button>`
            }
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">My Sessions</h1>
        <p class="page-subtitle">Schedule accepted requests, track upcoming meetups, and mark exchanges completed.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-route="requests">Exchange Requests</button>
      </div>
    </div>

    ${unscheduledBanner}

    <div class="segmented-tabs" role="tablist" aria-label="Session status">
      <button type="button" class="tab-btn ${activeTab === "upcoming" ? "is-active" : ""}" data-action="sessions-tab" data-tab="upcoming">
        Upcoming (${upcoming.length})
      </button>
      <button type="button" class="tab-btn ${activeTab === "completed" ? "is-active" : ""}" data-action="sessions-tab" data-tab="completed">
        Completed (${completed.length})
      </button>
    </div>

    ${
      list.length === 0
        ? createEmptyState(
            activeTab === "upcoming" ? "No upcoming sessions scheduled" : "No completed sessions yet",
            activeTab === "upcoming"
              ? "Accept an exchange request or click Schedule Date above to book your next peer lesson."
              : "Once you mark a session completed, it will move here and update your credits.",
            "Exchange Requests",
            "requests"
          )
        : `<div class="sessions-grid">${cardsHtml}</div>`
    }
  `;
}
