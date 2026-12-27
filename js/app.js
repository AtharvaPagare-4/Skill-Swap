/**
 * app.js
 * ------
 * Main SkillSwap application controller.
 * Connects state management (LocalStorage), routing between the Landing Page
 * and Workspace views, DOM rendering, and global event delegation.
 */

import { SKILL_CATEGORIES } from "./data.js";
import { loadState, saveState, resetState, getStorageInfo } from "./storage.js";
import { getRankedMatches } from "./matching.js";
import { renderCreditsView } from "./credits.js";
import {
  openEditProfileModal,
  openMatchDetailModal,
  renderExploreView,
  renderLeaderboardView,
  renderMatchesView,
  renderPassportView,
  renderProfileView
} from "./profiles.js";
import {
  createRequest,
  openSendRequestModal,
  pushNotification,
  renderRequestsView,
  updateRequestStatus
} from "./requests.js";
import {
  completeSession,
  createSession,
  openReviewModal,
  openScheduleSessionModal,
  renderSessionsView
} from "./sessions.js";
import {
  calculateProfileCompletion,
  closeModal,
  escapeHtml,
  formatShortDate,
  formatTime,
  getTodayISO,
  openConfirmModal,
  openModal,
  renderAvatar,
  showToast
} from "./ui.js";

// Load persisted application state once on boot
let appState = loadState();

// Lightweight UI navigation & filter state
const uiState = {
  mode: "landing", // "landing" | "workspace"
  route: "dashboard",
  selectedStudentId: null,
  matchFilter: "all",
  requestsTab: "incoming",
  sessionsTab: "upcoming",
  exploreFilters: {
    search: "",
    offered: "",
    wanted: "",
    category: "",
    sort: "compatibility"
  }
};

const ROUTE_TITLES = {
  dashboard: "Dashboard",
  explore: "Explore Students",
  matches: "Find Matches",
  requests: "Exchange Requests",
  sessions: "My Sessions",
  credits: "Credits",
  passport: "Skill Passport",
  leaderboard: "Leaderboard",
  profile: "My Profile",
  "student-detail": "Student Profile",
  settings: "Settings"
};

/**
 * Returns the active demo user object (Atharva by default).
 */
function getCurrentUser() {
  return appState.students.find((s) => s.id === appState.currentUserId) || appState.students[0];
}

/**
 * Saves state to LocalStorage and refreshes visible header counters.
 */
function commitState() {
  saveState(appState);
  updateShellIndicators();
}

/**
 * Updates sidebar user card, credit badge, pending request count, and
 * unread notification count across the workspace shell.
 */
function updateShellIndicators() {
  const user = getCurrentUser();
  if (!user) return;

  const creditBtn = document.getElementById("topbar-credit-balance");
  if (creditBtn) creditBtn.textContent = `${user.credits} credits`;

  const pendingIncoming = appState.requests.filter(
    (r) => r.receiverId === user.id && r.status === "Pending"
  ).length;
  const pendingEl = document.getElementById("nav-pending-count");
  if (pendingEl) {
    pendingEl.textContent = String(pendingIncoming);
    pendingEl.hidden = pendingIncoming === 0;
  }

  const unreadCount = appState.notifications.filter((n) => !n.read).length;
  const unreadEl = document.getElementById("notification-unread-count");
  if (unreadEl) {
    unreadEl.textContent = String(unreadCount);
    unreadEl.hidden = unreadCount === 0;
  }

  const sidebarUser = document.getElementById("sidebar-user-summary");
  if (sidebarUser) {
    sidebarUser.innerHTML = `
      <button type="button" class="sidebar-user" data-route="profile">
        ${renderAvatar(user, "sm")}
        <div class="sidebar-user-info">
          <span class="sidebar-user-name">${escapeHtml(user.name)}</span>
          <span class="sidebar-user-meta">${escapeHtml(user.course)}</span>
        </div>
      </button>
    `;
  }
}

/**
 * Populates dynamic statistics, categories, and featured students on the
 * public landing page using real data.
 */
