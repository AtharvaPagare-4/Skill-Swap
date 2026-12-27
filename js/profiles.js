/**
 * profiles.js
 * -----------
 * Renders and manages student-facing views:
 *   - Explore Students (live search, multi-filter, sorting)
 *   - Find Matches (rule-based compatibility ranking + explanation)
 *   - Detailed Student Profile & Edit My Profile (with skill tags + validation)
 *   - Skill Passport (data-driven achievement badges)
 *   - Leaderboard (Top 10 community contributors)
 */

import {
  ALL_SKILLS,
  AVAILABILITY_OPTIONS,
  LEARNING_MODES,
  SKILL_CATEGORIES,
  getCategoryForSkill
} from "./data.js";
import { calculateMatch, getRankedMatches } from "./matching.js";
import { evaluateBadges } from "./credits.js";
import {
  calculateProfileCompletion,
  closeModal,
  createEmptyState,
  escapeHtml,
  formatShortDate,
  openModal,
  renderAvatar,
  showToast
} from "./ui.js";

/**
 * Computes which student profiles match the current Explore filters.
 */
export function filterAndSortStudents(state, currentUser, filters) {
  const query = (filters.search || "").trim().toLowerCase();
  const offeredFilter = filters.offered || "";
  const wantedFilter = filters.wanted || "";
  const categoryFilter = filters.category || "";
  const sortBy = filters.sort || "compatibility";

  const results = state.students
    .filter((student) => student.id !== currentUser.id)
    .map((student) => ({
      student,
      match: calculateMatch(currentUser, student)
    }))
    .filter(({ student }) => {
      // Search by student name, course, bio, or any listed skill
      if (query) {
        const searchable = [
          student.name,
          student.course,
          student.bio,
          ...student.skillsTeach,
          ...student.skillsLearn
        ]
          .join(" ")
          .toLowerCase();
        if (!searchable.includes(query)) return false;
      }

      // Filter by skill offered (taught by student)
      if (offeredFilter && !student.skillsTeach.includes(offeredFilter)) {
        return false;
      }

      // Filter by skill wanted (learned by student)
      if (wantedFilter && !student.skillsLearn.includes(wantedFilter)) {
        return false;
      }

      // Filter by category (checks both offered and wanted skills)
      if (categoryFilter) {
        const inCategory = [...student.skillsTeach, ...student.skillsLearn].some(
          (skill) => getCategoryForSkill(skill) === categoryFilter
        );
        if (!inCategory) return false;
      }

      return true;
    });

  // Sort results cleanly
  results.sort((a, b) => {
    if (sortBy === "rating") return b.student.rating - a.student.rating;
    if (sortBy === "name") return a.student.name.localeCompare(b.student.name);
    if (sortBy === "exchanges") return b.student.completedExchanges - a.student.completedExchanges;
    // Default: compatibility score descending
    return b.match.totalScore - a.match.totalScore;
  });

  return results;
}

/**
 * Renders the Explore Students view with live search, filters, and sorting.
 */
