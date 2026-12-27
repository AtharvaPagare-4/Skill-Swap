/**
 * credits.js
 * ----------
 * Manages SkillSwap virtual credits, transaction history, badge unlocking,
 * and the Credits page renderer.
 *
 * Rules:
 *   - Every student starts with 50 credits.
 *   - Completing a teaching session earns +10 credits.
 *   - Sending a learning exchange request costs -5 credits.
 *   - Students cannot spend more credits than they currently possess.
 */

import { BADGE_DEFINITIONS } from "./data.js";
import { escapeHtml, formatShortDate, getTodayISO, createEmptyState } from "./ui.js";

export const CREDIT_RULES = {
  STARTING_BALANCE: 50,
  TEACH_SESSION_REWARD: 10,
  REQUEST_LEARNING_COST: 5
};

/**
 * Returns true if the student has enough balance to spend `amount`.
 */
export function canAfford(student, amount) {
  return student.credits >= amount;
}

/**
 * Adjusts a student's credit balance and appends a record to the transaction
 * history ledger. Returns false if a debit would cause a negative balance.
 */
export function recordCreditTransaction(state, userId, amount, description, type) {
  const student = state.students.find((s) => s.id === userId);
  if (!student) return false;

  if (amount < 0 && student.credits + amount < 0) {
    return false;
  }

  student.credits += amount;
  if (amount > 0) {
    student.totalCreditsEarned = (student.totalCreditsEarned || 0) + amount;
  }

  state.transactions.unshift({
    id: `txn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    type: type || (amount >= 0 ? "earned" : "spent"),
    amount,
    description,
    date: getTodayISO()
  });

  return true;
}

/**
 * Evaluates all achievement badges for a student strictly from real data.
 */
export function evaluateBadges(student) {
  const metrics = {
    completedExchanges: student.completedExchanges || 0,
    sessionsTaught: student.sessionsTaught || 0,
    sessionsLearned: student.sessionsLearned || 0,
    totalCreditsEarned: student.totalCreditsEarned || student.credits || 0,
    rating: student.rating || 0,
    reviewCount: (student.reviews || []).length
  };

  return BADGE_DEFINITIONS.map((badge) => ({
    ...badge,
    earned: Boolean(badge.check(metrics))
  }));
}

/**
 * Renders the Credits ledger page.
 */
export function renderCreditsView(state, currentUser) {
  const myTransactions = state.transactions.filter((txn) => txn.userId === currentUser.id);
  const totalEarned = myTransactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);
  const totalSpent = myTransactions
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  const rowsHtml =
    myTransactions.length === 0
      ? ""
      : myTransactions
          .map((txn) => {
            const isPositive = txn.amount >= 0;
            const typeBadgeClass =
              txn.type === "bonus" ? "badge-blue" : isPositive ? "badge-green" : "badge-grey";
            const typeLabel =
              txn.type === "bonus" ? "Bonus" : isPositive ? "Earned" : "Spent";
            return `
              <tr>
                <td class="tabular-nums">${escapeHtml(formatShortDate(txn.date))}</td>
                <td>${escapeHtml(txn.description)}</td>
                <td><span class="badge ${typeBadgeClass}">${escapeHtml(typeLabel)}</span></td>
                <td class="text-right tabular-nums ${isPositive ? "amount-positive" : "amount-negative"}">
                  ${isPositive ? "+" : ""}${txn.amount} credits
                </td>
              </tr>
            `;
          })
          .join("");

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">SkillSwap Credits</h1>
        <p class="page-subtitle">Virtual contribution points earned by teaching peers and spent when requesting sessions.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" data-route="sessions">View My Sessions</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Available balance</span>
        <span class="kpi-value">${currentUser.credits}</span>
        <span class="kpi-sub">Virtual credits only</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total earned</span>
        <span class="kpi-value">+${totalEarned}</span>
        <span class="kpi-sub">Includes starting bonus</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total spent</span>
        <span class="kpi-value">${totalSpent}</span>
        <span class="kpi-sub">On learning requests</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Reward per teach</span>
        <span class="kpi-value">+${CREDIT_RULES.TEACH_SESSION_REWARD}</span>
        <span class="kpi-sub">Request cost: ${CREDIT_RULES.REQUEST_LEARNING_COST} credits</span>
      </div>
    </div>

    <div class="panel" style="margin-bottom: 20px;">
      <div class="panel-header">
        <h2 class="panel-title">How credits work</h2>
      </div>
      <div class="meta-inline" style="font-size: 0.9rem; color: var(--color-text-secondary);">
        <span>Every student starts with <strong>50 credits</strong></span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span>Completing a teaching session earns <strong>+10 credits</strong></span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span>Sending a learning request costs <strong>5 credits</strong></span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span>Overdrafts are blocked automatically</span>
      </div>
    </div>

    ${
      myTransactions.length === 0
        ? createEmptyState(
            "No transactions yet",
            "When you send exchange requests or complete teaching sessions, every credit movement will appear here.",
            "Explore Students",
            "explore"
          )
        : `
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th class="text-right">Amount</th>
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