function renderLandingPage() {
  const user = getCurrentUser();
  const totalSkills = new Set(
    appState.students.flatMap((s) => [...s.skillsTeach, ...s.skillsLearn])
  ).size;
  const totalExchanges = appState.students.reduce((sum, s) => sum + (s.completedExchanges || 0), 0);
  const topMatches = getRankedMatches(user, appState.students);

  // Statistics strip
  const statsEl = document.getElementById("landing-stats");
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-block">
        <span class="stat-value">${appState.students.length}</span>
        <span class="stat-label">Active student profiles</span>
      </div>
      <div class="stat-block">
        <span class="stat-value">${totalSkills}</span>
        <span class="stat-label">Unique skills listed</span>
      </div>
      <div class="stat-block">
        <span class="stat-value">${totalExchanges}</span>
        <span class="stat-label">Completed peer exchanges</span>
      </div>
      <div class="stat-block">
        <span class="stat-value">${topMatches.filter((m) => m.isMutual).length}</span>
        <span class="stat-label">Mutual matches for ${escapeHtml(user.name)}</span>
      </div>
    `;
  }

  // Skill categories
  const catEl = document.getElementById("landing-categories");
  if (catEl) {
    catEl.innerHTML = SKILL_CATEGORIES.map((category) => {
      const mentorCount = appState.students.filter((student) =>
        student.skillsTeach.some((skill) => category.skills.includes(skill))
      ).length;
      return `
        <button type="button" class="category-card" data-action="landing-category" data-category="${escapeHtml(category.name)}">
          <span class="category-name">${escapeHtml(category.name)}</span>
          <span class="category-meta tabular-nums">${mentorCount} peers teaching</span>
          <span class="category-skills">${escapeHtml(category.skills.join(" · "))}</span>
        </button>
      `;
    }).join("");
  }

  // Featured students (top 3 matches with photos first for crisp visual polish)
  const featuredEl = document.getElementById("landing-featured-students");
  if (featuredEl) {
    const featured = topMatches
      .filter((m) => m.candidate.avatar)
      .slice(0, 3);
    featuredEl.innerHTML = featured
      .map(
        ({ candidate, totalScore }) => `
          <article class="featured-card">
            <div class="featured-card-top">
              ${renderAvatar(candidate, "md")}
              <div>
                <h3 class="featured-card-name">${escapeHtml(candidate.name)}</h3>
                <p class="featured-card-course">${escapeHtml(candidate.course)} · ${escapeHtml(candidate.year)}</p>
              </div>
            </div>
            <p class="featured-card-bio">${escapeHtml(candidate.bio)}</p>
            <div class="featured-skill-lines">
              <div><strong>Teaches:</strong> ${escapeHtml(candidate.skillsTeach.join(", "))}</div>
              <div><strong>Wants:</strong> ${escapeHtml(candidate.skillsLearn.join(", "))}</div>
            </div>
            <div class="featured-card-footer">
              <span class="match-text">${totalScore}% match</span>
              <button type="button" class="btn btn-secondary btn-sm" data-action="landing-view-student" data-student-id="${escapeHtml(candidate.id)}">
                View Profile
              </button>
            </div>
          </article>
        `
      )
      .join("");
  }
}

/**
 * Renders the main personalized Student Dashboard.
 */
function renderDashboardView() {
  const user = getCurrentUser();
  const completion = calculateProfileCompletion(user);
  const topMatches = getRankedMatches(user, appState.students).slice(0, 3);
  const pendingRequests = appState.requests.filter(
    (r) => (r.receiverId === user.id || r.senderId === user.id) && r.status === "Pending"
  );
  const upcomingSessions = appState.sessions
    .filter((s) => s.status === "Upcoming")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const recentActivity = appState.notifications.slice(0, 4);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Welcome back, ${escapeHtml(user.name)}</h1>
        <p class="page-subtitle">${escapeHtml(user.course)} · ${escapeHtml(user.year)} · Here is your skill exchange overview.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="open-edit-profile">Edit Profile</button>
        <button type="button" class="btn btn-primary" data-route="explore">Explore Students</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Credit balance</span>
        <span class="kpi-value">${user.credits}</span>
        <span class="kpi-sub">${user.totalCreditsEarned} lifetime earned</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Profile completion</span>
        <span class="kpi-value">${completion}%</span>
        <div class="progress-track" style="margin-top: 6px;">
          <div class="progress-fill ${completion === 100 ? "is-success" : ""}" style="width: ${completion}%;"></div>
        </div>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pending requests</span>
        <span class="kpi-value">${pendingRequests.length}</span>
        <span class="kpi-sub">Awaiting response</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Upcoming sessions</span>
        <span class="kpi-value">${appState.sessions.filter((s) => s.status === "Upcoming").length}</span>
        <span class="kpi-sub">${user.completedExchanges} completed overall</span>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="dashboard-stack">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Recommended matches</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-route="matches">See all</button>
          </div>
          <div class="list-rows">
            ${topMatches
              .map(
                ({ candidate, totalScore, matchType, theyCanTeachYou }) => `
                  <div class="list-row">
                    <div class="list-row-main">
                      ${renderAvatar(candidate, "md")}
                      <div class="list-row-text">
                        <div class="list-row-title">${escapeHtml(candidate.name)}</div>
                        <div class="list-row-meta">
                          ${escapeHtml(matchType)} · ${escapeHtml(theyCanTeachYou.length ? `Can teach ${theyCanTeachYou.join(", ")}` : candidate.skillsTeach.slice(0, 2).join(", "))}
                        </div>
                      </div>
                    </div>
                    <div class="list-row-actions">
                      <span class="score-figure">${totalScore}%</span>
                      <button type="button" class="btn btn-secondary btn-sm" data-action="open-request" data-student-id="${escapeHtml(candidate.id)}">Request</button>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Upcoming sessions</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-route="sessions">Manage</button>
          </div>
          ${
            upcomingSessions.length === 0
              ? `<p style="font-size: 0.875rem; color: var(--color-text-muted);">No upcoming sessions scheduled right now. Accept a request to book one.</p>`
              : `<div class="list-rows">
                  ${upcomingSessions
                    .map((ses) => {
                      const partner = appState.students.find((s) => s.id === ses.partnerId);
                      return `
                        <div class="list-row">
                          <div class="list-row-main">
                            ${partner ? renderAvatar(partner, "sm") : ""}
                            <div class="list-row-text">
                              <div class="list-row-title">${escapeHtml(ses.skillTaught)} with ${escapeHtml(partner ? partner.name : "peer")}</div>
                              <div class="list-row-meta tabular-nums">${escapeHtml(formatShortDate(ses.date))} at ${escapeHtml(formatTime(ses.time))} · ${escapeHtml(ses.mode)}</div>
                            </div>
                          </div>
                          <button type="button" class="btn btn-secondary btn-sm" data-route="sessions">Open</button>
                        </div>
                      `;
                    })
                    .join("")}
                </div>`
          }
        </div>
      </div>

      <div class="dashboard-stack">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">My skill snapshot</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-edit-profile">Edit</button>
          </div>
          <div class="skill-summary-rows">
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills I can teach</div>
              <div class="skill-summary-list">${escapeHtml(user.skillsTeach.join(" · "))}</div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills I want to learn</div>
              <div class="skill-summary-list">${escapeHtml(user.skillsLearn.join(" · "))}</div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Availability</div>
              <div class="skill-summary-list">${escapeHtml(user.availability.join(" · "))}</div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Recent activity</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-notifications">View all</button>
          </div>
          <div class="notification-list">
            ${recentActivity
              .map(
                (item) => `
                  <div class="notification-item ${item.read ? "" : "is-unread"}">
                    <span class="notification-message">${escapeHtml(item.message)}</span>
                    <span class="notification-time tabular-nums">${escapeHtml(item.timestamp)}</span>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders the Settings view including LocalStorage inspection and Reset Demo Data.
 */
function renderSettingsView() {
  const user = getCurrentUser();
  const storage = getStorageInfo();

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Manage your local browser storage, demo user profile, and notifications.</p>
      </div>
    </div>

    <div class="settings-stack">
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Demo account</h2>
        </div>
        <div class="settings-row">
          <div>
            <strong>${escapeHtml(user.name)}</strong>
            <div class="list-row-meta">${escapeHtml(user.course)} · ${escapeHtml(user.year)}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="open-edit-profile">Edit Profile</button>
        </div>
        <div class="settings-row">
          <div>
            <strong>Switch back to public home page</strong>
            <div class="list-row-meta">Preview the SkillSwap landing page without losing any workspace data.</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="go-landing">View Landing Page</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Browser storage</h2>
        </div>
        <div class="settings-row">
          <div>
            <strong>LocalStorage persistence</strong>
            <div class="list-row-meta tabular-nums">Key: ${escapeHtml(storage.key)} · Used: ${escapeHtml(storage.sizeKb)} KB</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="mark-all-read">Mark Alerts Read</button>
        </div>
        <div class="settings-row">
          <div>
            <strong>Reset demo data</strong>
            <div class="list-row-meta">Restores all 12 student profiles, requests, sessions, credits, and badges to default values.</div>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-action="confirm-reset-data">Reset Demo Data</button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders the active workspace page into `#main-content`.
 */
function renderWorkspaceContent() {
  const container = document.getElementById("main-content");
  const titleEl = document.getElementById("topbar-page-title");
  if (!container) return;

  const user = getCurrentUser();
  if (titleEl) titleEl.textContent = ROUTE_TITLES[uiState.route] || "Dashboard";

  // Update active state on sidebar buttons
  document.querySelectorAll(".sidebar-link[data-route]").forEach((btn) => {
    const isMatch =
      btn.dataset.route === uiState.route ||
      (uiState.route === "student-detail" && btn.dataset.route === "explore");
    btn.classList.toggle("is-active", isMatch);
  });

  switch (uiState.route) {
    case "dashboard":
      container.innerHTML = renderDashboardView();
      break;
    case "explore":
      container.innerHTML = renderExploreView(appState, user, uiState.exploreFilters);
      bindExploreControls();
      break;
    case "matches":
      container.innerHTML = renderMatchesView(appState, user, uiState.matchFilter);
      break;
    case "requests":
      container.innerHTML = renderRequestsView(appState, user, uiState.requestsTab);
      break;
    case "sessions":
      container.innerHTML = renderSessionsView(appState, user, uiState.sessionsTab);
      break;
    case "credits":
      container.innerHTML = renderCreditsView(appState, user);
      break;
    case "passport":
      container.innerHTML = renderPassportView(user);
      break;
    case "leaderboard":
      container.innerHTML = renderLeaderboardView(appState, user);
      break;
    case "profile":
      container.innerHTML = renderProfileView(appState, user, user.id);
      break;
    case "student-detail":
      container.innerHTML = renderProfileView(appState, user, uiState.selectedStudentId || user.id);
      break;
    case "settings":
      container.innerHTML = renderSettingsView();
      break;
    default:
      container.innerHTML = renderDashboardView();
  }

  updateShellIndicators();
}

/**
 * Wires live search/filter/sort listeners inside the Explore Students toolbar.
 */
function bindExploreControls() {
  const searchEl = document.getElementById("explore-search");
  const offeredEl = document.getElementById("explore-offered");
  const wantedEl = document.getElementById("explore-wanted");
  const categoryEl = document.getElementById("explore-category");
  const sortEl = document.getElementById("explore-sort");
  const clearBtn = document.getElementById("clear-explore-filters");

  if (searchEl) {
    searchEl.addEventListener("input", () => {
      uiState.exploreFilters.search = searchEl.value;
      const cursor = searchEl.selectionStart;
      renderWorkspaceContent();
      const restored = document.getElementById("explore-search");
      if (restored) {
        restored.focus();
        if (typeof cursor === "number") restored.setSelectionRange(cursor, cursor);
      }
    });
  }

  const bindSelect = (el, key) => {
    if (!el) return;
    el.addEventListener("change", () => {
      uiState.exploreFilters[key] = el.value;
      renderWorkspaceContent();
    });
  };

  bindSelect(offeredEl, "offered");
  bindSelect(wantedEl, "wanted");
  bindSelect(categoryEl, "category");
  bindSelect(sortEl, "sort");

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      uiState.exploreFilters = {
        search: "",
        offered: "",
        wanted: "",
        category: "",
        sort: "compatibility"
      };
      renderWorkspaceContent();
    });
  }
}