export function renderExploreView(state, currentUser, filters) {
  const results = filterAndSortStudents(state, currentUser, filters);
  const skillOptionsHtml = ALL_SKILLS.map(
    (skill) => `<option value="${escapeHtml(skill)}" ${filters.offered === skill ? "selected" : ""}>${escapeHtml(skill)}</option>`
  ).join("");
  const wantedOptionsHtml = ALL_SKILLS.map(
    (skill) => `<option value="${escapeHtml(skill)}" ${filters.wanted === skill ? "selected" : ""}>${escapeHtml(skill)}</option>`
  ).join("");
  const categoryOptionsHtml = SKILL_CATEGORIES.map(
    (cat) => `<option value="${escapeHtml(cat.name)}" ${filters.category === cat.name ? "selected" : ""}>${escapeHtml(cat.name)}</option>`
  ).join("");

  const cardsHtml = results
    .map(({ student, match }) => {
      const scoreBadgeClass = match.totalScore >= 80 ? "badge-green" : match.totalScore >= 50 ? "badge-blue" : "badge-grey";
      return `
        <article class="student-card">
          <div class="student-card-banner"></div>
          <div class="student-card-inner">
            <div class="student-card-header">
              <div class="student-identity">
                ${renderAvatar(student, "md")}
                <div style="min-width: 0;">
                  <h3 class="student-name">${escapeHtml(student.name)}</h3>
                  <p class="student-course">${escapeHtml(student.course)} · ${escapeHtml(student.year)}</p>
                </div>
              </div>
              <span class="badge ${scoreBadgeClass} tabular-nums">${match.totalScore}% match</span>
            </div>

            <p class="student-bio">${escapeHtml(student.bio)}</p>

            <div class="student-details">
              <div class="detail-line">
                <span class="detail-key">Skills offered</span>
                <div class="badge-list">
                  ${student.skillsTeach.map((s) => `<span class="badge badge-blue">${escapeHtml(s)}</span>`).join("")}
                </div>
              </div>
              <div class="detail-line">
                <span class="detail-key">Skills wanted</span>
                <div class="badge-list">
                  ${student.skillsLearn.map((s) => `<span class="badge badge-grey">${escapeHtml(s)}</span>`).join("")}
                </div>
              </div>
              <div class="meta-inline" style="padding-top: 4px;">
                <span>${escapeHtml(student.availability.join(", "))}</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="tabular-nums">${student.rating.toFixed(1)} rating</span>
              </div>
            </div>

            <div class="student-card-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="view-profile" data-student-id="${escapeHtml(student.id)}">
                View Profile
              </button>
              <button type="button" class="btn btn-primary btn-sm" data-action="open-request" data-student-id="${escapeHtml(student.id)}">
                Send Request
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Explore Students</h1>
        <p class="page-subtitle">Search peers by skill, filter by category or exchange direction, and sort by compatibility.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-route="matches">Smart Matches</button>
      </div>
    </div>

    <div class="filter-toolbar" role="search">
      <div class="search-input-wrap">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          type="search"
          id="explore-search"
          class="form-control"
          placeholder="Search by name or skill..."
          value="${escapeHtml(filters.search)}"
          aria-label="Search students by name or skill"
        />
      </div>

      <select id="explore-offered" class="form-control" aria-label="Filter by skill offered">
        <option value="">All skills offered</option>
        ${skillOptionsHtml}
      </select>

      <select id="explore-wanted" class="form-control" aria-label="Filter by skill wanted">
        <option value="">All skills wanted</option>
        ${wantedOptionsHtml}
      </select>

      <select id="explore-category" class="form-control" aria-label="Filter by category">
        <option value="">All categories</option>
        ${categoryOptionsHtml}
      </select>

      <select id="explore-sort" class="form-control" aria-label="Sort students">
        <option value="compatibility" ${filters.sort === "compatibility" ? "selected" : ""}>Sort: Compatibility</option>
        <option value="rating" ${filters.sort === "rating" ? "selected" : ""}>Sort: Highest Rating</option>
        <option value="exchanges" ${filters.sort === "exchanges" ? "selected" : ""}>Sort: Most Exchanges</option>
        <option value="name" ${filters.sort === "name" ? "selected" : ""}>Sort: Name (A–Z)</option>
      </select>
    </div>

    <div class="filter-summary-bar">
      <span class="tabular-nums">Showing ${results.length} of ${state.students.length - 1} students</span>
      ${
        filters.search || filters.offered || filters.wanted || filters.category
          ? `<button type="button" class="btn btn-ghost btn-sm" id="clear-explore-filters">Clear filters</button>`
          : ""
      }
    </div>

    ${
      results.length === 0
        ? createEmptyState(
            "No matching students found",
            "Try clearing one of the active filters or searching for a broader skill like C++, Design, or Python."
          )
        : `<div class="students-grid">${cardsHtml}</div>`
    }
  `;
}

/**
 * Renders the Smart Skill Matching view ranked by the 80/20 formula.
 */
export function renderMatchesView(state, currentUser, filterType = "all") {
  const ranked = getRankedMatches(currentUser, state.students);
  const filtered = ranked.filter((item) => {
    if (filterType === "mutual") return item.isMutual;
    if (filterType === "one-way") return item.isOneWay;
    return true;
  });

  const mutualCount = ranked.filter((item) => item.isMutual).length;
  const oneWayCount = ranked.filter((item) => item.isOneWay).length;

  const cardsHtml = filtered
    .map((item) => {
      const { candidate } = item;
      const isHighMatch = item.totalScore >= 80;
      const matchBadgeClass = item.isMutual ? "badge-green" : item.isOneWay ? "badge-blue" : "badge-grey";

      return `
        <article class="match-card">
          <div class="match-student">
            ${renderAvatar(candidate, "lg")}
            <div style="min-width: 0;">
              <div class="match-score-large ${isHighMatch ? "is-high" : ""}">${item.totalScore}%</div>
              <span class="badge ${matchBadgeClass}" style="margin-top: 6px;">${escapeHtml(item.matchType)}</span>
              <h3 class="student-name" style="margin-top: 8px;">${escapeHtml(candidate.name)}</h3>
              <p class="student-course">${escapeHtml(candidate.year)} · ${escapeHtml(candidate.learningMode)}</p>
            </div>
          </div>

          <div class="match-breakdown">
            <div class="match-directions">
              <div class="detail-line">
                <span class="detail-key">You can teach them (+${item.teachScore} pts)</span>
                <div class="badge-list">
                  ${
                    item.youCanTeachThem.length
                      ? item.youCanTeachThem.map((s) => `<span class="badge badge-blue">${escapeHtml(s)}</span>`).join("")
                      : `<span class="badge badge-grey">No direct overlap</span>`
                  }
                </div>
              </div>
              <div class="detail-line">
                <span class="detail-key">They can teach you (+${item.learnScore} pts)</span>
                <div class="badge-list">
                  ${
                    item.theyCanTeachYou.length
                      ? item.theyCanTeachYou.map((s) => `<span class="badge badge-green">${escapeHtml(s)}</span>`).join("")
                      : `<span class="badge badge-grey">No direct overlap</span>`
                  }
                </div>
              </div>
            </div>

            <div class="match-bar-row">
              <div class="progress-track" style="flex: 1;">
                <div class="progress-fill ${isHighMatch ? "is-success" : ""}" style="width: ${item.totalScore}%;"></div>
              </div>
              <span class="tabular-nums">Skills ${item.skillScore}/80 · Time ${item.availabilityScore}/20</span>
            </div>

            <p class="match-explanation">${escapeHtml(item.explanation)}</p>
          </div>

          <div class="match-actions">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-request" data-student-id="${escapeHtml(candidate.id)}">
              Send Request
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="view-match-detail" data-student-id="${escapeHtml(candidate.id)}">
              View Match
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Find Matches</h1>
        <p class="page-subtitle">Rule-based compatibility scores calculated directly from your listed skills and availability.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="open-edit-profile">Update My Skills</button>
      </div>
    </div>

    <div class="formula-banner">
      <div class="formula-equation">
        <strong>Compatibility Formula:</strong>
        <span>Mutual Skill Overlap <span class="tabular-nums">(80 pts)</span></span>
        <span aria-hidden="true">+</span>
        <span>Shared Availability <span class="tabular-nums">(20 pts)</span></span>
        <span aria-hidden="true">=</span>
        <span>Total Score <span class="tabular-nums">(100 pts)</span></span>
      </div>
      <span class="meta-inline">Comparing against <strong>${escapeHtml(currentUser.name)}</strong></span>
    </div>

    <div class="segmented-tabs" role="tablist" aria-label="Filter matches">
      <button type="button" class="tab-btn ${filterType === "all" ? "is-active" : ""}" data-action="match-filter" data-filter="all">
        All Matches (${ranked.length})
      </button>
      <button type="button" class="tab-btn ${filterType === "mutual" ? "is-active" : ""}" data-action="match-filter" data-filter="mutual">
        Mutual Exchanges (${mutualCount})
      </button>
      <button type="button" class="tab-btn ${filterType === "one-way" ? "is-active" : ""}" data-action="match-filter" data-filter="one-way">
        One-Way (${oneWayCount})
      </button>
    </div>

    ${
      filtered.length === 0
        ? createEmptyState(
            "No matches in this filter yet",
            "Try updating the skills you can teach or want to learn on your profile to unlock stronger mutual exchanges.",
            "Edit My Profile",
            "profile"
          )
        : `<div class="matches-list">${cardsHtml}</div>`
    }
  `;
}

/**
 * Opens a transparent breakdown modal for a single match score.
 */
export function openMatchDetailModal(currentUser, candidate) {
  const m = calculateMatch(currentUser, candidate);
  openModal(
    `Match Breakdown: ${candidate.name}`,
    `
      <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 18px;">
        ${renderAvatar(candidate, "lg")}
        <div>
          <div class="match-score-large">${m.totalScore}%</div>
          <p class="meta-inline" style="margin-top: 4px;">
            <span>${escapeHtml(m.matchType)}</span>
            <span class="meta-sep">·</span>
            <span>${escapeHtml(candidate.course)}</span>
          </p>
        </div>
      </div>

      <p style="font-size: 0.92rem; color: var(--color-text-secondary); line-height: 1.6; margin-bottom: 18px;">
        ${escapeHtml(m.explanation)}
      </p>

      <div class="table-wrapper" style="margin-bottom: 18px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Component</th>
              <th>Details</th>
              <th class="text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>You teach them</td>
              <td>${escapeHtml(m.youCanTeachThem.length ? m.youCanTeachThem.join(", ") : "None")}</td>
              <td class="text-right tabular-nums">${m.teachScore} / 40</td>
            </tr>
            <tr>
              <td>They teach you</td>
              <td>${escapeHtml(m.theyCanTeachYou.length ? m.theyCanTeachYou.join(", ") : "None")}</td>
              <td class="text-right tabular-nums">${m.learnScore} / 40</td>
            </tr>
            <tr>
              <td>Shared availability</td>
              <td>${escapeHtml(m.sharedAvailability.length ? m.sharedAvailability.join(", ") : "None")}</td>
              <td class="text-right tabular-nums">${m.availabilityScore} / 20</td>
            </tr>
            <tr>
              <td><strong>Total compatibility</strong></td>
              <td>Deterministic rule-based calculation</td>
              <td class="text-right tabular-nums"><strong>${m.totalScore} / 100</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-action="view-profile" data-student-id="${escapeHtml(candidate.id)}">View Full Profile</button>
        <button type="button" class="btn btn-primary" data-action="open-request" data-student-id="${escapeHtml(candidate.id)}">Send Exchange Request</button>
      </div>
    `
  );
}

/**
 * Renders either the current user's profile or any peer's detailed profile.
 */
export function renderProfileView(state, currentUser, studentId) {
  const student = state.students.find((s) => s.id === studentId) || currentUser;
  const isMe = student.id === currentUser.id;
  const match = isMe ? null : calculateMatch(currentUser, student);
  const completion = calculateProfileCompletion(student);
  const categories = [...new Set([...student.skillsTeach, ...student.skillsLearn].map(getCategoryForSkill))];
  const badges = evaluateBadges(student).filter((b) => b.earned);

  const reviewsHtml =
    (student.reviews || []).length === 0
      ? `<p style="font-size: 0.875rem; color: var(--color-text-muted);">No peer reviews recorded yet.</p>`
      : student.reviews
          .map(
            (review) => `
              <div class="review-item">
                <div class="review-head">
                  <strong>${escapeHtml(review.fromName)}</strong>
                  <span class="meta-inline tabular-nums">${Number(review.rating).toFixed(1)} / 5 · ${escapeHtml(formatShortDate(review.date))}</span>
                </div>
                <p class="review-body">${escapeHtml(review.comment)}</p>
              </div>
            `
          )
          .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">${isMe ? "My Profile" : escapeHtml(student.name)}</h1>
        <p class="page-subtitle">${isMe ? "Manage your teaching strengths, learning goals, and schedule." : "Detailed student profile and exchange history."}</p>
      </div>
      <div class="page-actions">
        ${
          isMe
            ? `<button type="button" class="btn btn-primary" data-action="open-edit-profile">Edit Profile</button>`
            : `
              <button type="button" class="btn btn-secondary" data-route="explore">Back to Explore</button>
              <button type="button" class="btn btn-primary" data-action="open-request" data-student-id="${escapeHtml(student.id)}">Send Request</button>
            `
        }
      </div>
    </div>

    <div class="profile-layout">
      <div class="dashboard-stack">
        <div class="panel">
          <div class="profile-hero-card">
            ${renderAvatar(student, "xl")}
            <div style="flex: 1; min-width: 0;">
              <div class="name-with-badge">
                <h2 class="profile-hero-name">${escapeHtml(student.name)}</h2>
                ${student.isMentor ? `<span class="badge badge-blue">${escapeHtml(student.roleLabel || "Mentor")}</span>` : ""}
              </div>
              <p class="meta-inline">
                <span>${escapeHtml(student.course)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHtml(student.year)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHtml(student.learningMode)}</span>
              </p>
              <p class="profile-hero-bio">${escapeHtml(student.bio)}</p>
            </div>
          </div>

          <div class="skill-summary-rows">
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills offered to teach</div>
              <div class="badge-list">
                ${
                  student.skillsTeach.length
                    ? student.skillsTeach.map((s) => `<span class="badge badge-blue">${escapeHtml(s)}</span>`).join("")
                    : `<span class="badge badge-grey">None listed yet</span>`
                }
              </div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skills wanted to learn</div>
              <div class="badge-list">
                ${
                  student.skillsLearn.length
                    ? student.skillsLearn.map((s) => `<span class="badge badge-grey">${escapeHtml(s)}</span>`).join("")
                    : `<span class="badge badge-grey">None listed yet</span>`
                }
              </div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Skill categories</div>
              <div class="badge-list">
                ${(categories.length ? categories : ["General"]).map((c) => `<span class="badge badge-grey">${escapeHtml(c)}</span>`).join("")}
              </div>
            </div>
            <div class="skill-summary-row">
              <div class="skill-summary-label">Preferred availability</div>
              <div class="badge-list">
                ${
                  student.availability.length
                    ? student.availability.map((a) => `<span class="badge badge-green">${escapeHtml(a)}</span>`).join("")
                    : `<span class="badge badge-grey">Not specified</span>`
                }
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Ratings and reviews</h2>
            <span class="tabular-nums" style="font-size: 0.875rem; font-weight: 600; color: var(--color-text);">
              ${student.rating.toFixed(1)} avg (${(student.reviews || []).length})
            </span>
          </div>
          ${reviewsHtml}
        </div>
      </div>

      <div class="dashboard-stack">
        ${
          match
            ? `
              <div class="panel">
                <div class="panel-header">
                  <h2 class="panel-title">Compatibility with you</h2>
                  <span class="badge ${match.totalScore >= 80 ? "badge-green" : "badge-blue"} tabular-nums" style="font-size: 0.9rem; padding: 4px 10px;">${match.totalScore}% match</span>
                </div>
                <div class="progress-track" style="margin-bottom: 12px;">
                  <div class="progress-fill ${match.totalScore >= 80 ? "is-success" : ""}" style="width: ${match.totalScore}%;"></div>
                </div>
                <p style="font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.55;">
                  ${escapeHtml(match.explanation)}
                </p>
              </div>
            `
            : `
              <div class="panel">
                <div class="panel-header">
                  <h2 class="panel-title">Profile completion</h2>
                  <span class="tabular-nums" style="font-weight: 600; color: var(--color-primary);">${completion}%</span>
                </div>
                <div class="progress-track" style="margin-bottom: 10px;">
                  <div class="progress-fill ${completion === 100 ? "is-success" : ""}" style="width: ${completion}%;"></div>
                </div>
                <p style="font-size: 0.84rem; color: var(--color-text-secondary);">
                  A complete profile improves your match accuracy across the campus directory.
                </p>
              </div>
            `
        }

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Exchange metrics</h2>
          </div>
          <div class="list-rows">
            <div class="list-row">
              <span class="list-row-meta">Completed exchanges</span>
              <strong class="tabular-nums">${student.completedExchanges}</strong>
            </div>
            <div class="list-row">
              <span class="list-row-meta">Sessions taught</span>
              <strong class="tabular-nums">${student.sessionsTaught}</strong>
            </div>
            <div class="list-row">
              <span class="list-row-meta">Sessions learned</span>
              <strong class="tabular-nums">${student.sessionsLearned}</strong>
            </div>
            <div class="list-row">
              <span class="list-row-meta">SkillSwap credits</span>
              <strong class="tabular-nums">${student.credits}</strong>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Earned badges</h2>
            <span class="tabular-nums" style="font-size: 0.8rem; color: var(--color-text-muted);">${badges.length} unlocked</span>
          </div>
          ${
            badges.length === 0
              ? `<p style="font-size: 0.85rem; color: var(--color-text-muted);">No badges earned yet. Complete your first session to unlock one.</p>`
              : `<div class="list-rows">${badges
                  .map(
                    (b) => `
                      <div class="list-row">
                        <div class="list-row-text">
                          <div class="list-row-title">${escapeHtml(b.title)}</div>
                          <div class="list-row-meta">${escapeHtml(b.description)}</div>
                        </div>
                      </div>
                    `
                  )
                  .join("")}</div>`
          }
        </div>
      </div>
    </div>
  `;
}

/**
 * Opens the interactive Edit Profile modal with validation and selectable
 * skill chips (plus custom skill creation).
 */
export function openEditProfileModal(currentUser, onSave) {
  let selectedTeach = [...currentUser.skillsTeach];
  let selectedLearn = [...currentUser.skillsLearn];
  let selectedAvailability = [...currentUser.availability];

  const renderChipList = (containerId, options, selectedArray) => {
    const uniqueOptions = [...new Set([...options, ...selectedArray])];
    return `
      <div class="chip-selector" id="${containerId}">
        ${uniqueOptions
          .map(
            (item) => `
              <button
                type="button"
                class="skill-chip-btn ${selectedArray.includes(item) ? "is-selected" : ""}"
                data-chip-value="${escapeHtml(item)}"
              >
                ${escapeHtml(item)}
              </button>
            `
          )
          .join("")}
      </div>
    `;
  };

  openModal(
    "Edit My Profile",
    `
      <form id="edit-profile-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="ep-name">Full name</label>
            <input type="text" id="ep-name" class="form-control" value="${escapeHtml(currentUser.name)}" />
            <span class="form-error" id="ep-name-error" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="ep-year">Year of study</label>
            <select id="ep-year" class="form-control">
              ${["1st Year", "2nd Year", "3rd Year", "4th Year"]
                .map((y) => `<option value="${y}" ${currentUser.year === y ? "selected" : ""}>${y}</option>`)
                .join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="ep-course">Course / Department</label>
            <input type="text" id="ep-course" class="form-control" value="${escapeHtml(currentUser.course)}" />
            <span class="form-error" id="ep-course-error" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="ep-mode">Preferred learning mode</label>
            <select id="ep-mode" class="form-control">
              ${LEARNING_MODES.map(
                (mode) => `<option value="${escapeHtml(mode)}" ${currentUser.learningMode === mode ? "selected" : ""}>${escapeHtml(mode)}</option>`
              ).join("")}
            </select>
          </div>

          <div class="form-group full-width">
            <label class="form-label" for="ep-bio">Short bio</label>
            <textarea id="ep-bio" class="form-control">${escapeHtml(currentUser.bio)}</textarea>
            <span class="form-error" id="ep-bio-error" hidden></span>
          </div>

          <div class="form-group full-width">
            <label class="form-label">Skills I can teach</label>
            ${renderChipList("ep-teach-chips", ALL_SKILLS, selectedTeach)}
            <div class="custom-skill-row">
              <input type="text" id="ep-custom-teach" class="form-control" placeholder="Add another teaching skill..." />
              <button type="button" class="btn btn-secondary btn-sm" id="ep-add-teach">Add</button>
            </div>
            <span class="form-error" id="ep-teach-error" hidden></span>
          </div>

          <div class="form-group full-width">
            <label class="form-label">Skills I want to learn</label>
            ${renderChipList("ep-learn-chips", ALL_SKILLS, selectedLearn)}
            <div class="custom-skill-row">
              <input type="text" id="ep-custom-learn" class="form-control" placeholder="Add another learning skill..." />
              <button type="button" class="btn btn-secondary btn-sm" id="ep-add-learn">Add</button>
            </div>
            <span class="form-error" id="ep-learn-error" hidden></span>
          </div>

          <div class="form-group full-width">
            <label class="form-label">Availability</label>
            ${renderChipList("ep-avail-chips", AVAILABILITY_OPTIONS, selectedAvailability)}
            <span class="form-error" id="ep-avail-error" hidden></span>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    `
  );

  // Wire interactive chip toggle helper
  const wireChips = (containerId, arrayRef) => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-chip-value]");
      if (!btn) return;
      const value = btn.dataset.chipValue;
      const idx = arrayRef.indexOf(value);
      if (idx >= 0) {
        arrayRef.splice(idx, 1);
        btn.classList.remove("is-selected");
      } else {
        arrayRef.push(value);
        btn.classList.add("is-selected");
      }
    });
  };

  wireChips("ep-teach-chips", selectedTeach);
  wireChips("ep-learn-chips", selectedLearn);
  wireChips("ep-avail-chips", selectedAvailability);

  // Allow adding custom skills dynamically via DOM manipulation
  const wireCustomAdd = (inputId, btnId, containerId, arrayRef) => {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    const container = document.getElementById(containerId);
    if (!input || !btn || !container) return;

    const addValue = () => {
      const value = input.value.trim();
      if (value.length < 2) return;
      if (!arrayRef.some((s) => s.toLowerCase() === value.toLowerCase())) {
        arrayRef.push(value);
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "skill-chip-btn is-selected";
        chip.dataset.chipValue = value;
        chip.textContent = value;
        container.appendChild(chip);
      }
      input.value = "";
    };

    btn.addEventListener("click", addValue);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addValue();
      }
    });
  };

  wireCustomAdd("ep-custom-teach", "ep-add-teach", "ep-teach-chips", selectedTeach);
  wireCustomAdd("ep-custom-learn", "ep-add-learn", "ep-learn-chips", selectedLearn);

  // Validate and submit form
  const form = document.getElementById("edit-profile-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = document.getElementById("ep-name").value.trim();
    const course = document.getElementById("ep-course").value.trim();
    const year = document.getElementById("ep-year").value;
    const mode = document.getElementById("ep-mode").value;
    const bio = document.getElementById("ep-bio").value.trim();

    const setError = (id, msg) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = msg;
      el.hidden = !msg;
    };

    let hasError = false;
    if (name.length < 2) {
      setError("ep-name-error", "Please enter a name of at least 2 characters.");
      hasError = true;
    } else setError("ep-name-error", "");

    if (course.length < 2) {
      setError("ep-course-error", "Please enter your course or department.");
      hasError = true;
    } else setError("ep-course-error", "");

    if (bio.length < 15) {
      setError("ep-bio-error", "Write a short bio (at least 15 characters).");
      hasError = true;
    } else setError("ep-bio-error", "");

    if (selectedTeach.length === 0) {
      setError("ep-teach-error", "Select at least one skill you can teach.");
      hasError = true;
    } else setError("ep-teach-error", "");

    if (selectedLearn.length === 0) {
      setError("ep-learn-error", "Select at least one skill you want to learn.");
      hasError = true;
    } else setError("ep-learn-error", "");

    if (selectedAvailability.length === 0) {
      setError("ep-avail-error", "Select at least one preferred availability slot.");
      hasError = true;
    } else setError("ep-avail-error", "");

    if (hasError) return;

    closeModal();
    onSave({
      name,
      course,
      year,
      learningMode: mode,
      bio,
      skillsTeach: selectedTeach,
      skillsLearn: selectedLearn,
      availability: selectedAvailability
    });
    showToast("Profile saved and match scores recalculated.", "success");
  });
}

/**
 * Renders the Skill Passport achievement view.
 */
export function renderPassportView(currentUser) {
  const badges = evaluateBadges(currentUser);
  const earnedCount = badges.filter((b) => b.earned).length;

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Skill Passport</h1>
        <p class="page-subtitle">Achievements unlocked automatically from your real sessions, credits, and peer reviews.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-route="sessions">View Sessions</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Skills taught</span>
        <span class="kpi-value">${currentUser.sessionsTaught}</span>
        <span class="kpi-sub">Completed sessions</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Skills learned</span>
        <span class="kpi-value">${currentUser.sessionsLearned}</span>
        <span class="kpi-sub">Completed sessions</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total earned</span>
        <span class="kpi-value">${currentUser.totalCreditsEarned}</span>
        <span class="kpi-sub">Lifetime credits</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Average rating</span>
        <span class="kpi-value">${currentUser.rating.toFixed(1)}</span>
        <span class="kpi-sub">${earnedCount} / ${badges.length} badges earned</span>
      </div>
    </div>

    <div class="panel-header" style="margin-bottom: 14px;">
      <h2 class="panel-title">Achievement badges</h2>
      <span class="meta-inline tabular-nums">${earnedCount} of ${badges.length} unlocked</span>
    </div>

    <div class="badges-grid">
      ${badges
        .map(
          (badge) => `
            <article class="badge-card ${badge.earned ? "" : "is-locked"}">
              <span class="badge ${badge.earned ? "badge-green" : "badge-grey"}">
                ${badge.earned ? "Earned" : "Locked"}
              </span>
              <h3 class="badge-title">${escapeHtml(badge.title)}</h3>
              <p class="badge-desc">${escapeHtml(badge.description)}</p>
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

/**
 * Renders the top 10 community leaderboard sorted by real student metrics.
 */
export function renderLeaderboardView(state, currentUser) {
  const ranked = [...state.students]
    .sort((a, b) => {
      if (b.sessionsTaught !== a.sessionsTaught) return b.sessionsTaught - a.sessionsTaught;
      if (b.totalCreditsEarned !== a.totalCreditsEarned) return b.totalCreditsEarned - a.totalCreditsEarned;
      return b.completedExchanges - a.completedExchanges;
    })
    .slice(0, 10);

  const podium = ranked.slice(0, 3);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Community Leaderboard</h1>
        <p class="page-subtitle">Top 10 students ranked by completed teaching sessions and lifetime credits earned.</p>
      </div>
    </div>

    <div class="podium-grid">
      ${podium
        .map(
          (student, index) => `
            <article class="podium-card ${index === 0 ? "is-first" : ""}">
              <span class="badge ${index === 0 ? "badge-blue" : "badge-grey"} tabular-nums">Rank #${index + 1}</span>
              <div class="list-row-main">
                ${renderAvatar(student, "md")}
                <div class="list-row-text">
                  <div class="list-row-title">${escapeHtml(student.name)} ${student.id === currentUser.id ? "(You)" : ""}</div>
                  <div class="list-row-meta">${escapeHtml(student.course)}</div>
                </div>
              </div>
              <div class="podium-metrics">
                <div>
                  <div class="detail-key">Taught</div>
                  <strong class="tabular-nums">${student.sessionsTaught} sessions</strong>
                </div>
                <div>
                  <div class="detail-key">Credits earned</div>
                  <strong class="tabular-nums">${student.totalCreditsEarned}</strong>
                </div>
              </div>
            </article>
          `
        )
        .join("")}
    </div>

    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Student</th>
            <th>Course</th>
            <th class="text-right">Taught</th>
            <th class="text-right">Exchanges</th>
            <th class="text-right">Credits Earned</th>
            <th class="text-right">Rating</th>
          </tr>
        </thead>
        <tbody>
          ${ranked
            .map(
              (student, index) => `
                <tr>
                  <td class="tabular-nums"><strong>#${index + 1}</strong></td>
                  <td>
                    <div class="list-row-main">
                      ${renderAvatar(student, "sm")}
                      <button type="button" class="footer-link" style="font-weight: 600; color: var(--color-text);" data-action="view-profile" data-student-id="${escapeHtml(student.id)}">
                        ${escapeHtml(student.name)}${student.id === currentUser.id ? " (You)" : ""}
                      </button>
                    </div>
                  </td>
                  <td style="color: var(--color-text-secondary);">${escapeHtml(student.course)}</td>
                  <td class="text-right tabular-nums">${student.sessionsTaught}</td>
                  <td class="text-right tabular-nums">${student.completedExchanges}</td>
                  <td class="text-right tabular-nums">${student.totalCreditsEarned}</td>
                  <td class="text-right tabular-nums">${student.rating.toFixed(1)}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}
