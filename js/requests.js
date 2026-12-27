/**
 * requests.js
 * -----------
 * Handles peer skill exchange requests:
 *   - Viewing incoming and outgoing requests
 *   - Sending a new request with validation and credit cost check (-5 credits)
 *   - Accepting, rejecting, or cancelling requests
 *   - Pushing in-app notifications on status changes
 */

import { CREDIT_RULES, canAfford, recordCreditTransaction } from "./credits.js";
import { calculateMatch } from "./matching.js";
import {
  closeModal,
  createEmptyState,
  escapeHtml,
  formatShortDate,
  getNotificationTimestamp,
  getTodayISO,
  openModal,
  renderAvatar,
  showToast
} from "./ui.js";

/**
 * Adds a notification item at the top of the user's feed.
 */
export function pushNotification(state, message, route = "requests") {
  state.notifications.unshift({
    id: `not-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    message,
    timestamp: getNotificationTimestamp(),
    read: false,
    route
  });
}

/**
 * Opens the "Send Exchange Request" modal prefilled with sensible defaults
 * based on the calculated skill overlap.
 */
export function openSendRequestModal(state, currentUser, targetStudentId, onSubmit) {
  const receiver = state.students.find((s) => s.id === targetStudentId);
  if (!receiver) return;

  const match = calculateMatch(currentUser, receiver);
  const defaultOffered = match.youCanTeachThem[0] || currentUser.skillsTeach[0] || "";
  const defaultRequested = match.theyCanTeachYou[0] || receiver.skillsTeach[0] || "";
  const affordable = canAfford(currentUser, CREDIT_RULES.REQUEST_LEARNING_COST);
  const MAX_MESSAGE_LEN = 240;

  const hasDuplicatePending = (offered, requested) =>
    state.requests.some(
      (r) =>
        r.senderId === currentUser.id &&
        r.receiverId === receiver.id &&
        r.status === "Pending" &&
        r.offeredSkill === offered &&
        r.requestedSkill === requested
    );

  const offeredOptions = currentUser.skillsTeach
    .map(
      (skill) => `<option value="${escapeHtml(skill)}" ${skill === defaultOffered ? "selected" : ""}>${escapeHtml(skill)}</option>`
    )
    .join("");

  const requestedOptions = receiver.skillsTeach
    .map(
      (skill) => `<option value="${escapeHtml(skill)}" ${skill === defaultRequested ? "selected" : ""}>${escapeHtml(skill)}</option>`
    )
    .join("");

  openModal(
    `Send Exchange Request to ${receiver.name}`,
    `
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
        ${renderAvatar(receiver, "md")}
        <div>
          <div class="name-with-badge">
            <strong>${escapeHtml(receiver.name)}</strong>
            ${receiver.isMentor ? `<span class="badge badge-blue">${escapeHtml(receiver.roleLabel || "Mentor")}</span>` : ""}
          </div>
          <div class="meta-inline">
            <span>${escapeHtml(receiver.course)}</span>
            <span class="meta-sep">·</span>
            <span class="tabular-nums">${match.totalScore}% match</span>
          </div>
        </div>
      </div>

      <div class="swap-preview-box" aria-live="polite">
        <div class="swap-preview-col">
          <span class="swap-preview-label">You teach</span>
          <span class="swap-preview-skill" id="swap-preview-offered">${escapeHtml(defaultOffered || "—")}</span>
        </div>
        <span class="swap-preview-arrow" aria-hidden="true">⇄</span>
        <div class="swap-preview-col">
          <span class="swap-preview-label">You learn</span>
          <span class="swap-preview-skill" id="swap-preview-requested">${escapeHtml(defaultRequested || "—")}</span>
        </div>
      </div>

      <p class="form-error" id="req-duplicate-warning" style="margin-bottom: 14px; padding: 10px 12px; background: var(--color-warning-bg); color: var(--color-warning-text); border: 1px solid var(--color-warning-border); border-radius: var(--radius-sm);" hidden>
        You already have a pending request to ${escapeHtml(receiver.name)} for this exact skill pair.
      </p>

      ${
        !affordable
          ? `
            <p class="form-error" style="margin-bottom: 14px; padding: 10px 12px; background: var(--color-danger-bg); border-radius: var(--radius-sm);">
              You need ${CREDIT_RULES.REQUEST_LEARNING_COST} credits to send a request (current balance: ${currentUser.credits}). Complete a teaching session to earn +10 credits.
            </p>
          `
          : `
            <p style="font-size: 0.85rem; color: var(--color-text-secondary); margin-bottom: 16px;">
              Sending this request reserves <strong>${CREDIT_RULES.REQUEST_LEARNING_COST} credits</strong> from your balance of <strong class="tabular-nums">${currentUser.credits}</strong> credits (refunded if cancelled).
            </p>
          `
      }

      <form id="send-request-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="req-offered">Skill I will teach</label>
            <select id="req-offered" class="form-control">
              ${offeredOptions}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="req-requested">Skill I want to learn</label>
            <select id="req-requested" class="form-control">
              ${requestedOptions}
            </select>
          </div>

          <div class="form-group full-width">
            <label class="form-label" for="req-message">Short message</label>
            <textarea
              id="req-message"
              class="form-control"
              maxlength="${MAX_MESSAGE_LEN}"
              placeholder="Suggest what you would like to focus on during the session..."
            ></textarea>
            <div class="quick-templates" aria-label="Quick message templates">
              <button type="button" class="template-chip" data-template="intro">Intro session</button>
              <button type="button" class="template-chip" data-template="project">Project review</button>
              <button type="button" class="template-chip" data-template="weekend">Weekend slot</button>
            </div>
            <div class="field-meta-row">
              <span class="form-error" id="req-message-error" hidden></span>
              <span class="char-counter tabular-nums" id="req-char-counter">0 / ${MAX_MESSAGE_LEN}</span>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary" id="req-submit-btn" ${!affordable ? "disabled" : ""}>
            Send Request (−${CREDIT_RULES.REQUEST_LEARNING_COST} credits)
          </button>
        </div>
      </form>
    `
  );

  const form = document.getElementById("send-request-form");
  if (!form) return;

  const offeredEl = document.getElementById("req-offered");
  const requestedEl = document.getElementById("req-requested");
  const previewOffered = document.getElementById("swap-preview-offered");
  const previewRequested = document.getElementById("swap-preview-requested");
  const duplicateEl = document.getElementById("req-duplicate-warning");
  const submitBtn = document.getElementById("req-submit-btn");
  const messageEl = document.getElementById("req-message");
  const charCounter = document.getElementById("req-char-counter");
  const errorEl = document.getElementById("req-message-error");

  const syncPreviewAndDuplicate = () => {
    const offered = offeredEl.value;
    const requested = requestedEl.value;
    if (previewOffered) previewOffered.textContent = offered || "—";
    if (previewRequested) previewRequested.textContent = requested || "—";
    const isDuplicate = hasDuplicatePending(offered, requested);
    if (duplicateEl) duplicateEl.hidden = !isDuplicate;
    if (submitBtn) submitBtn.disabled = !affordable || isDuplicate;
  };

  const syncCounter = () => {
    if (charCounter) charCounter.textContent = `${messageEl.value.length} / ${MAX_MESSAGE_LEN}`;
    if (messageEl.value.trim().length >= 10 && errorEl) errorEl.hidden = true;
  };

  offeredEl.addEventListener("change", syncPreviewAndDuplicate);
  requestedEl.addEventListener("change", syncPreviewAndDuplicate);
  messageEl.addEventListener("input", syncCounter);

  form.querySelectorAll(".template-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const offered = offeredEl.value;
      const requested = requestedEl.value;
      const templates = {
        intro: `Hi ${receiver.name}! I'd love to start with a 60-minute swap — I can walk you through ${offered} fundamentals in exchange for ${requested} basics.`,
        project: `Hi ${receiver.name}! Could we review a small project together? I can help with ${offered} while learning practical ${requested} tips.`,
        weekend: `Hi ${receiver.name}! Are you free for a ${match.sharedAvailability[0] || "weekend"} session? Happy to trade ${offered} guidance for ${requested}.`
      };
      messageEl.value = (templates[chip.dataset.template] || "").slice(0, MAX_MESSAGE_LEN);
      syncCounter();
      messageEl.focus();
    });
  });

  syncPreviewAndDuplicate();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const offeredSkill = offeredEl.value;
    const requestedSkill = requestedEl.value;
    const message = messageEl.value.trim();

    if (!offeredSkill || !requestedSkill) {
      errorEl.textContent = "Please choose both a skill to teach and a skill to learn.";
      errorEl.hidden = false;
      return;
    }

    if (hasDuplicatePending(offeredSkill, requestedSkill)) {
      syncPreviewAndDuplicate();
      return;
    }

    if (message.length < 10) {
      errorEl.textContent = "Please write a brief message (at least 10 characters).";
      errorEl.hidden = false;
      return;
    }

    errorEl.hidden = true;
    closeModal();
    onSubmit({ receiverId: receiver.id, offeredSkill, requestedSkill, message });
  });
}

