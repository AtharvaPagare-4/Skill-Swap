/**
 * app.js
 * ------
 * Main SkillSwap application controller.
 * Connects state management (LocalStorage), routing between the Coursera-inspired
 * Landing Page and Workspace views, unified top navigation, profile dropdown,
 * DOM rendering, and global event delegation.
 */

import { ALL_SKILLS, SKILL_CATEGORIES, getCategoryForSkill } from "./data.js";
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
  cancelSession,
  completeSession,
  createSession,
  downloadSessionCalendarICS,
  openRescheduleSessionModal,
  openReviewModal,
  openScheduleSessionModal,
  renderSessionsView,
  rescheduleSession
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
  requestsStatusFilter: "all",
  sessionsTab: "upcoming",
  exploreFilters: {
    search: "",
    offered: "",
    wanted: "",
    category: "",
    sort: "compatibility"
  }
};

// Clean minimal SVG icons per skill category
const CATEGORY_ICONS = {
  Programming: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`,
  "Web & AI": `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
  Design: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path><path d="M2 2l7.586 7.586"></path></svg>`,
  Media: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>`,
  Communication: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`,
  "Business & Data": `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`
};

/**
 * Returns the active demo user object (Shubham Sir by default).
 */
function getCurrentUser() {
  return appState.students.find((s) => s.id === appState.currentUserId) || appState.students[0];
}

/**
 * Saves state to LocalStorage and refreshes visible header indicators.
 */
function commitState() {
  saveState(appState);
  updateShellIndicators();
}

/**
 * Updates header credit balance, notification count, pending request badges,
 * profile dropdown header, and mobile drawer summary.
 */
function updateShellIndicators() {
  const user = getCurrentUser();
  if (!user) return;

  const creditBtn = document.getElementById("topbar-credit-balance");
  if (creditBtn) creditBtn.textContent = `${user.credits} credits`;

  const headerAvatar = document.getElementById("header-user-avatar");
  if (headerAvatar) headerAvatar.innerHTML = renderAvatar(user, "xs");

  const headerName = document.getElementById("header-user-name");
  if (headerName) headerName.textContent = user.name;

  const menuHeader = document.getElementById("profile-menu-header");
  if (menuHeader) {
    menuHeader.innerHTML = `
      <div class="name-with-badge">
        <span style="font-weight: 700; font-size: 0.9rem; color: var(--color-text);">${escapeHtml(user.name)}</span>
        ${user.isMentor ? `<span class="badge badge-blue">${escapeHtml(user.roleLabel || "Mentor")}</span>` : ""}
      </div>
      <div style="font-size: 0.78rem; color: var(--color-text-secondary); margin-top: 2px;">${escapeHtml(user.course)} · ${user.credits} credits</div>
    `;
  }

  const pendingIncoming = appState.requests.filter(
    (r) => r.receiverId === user.id && r.status === "Pending"
  ).length;

  ["nav-pending-count", "subnav-pending-count", "menu-pending-count"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = String(pendingIncoming);
      el.hidden = pendingIncoming === 0;
    }
  });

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

  // Highlight active links in header nav, horizontal sub-nav, and mobile drawer
  document.querySelectorAll(".nav-link[data-route]").forEach((btn) => {
    const isActive =
      uiState.mode === "workspace" &&
      (btn.dataset.route === uiState.route ||
        (btn.dataset.route === "explore" && uiState.route === "student-detail") ||
        (btn.dataset.route === "sessions" && ["requests", "credits", "passport"].includes(uiState.route)));
    btn.classList.toggle("is-active", isActive);
  });

  document.querySelectorAll(".subnav-link[data-route], .sidebar-link[data-route]").forEach((btn) => {
    const isActive =
      uiState.mode === "workspace" &&
      (btn.dataset.route === uiState.route ||
        (btn.dataset.route === "explore" && uiState.route === "student-detail"));
    btn.classList.toggle("is-active", isActive);
  });
}

function closeProfileMenu() {
  const menu = document.getElementById("profile-menu");
  const trigger = document.getElementById("profile-menu-trigger");
  if (menu) menu.hidden = true;
  if (trigger) trigger.setAttribute("aria-expanded", "false");
}

function toggleProfileMenu() {
  const menu = document.getElementById("profile-menu");
  const trigger = document.getElementById("profile-menu-trigger");
  if (!menu || !trigger) return;
  const isOpen = !menu.hidden;
  menu.hidden = isOpen;
  trigger.setAttribute("aria-expanded", String(!isOpen));
}

/**
 * Populates all 7 dynamic sections of the Coursera-inspired Landing Page.
 */
function renderLandingPage() {
  const user = getCurrentUser();
  const totalSkills = new Set(
    appState.students.flatMap((s) => [...s.skillsTeach, ...s.skillsLearn])
  ).size;
  const totalExchanges = appState.students.reduce((sum, s) => sum + (s.completedExchanges || 0), 0);
  const topMatches = getRankedMatches(user, appState.students);

  // 1. Popular Skills
  const popSkillsEl = document.getElementById("landing-popular-skills");
  if (popSkillsEl) {
    const skillCounts = ALL_SKILLS.map((skill) => {
      const teachers = appState.students.filter((s) => s.skillsTeach.includes(skill)).length;
      const learners = appState.students.filter((s) => s.skillsLearn.includes(skill)).length;
      return { skill, teachers, learners, category: getCategoryForSkill(skill) };
    })
      .sort((a, b) => b.teachers + b.learners - (a.teachers + a.learners))
      .slice(0, 8);

    popSkillsEl.innerHTML = skillCounts
      .map(
        (item) => `
          <button type="button" class="skill-tile" data-action="landing-skill" data-skill="${escapeHtml(item.skill)}">
            <span class="badge badge-blue" style="margin-bottom: 10px;">${escapeHtml(item.category)}</span>
            <span class="skill-tile-name">${escapeHtml(item.skill)}</span>
            <span class="skill-tile-meta tabular-nums">${item.teachers} teaching · ${item.learners} learning</span>
          </button>
        `
      )
      .join("");
  }

  // 2. Explore by Categories
  const catEl = document.getElementById("landing-categories");
  if (catEl) {
    catEl.innerHTML = SKILL_CATEGORIES.map((category) => {
      const mentorCount = appState.students.filter((student) =>
        student.skillsTeach.some((skill) => category.skills.includes(skill))
      ).length;
      return `
        <button type="button" class="category-card" data-action="landing-category" data-category="${escapeHtml(category.name)}">
          <span class="category-icon">${CATEGORY_ICONS[category.name] || CATEGORY_ICONS.Programming}</span>
          <span class="category-name">${escapeHtml(category.name)}</span>
          <span class="category-meta tabular-nums">${mentorCount} peers teaching</span>
          <span class="category-skills">${escapeHtml(category.skills.join(" · "))}</span>
        </button>
      `;
    }).join("");
  }

  // 3. Recommended Students
  const featuredEl = document.getElementById("landing-featured-students");
  if (featuredEl) {
    const featured = topMatches.filter((m) => m.candidate.avatar).slice(0, 3);
    featuredEl.innerHTML = featured
      .map(
        ({ candidate, totalScore, matchType }) => `
          <article class="featured-card">
            <div class="featured-card-accent"></div>
            <div class="featured-card-body">
              <div class="featured-card-top">
                <div class="featured-card-identity">
                  ${renderAvatar(candidate, "md")}
                  <div>
                    <h3 class="featured-card-name">${escapeHtml(candidate.name)}</h3>
                    <p class="featured-card-course">${escapeHtml(candidate.course)} · ${escapeHtml(candidate.year)}</p>
                  </div>
                </div>
                <span class="badge ${totalScore >= 80 ? "badge-green" : "badge-blue"} tabular-nums">${totalScore}%</span>
              </div>
              <p class="featured-card-bio">${escapeHtml(candidate.bio)}</p>
              <div class="detail-line">
                <span class="detail-key">Offers</span>
                <div class="badge-list">
                  ${candidate.skillsTeach.map((s) => `<span class="badge badge-blue">${escapeHtml(s)}</span>`).join("")}
                </div>
              </div>
              <div class="featured-card-footer">
                <span class="badge badge-grey">${escapeHtml(matchType)}</span>
                <div style="display: flex; gap: 8px;">
                  <button type="button" class="btn btn-subtle btn-sm" data-action="landing-view-student" data-student-id="${escapeHtml(candidate.id)}">Profile</button>
                  <button type="button" class="btn btn-primary btn-sm" data-action="open-request" data-student-id="${escapeHtml(candidate.id)}">Request</button>
                </div>
              </div>
            </div>
          </article>
        `
      )
      .join("");
  }

  // 5. Featured Mutual Skill Exchanges
  const exchangesEl = document.getElementById("landing-featured-exchanges");
  if (exchangesEl) {
    const mutualPairs = topMatches.filter((m) => m.isMutual).slice(0, 3);
    exchangesEl.innerHTML = mutualPairs
      .map(
        (m) => `
          <article class="exchange-showcase-card">
            <div class="exchange-pair-row">
              <div class="exchange-avatars">
                ${renderAvatar(user, "sm")}
                <span class="exchange-arrow" aria-hidden="true">⇄</span>
                ${renderAvatar(m.candidate, "sm")}
              </div>
              <span class="badge badge-green tabular-nums">${m.totalScore}% mutual fit</span>
            </div>
            <h3 class="student-name">${escapeHtml(user.name)} &amp; ${escapeHtml(m.candidate.name)}</h3>
            <div class="exchange-swap-box">
              <div class="exchange-swap-line">
                <span style="color: var(--color-text-secondary);">${escapeHtml(user.name)} teaches</span>
                <strong>${escapeHtml(m.youCanTeachThem[0] || user.skillsTeach[0])}</strong>
              </div>
              <div class="exchange-swap-line">
                <span style="color: var(--color-text-secondary);">${escapeHtml(m.candidate.name)} teaches</span>
                <strong>${escapeHtml(m.theyCanTeachYou[0] || m.candidate.skillsTeach[0])}</strong>
              </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: auto;">
              <span class="meta-inline">${escapeHtml(m.sharedAvailability[0] || "Flexible timing")}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-action="view-match-detail" data-student-id="${escapeHtml(m.candidate.id)}">View Match</button>
            </div>
          </article>
        `
      )
      .join("");
  }

  // 6. Community Statistics
  const statsEl = document.getElementById("landing-stats");
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-block">
        <span class="stat-value">${appState.students.length}</span>
        <span class="stat-label">Active student profiles</span>
      </div>
      <div class="stat-block">
        <span class="stat-value">${totalSkills}</span>
        <span class="stat-label">Skills offered &amp; wanted</span>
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
}

/**
 * Renders the main personalized Coursera-style Student Dashboard.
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
    <div class="welcome-banner">
      <div class="welcome-identity">
        ${renderAvatar(user, "lg")}
        <div>
          <div class="name-with-badge">
            <h1 class="welcome-title">Hi ${escapeHtml(user.name.replace(/\s+sir$/i, ""))}</h1>
            ${user.isMentor ? `<span class="badge badge-blue">${escapeHtml(user.roleLabel || "Mentor")}</span>` : ""}
          </div>
          <p class="welcome-meta">${escapeHtml(user.course)} · ${escapeHtml(user.year)} · ${escapeHtml(user.learningMode)}</p>
        </div>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="open-edit-profile">Edit Profile</button>
        <button type="button" class="btn btn-primary" data-route="explore">Explore Students</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">SkillSwap credits</span>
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
            <h2 class="panel-title">Recommended student matches</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-route="matches">See all matches</button>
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
                          ${escapeHtml(matchType)} · ${escapeHtml(theyCanTeachYou.length ? `Offers ${theyCanTeachYou.join(", ")}` : candidate.skillsTeach.slice(0, 2).join(", "))}
                        </div>
                      </div>
                    </div>
                    <div class="list-row-actions">
                      <span class="badge ${totalScore >= 80 ? "badge-green" : "badge-blue"} tabular-nums">${totalScore}%</span>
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
            <button type="button" class="btn btn-ghost btn-sm" data-route="sessions">Manage sessions</button>
          </div>
          ${
            upcomingSessions.length === 0
              ? `<p style="font-size: 0.9rem; color: var(--color-text-secondary);">No upcoming sessions scheduled yet. Accept a request to book a meetup.</p>`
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
                          <button type="button" class="btn btn-subtle btn-sm" data-route="sessions">Open</button>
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
            <h2 class="panel-title">My skills overview</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-edit-profile">Edit</button>
          </div>
          <div class="skill-summary-rows">
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills being taught</div>
              <div class="badge-list">
                ${user.skillsTeach.map((s) => `<span class="badge badge-blue">${escapeHtml(s)}</span>`).join("")}
              </div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills being learned</div>
              <div class="badge-list">
                ${user.skillsLearn.map((s) => `<span class="badge badge-grey">${escapeHtml(s)}</span>`).join("")}
              </div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Availability</div>
              <div class="badge-list">
                ${user.availability.map((a) => `<span class="badge badge-green">${escapeHtml(a)}</span>`).join("")}
              </div>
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
        <h1 class="page-title">Profile Settings</h1>
        <p class="page-subtitle">Manage your local browser storage, demo account profile, and notifications.</p>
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
            <strong>Return to SkillSwap home page</strong>
            <div class="list-row-meta">Browse the public marketplace view without losing any workspace changes.</div>
          </div>
          <button type="button" class="btn btn-subtle btn-sm" data-action="go-landing">View Home Page</button>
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
          <button type="button" class="btn btn-subtle btn-sm" data-action="mark-all-read">Mark Alerts Read</button>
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
  if (!container) return;

  const user = getCurrentUser();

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
      container.innerHTML = renderRequestsView(appState, user, uiState.requestsTab, uiState.requestsStatusFilter);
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
      ? `<p style="color: var(--color-text-secondary); font-size: 0.9rem;">No notifications yet.</p>`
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
          <button type="button" class="btn btn-subtle" data-action="mark-all-read">Mark All Read</button>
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
  closeProfileMenu();
  closeMobileSidebar();

  const landingView = document.getElementById("landing-view");
  const workspaceView = document.getElementById("workspace-view");

  if (mode === "landing") {
    if (landingView) landingView.hidden = false;
    if (workspaceView) workspaceView.hidden = true;
    renderLandingPage();
    updateShellIndicators();
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    if (landingView) landingView.hidden = true;
    if (workspaceView) workspaceView.hidden = false;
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
 * Global click delegation keeps event listeners centralized and easy to trace.
 */
function handleGlobalClick(event) {
  // Close profile dropdown when clicking outside it
  if (!event.target.closest("#profile-dropdown-wrap")) {
    closeProfileMenu();
  }

  // Close modal if user clicks directly on the dark backdrop
  if (event.target.id === "modal-root") {
    closeModal();
    return;
  }

  // Handle route navigation buttons
  const routeEl = event.target.closest("[data-route]");
  if (routeEl && !routeEl.dataset.action) {
    setAppMode("workspace", routeEl.dataset.route);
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

    case "toggle-profile-menu":
      toggleProfileMenu();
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

    case "landing-skill":
      uiState.exploreFilters = {
        search: "",
        offered: actionEl.dataset.skill || "",
        wanted: "",
        category: "",
        sort: "compatibility"
      };
      setAppMode("workspace", "explore");
      break;

    case "landing-category":
      uiState.exploreFilters = {
        search: "",
        offered: "",
        wanted: "",
        category: actionEl.dataset.category || "",
        sort: "compatibility"
      };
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
      uiState.requestsStatusFilter = "all";
      renderWorkspaceContent();
      break;

    case "requests-status":
      uiState.requestsStatusFilter = actionEl.dataset.status || "all";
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
        renderLandingPage();
        if (uiState.mode === "workspace") renderWorkspaceContent();
      });
      break;

    case "open-request":
      openSendRequestModal(appState, user, actionEl.dataset.studentId, (payload) => {
        if (createRequest(appState, user, payload)) {
          commitState();
          uiState.requestsTab = "outgoing";
          setAppMode("workspace", "requests");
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

    case "reschedule-session":
      openRescheduleSessionModal(appState, actionEl.dataset.sessionId, (sessionId, updates) => {
        if (rescheduleSession(appState, sessionId, updates)) {
          commitState();
          renderWorkspaceContent();
        }
      });
      break;

    case "cancel-session":
      openConfirmModal({
        title: "Cancel this scheduled session?",
        message: "This removes the session from your calendar. The accepted request will move back to Ready to Schedule so you can pick another time.",
        confirmLabel: "Cancel Session",
        isDanger: true,
        onConfirm: () => {
          if (cancelSession(appState, actionEl.dataset.sessionId)) {
            commitState();
            renderWorkspaceContent();
          }
        }
      });
      break;

    case "download-ics":
      downloadSessionCalendarICS(appState, actionEl.dataset.sessionId);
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
          uiState.requestsStatusFilter = "all";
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

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeProfileMenu();
    closeMobileSidebar();
  }
});

// Boot the application
document.addEventListener("click", handleGlobalClick);
updateShellIndicators();
renderLandingPage();