/**
 * Opens the in-app notifications modal and allows marking all alerts read.
 */
function openNotificationsModal() {
  const html =
    appState.notifications.length === 0
      ? `<p style="color: var(--color-text-muted); font-size: 0.9rem;">No notifications yet.</p>`
      : `
        <div class="notification-list">
          ${appState.notifications
            .map(
              (n) => `
                <div class="notification-item ${n.read ? "" : "is-unread"}">
                  <span class="notification-message">${escapeHtml(n.message)}</span>
                  <span class="notification-time tabular-nums">${escapeHtml(n.timestamp)}</span>
                </div>
              `
            )
            .join("")}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="mark-all-read">Mark All Read</button>
          <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
        </div>
      `;

  openModal("Notifications", html);
}

/**
 * Switches between Landing Page mode and Workspace mode.
 */
function setAppMode(mode, route = "dashboard") {
  uiState.mode = mode;
  uiState.route = route;

  const landingView = document.getElementById("landing-view");
  const workspaceView = document.getElementById("workspace-view");

  if (mode === "landing") {
    if (landingView) landingView.hidden = false;
    if (workspaceView) workspaceView.hidden = true;
    renderLandingPage();
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    if (landingView) landingView.hidden = true;
    if (workspaceView) workspaceView.hidden = false;
    closeMobileSidebar();
    renderWorkspaceContent();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

function openMobileSidebar() {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (sidebar) sidebar.classList.add("is-open");
  if (backdrop) backdrop.hidden = false;
}

function closeMobileSidebar() {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (sidebar) sidebar.classList.remove("is-open");
  if (backdrop) backdrop.hidden = true;
}

/**
 * Global click delegation keeps event listeners clean, centralized, and easy
 * to trace during a technical viva.
 */
function handleGlobalClick(event) {
  // Close modal if user clicks directly on the dark backdrop
  if (event.target.id === "modal-root") {
    closeModal();
    return;
  }

  // Handle route navigation buttons
  const routeEl = event.target.closest("[data-route]");
  if (routeEl && !routeEl.dataset.action) {
    const targetRoute = routeEl.dataset.route;
    setAppMode("workspace", targetRoute);
    return;
  }

  // Handle named interactive actions
  const actionEl = event.target.closest("[data-action]");
  if (!actionEl) return;

  const action = actionEl.dataset.action;
  const user = getCurrentUser();

  switch (action) {
    case "enter-app":
      setAppMode("workspace", actionEl.dataset.route || "dashboard");
      break;

    case "go-landing":
      setAppMode("landing");
      break;

    case "open-sidebar":
      openMobileSidebar();
      break;

    case "close-sidebar":
      closeMobileSidebar();
      break;

    case "close-modal":
      closeModal();
      break;

    case "open-notifications":
      openNotificationsModal();
      break;

    case "mark-all-read":
      appState.notifications.forEach((n) => {
        n.read = true;
      });
      commitState();
      closeModal();
      showToast("All notifications marked as read.");
      if (uiState.mode === "workspace") renderWorkspaceContent();
      break;

    case "landing-category":
      uiState.exploreFilters.category = actionEl.dataset.category || "";
      setAppMode("workspace", "explore");
      break;

    case "landing-view-student":
    case "view-profile":
      closeModal();
      uiState.selectedStudentId = actionEl.dataset.studentId;
      setAppMode("workspace", "student-detail");
      break;

    case "match-filter":
      uiState.matchFilter = actionEl.dataset.filter || "all";
      renderWorkspaceContent();
      break;

    case "requests-tab":
      uiState.requestsTab = actionEl.dataset.tab || "incoming";
      renderWorkspaceContent();
      break;

    case "sessions-tab":
      uiState.sessionsTab = actionEl.dataset.tab || "upcoming";
      renderWorkspaceContent();
      break;

    case "view-match-detail": {
      const candidate = appState.students.find((s) => s.id === actionEl.dataset.studentId);
      if (candidate) openMatchDetailModal(user, candidate);
      break;
    }

    case "open-edit-profile":
      openEditProfileModal(user, (updates) => {
        Object.assign(user, updates);
        pushNotification(appState, "You updated your profile and skill preferences.", "profile");
        commitState();
        renderWorkspaceContent();
      });
      break;

    case "open-request":
      openSendRequestModal(appState, user, actionEl.dataset.studentId, (payload) => {
        if (createRequest(appState, user, payload)) {
          commitState();
          uiState.requestsTab = "outgoing";
          if (uiState.mode === "workspace") renderWorkspaceContent();
        }
      });
      break;

    case "accept-request":
      if (updateRequestStatus(appState, user, actionEl.dataset.requestId, "Accepted")) {
        commitState();
        renderWorkspaceContent();
      }
      break;

    case "reject-request":
      openConfirmModal({
        title: "Reject exchange request?",
        message: "This request will be marked as Rejected. You can always connect with this student again later.",
        confirmLabel: "Reject Request",
        isDanger: true,
        onConfirm: () => {
          updateRequestStatus(appState, user, actionEl.dataset.requestId, "Rejected");
          commitState();
          renderWorkspaceContent();
        }
      });
      break;

    case "cancel-request":
      openConfirmModal({
        title: "Cancel pending request?",
        message: "Your outgoing request will be cancelled and your reserved 5 credits will be refunded immediately.",
        confirmLabel: "Cancel Request",
        isDanger: true,
        onConfirm: () => {
          updateRequestStatus(appState, user, actionEl.dataset.requestId, "Cancelled");
          commitState();
          renderWorkspaceContent();
        }
      });
      break;

    case "open-schedule":
      openScheduleSessionModal(appState, user, actionEl.dataset.requestId, (payload) => {
        createSession(appState, user, payload);
        commitState();
        uiState.sessionsTab = "upcoming";
        setAppMode("workspace", "sessions");
      });
      break;

    case "complete-session":
      openConfirmModal({
        title: "Mark session as completed?",
        message: "This updates completed exchanges, awards +10 credits if you taught the session, and checks achievement badges.",
        confirmLabel: "Mark Completed",
        onConfirm: () => {
          completeSession(appState, user, actionEl.dataset.sessionId);
          commitState();
          uiState.sessionsTab = "completed";
          renderWorkspaceContent();
        }
      });
      break;

    case "open-review":
      openReviewModal(appState, actionEl.dataset.sessionId, (sessionId, partnerId, rating, comment) => {
        const session = appState.sessions.find((s) => s.id === sessionId);
        const partner = appState.students.find((s) => s.id === partnerId);
        if (session && partner) {
          session.reviewed = true;
          partner.reviews = partner.reviews || [];
          partner.reviews.unshift({
            id: `rev-${Date.now()}`,
            fromId: user.id,
            fromName: user.name,
            rating,
            comment,
            date: getTodayISO()
          });
          // Recalculate true average rating from reviews
          const total = partner.reviews.reduce((sum, r) => sum + Number(r.rating), 0);
          partner.rating = Number((total / partner.reviews.length).toFixed(1));
          pushNotification(appState, `You left a ${rating}/5 review for ${partner.name}.`, "sessions");
          commitState();
          showToast(`Review submitted for ${partner.name}.`, "success");
          renderWorkspaceContent();
        }
      });
      break;

    case "confirm-reset-data":
      openConfirmModal({
        title: "Reset all demo data?",
        message: "This clears your LocalStorage changes and restores all 12 sample students, requests, sessions, and starting balances.",
        confirmLabel: "Reset Demo Data",
        isDanger: true,
        onConfirm: () => {
          appState = resetState();
          uiState.exploreFilters = { search: "", offered: "", wanted: "", category: "", sort: "compatibility" };
          uiState.matchFilter = "all";
          uiState.requestsTab = "incoming";
          uiState.sessionsTab = "upcoming";
          updateShellIndicators();
          renderLandingPage();
          renderWorkspaceContent();
          showToast("Demo data restored to defaults.", "success");
        }
      });
      break;

    default:
      break;
  }
}

// Close modals cleanly with the Escape key
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeMobileSidebar();
  }
});

// Boot the application
document.addEventListener("click", handleGlobalClick);
updateShellIndicators();
renderLandingPage();