/**
 * Persists a new exchange request and deducts 5 credits.
 */
export function createRequest(state, currentUser, payload) {
  const receiver = state.students.find((s) => s.id === payload.receiverId);
  if (!receiver) return false;

  const charged = recordCreditTransaction(
    state,
    currentUser.id,
    -CREDIT_RULES.REQUEST_LEARNING_COST,
    `Sent learning request: ${payload.requestedSkill} with ${receiver.name}`,
    "spent"
  );

  if (!charged) {
    showToast("Not enough credits to send this request.", "error");
    return false;
  }

  state.requests.unshift({
    id: `req-${Date.now()}`,
    senderId: currentUser.id,
    receiverId: receiver.id,
    offeredSkill: payload.offeredSkill,
    requestedSkill: payload.requestedSkill,
    message: payload.message,
    dateCreated: getTodayISO(),
    status: "Pending"
  });

  pushNotification(
    state,
    `Exchange request sent to ${receiver.name} (${payload.offeredSkill} for ${payload.requestedSkill}).`,
    "requests"
  );

  showToast(`Request sent to ${receiver.name} (−5 credits).`, "success");
  return true;
}

/**
 * Updates a request's status safely and logs notifications.
 */
export function updateRequestStatus(state, currentUser, requestId, newStatus) {
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return false;

  req.status = newStatus;
  const partnerId = req.senderId === currentUser.id ? req.receiverId : req.senderId;
  const partner = state.students.find((s) => s.id === partnerId);
  const partnerName = partner ? partner.name : "student";

  if (newStatus === "Accepted") {
    pushNotification(state, `You accepted ${partnerName}'s request for ${req.requestedSkill}. Schedule a session!`, "sessions");
    showToast(`Request from ${partnerName} accepted.`, "success");
  } else if (newStatus === "Rejected") {
    pushNotification(state, `You declined ${partnerName}'s exchange request.`, "requests");
    showToast(`Request from ${partnerName} rejected.`);
  } else if (newStatus === "Cancelled") {
    // Refund reserved credits when sender cancels a pending request
    recordCreditTransaction(
      state,
      currentUser.id,
      CREDIT_RULES.REQUEST_LEARNING_COST,
      `Refund for cancelled request to ${partnerName}`,
      "bonus"
    );
    pushNotification(state, `Cancelled request to ${partnerName}. 5 credits refunded.`, "requests");
    showToast(`Request cancelled and 5 credits refunded.`);
  }

  return true;
}

/**
 * Renders the Exchange Requests page with Incoming & Outgoing tabs.
 */
export function renderRequestsView(state, currentUser, activeTab = "incoming", statusFilter = "all") {
  const incoming = state.requests.filter((r) => r.receiverId === currentUser.id);
  const outgoing = state.requests.filter((r) => r.senderId === currentUser.id);
  const directionalList = activeTab === "outgoing" ? outgoing : incoming;

  const list =
    statusFilter === "all"
      ? directionalList
      : directionalList.filter((r) => r.status.toLowerCase() === statusFilter);

  const statusBadgeClass = (status) => {
    switch (status.toLowerCase()) {
      case "accepted":
        return "badge badge-blue";
      case "completed":
        return "badge badge-green";
      case "pending":
        return "badge badge-amber";
      case "rejected":
        return "badge badge-danger";
      default:
        return "badge badge-grey";
    }
  };

  const hasScheduledSession = (requestId) =>
    state.sessions.some((ses) => ses.requestId === requestId);

  const rowsHtml = list
    .map((req) => {
      const otherId = activeTab === "outgoing" ? req.receiverId : req.senderId;
      const other = state.students.find((s) => s.id === otherId);
      const otherName = other ? other.name : "Unknown Student";

      let actionsHtml = "";
      if (activeTab === "incoming" && req.status === "Pending") {
        actionsHtml = `
          <button type="button" class="btn btn-success btn-sm" data-action="accept-request" data-request-id="${escapeHtml(req.id)}">Accept</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="reject-request" data-request-id="${escapeHtml(req.id)}">Reject</button>
        `;
      } else if (activeTab === "outgoing" && req.status === "Pending") {
        actionsHtml = `
          <button type="button" class="btn btn-danger btn-sm" data-action="cancel-request" data-request-id="${escapeHtml(req.id)}">Cancel</button>
        `;
      } else if (req.status === "Accepted" && !hasScheduledSession(req.id)) {
        actionsHtml = `
          <button type="button" class="btn btn-primary btn-sm" data-action="open-schedule" data-request-id="${escapeHtml(req.id)}">Schedule Session</button>
        `;
      } else if (req.status === "Accepted" && hasScheduledSession(req.id)) {
        actionsHtml = `
          <button type="button" class="btn btn-secondary btn-sm" data-route="sessions">View Session</button>
        `;
      } else {
        actionsHtml = `<span style="font-size: 0.8rem; color: var(--color-text-muted);">No actions</span>`;
      }

      return `
        <tr>
          <td>
            <div class="list-row-main">
              ${other ? renderAvatar(other, "sm") : ""}
              <div>
                <strong>${escapeHtml(otherName)}</strong>
                <div style="font-size: 0.78rem; color: var(--color-text-secondary); max-width: 260px; white-space: normal;">
                  ${escapeHtml(req.message)}
                </div>
              </div>
            </div>
          </td>
          <td><span class="badge badge-blue">${escapeHtml(req.offeredSkill)}</span></td>
          <td><span class="badge badge-grey">${escapeHtml(req.requestedSkill)}</span></td>
          <td class="tabular-nums">${escapeHtml(formatShortDate(req.dateCreated))}</td>
          <td><span class="${statusBadgeClass(req.status)}">${escapeHtml(req.status)}</span></td>
          <td class="text-right">
            <div style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
              ${actionsHtml}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Exchange Requests</h1>
        <p class="page-subtitle">Manage incoming invitations and track outgoing peer skill requests.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-route="matches">Find New Matches</button>
      </div>
    </div>

    <div class="requests-toolbar">
      <div class="segmented-tabs" role="tablist" aria-label="Request direction">
        <button type="button" class="tab-btn ${activeTab === "incoming" ? "is-active" : ""}" data-action="requests-tab" data-tab="incoming">
          Incoming (${incoming.length})
        </button>
        <button type="button" class="tab-btn ${activeTab === "outgoing" ? "is-active" : ""}" data-action="requests-tab" data-tab="outgoing">
          Outgoing (${outgoing.length})
        </button>
      </div>

      <div class="status-filter-bar" aria-label="Filter requests by status">
        ${[
          { key: "all", label: "All" },
          { key: "pending", label: "Pending" },
          { key: "accepted", label: "Accepted" },
          { key: "completed", label: "Completed" }
        ]
          .map(
            (chip) => `
              <button
                type="button"
                class="filter-chip ${statusFilter === chip.key ? "is-active" : ""}"
                data-action="requests-status"
                data-status="${chip.key}"
              >
                ${chip.label}
              </button>
            `
          )
          .join("")}
      </div>
    </div>

    ${
      list.length === 0
        ? createEmptyState(
            statusFilter === "all"
              ? activeTab === "incoming"
                ? "No incoming requests yet"
                : "No outgoing requests yet"
              : `No ${statusFilter} requests`,
            statusFilter === "all"
              ? activeTab === "incoming"
                ? "When fellow students invite you to exchange skills, they will appear here."
                : "Browse compatible students and send your first exchange request."
              : "Switch status filters or explore new students to start another exchange.",
            "Explore Students",
            "explore"
          )
        : `
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>${activeTab === "incoming" ? "From" : "To"}</th>
                  <th>Offered Skill</th>
                  <th>Requested Skill</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `
    }
  `;
}
