/**
 * matching.js
 * -----------
 * Transparent, rule-based skill matching algorithm.
 * No external API or AI model is used — every score is calculated strictly
 * from the real arrays stored on each student profile.
 *
 * Scoring Formula (Total: 100 points):
 *   1. Mutual skill compatibility  → up to 80 points
 *      - You can teach what they want to learn  → up to 40 points
 *      - They can teach what you want to learn  → up to 40 points
 *        (Each matched direction gets 30 base pts + 5 pts per extra overlap,
 *         capped at 40 pts per direction so 1 strong mutual swap feels fair.)
 *   2. Availability compatibility  → up to 20 points
 *      - Shared preferred time slots compared against the smaller set.
 */

function normalizeSkill(skill) {
  return String(skill || "").trim().toLowerCase();
}

/**
 * Returns items from sourceList that also exist in targetList (case-insensitive).
 */
function findOverlap(sourceList, targetList) {
  const targetSet = new Set((targetList || []).map(normalizeSkill));
  return (sourceList || []).filter((item) => targetSet.has(normalizeSkill(item)));
}

/**
 * Calculates the full compatibility breakdown between two students.
 */
export function calculateMatch(currentUser, candidate) {
  // Direction A: What YOU can teach that THEY want to learn
  const youCanTeachThem = findOverlap(currentUser.skillsTeach, candidate.skillsLearn);

  // Direction B: What THEY can teach that YOU want to learn
  const theyCanTeachYou = findOverlap(candidate.skillsTeach, currentUser.skillsLearn);

  // Shared availability windows
  const sharedAvailability = findOverlap(currentUser.availability, candidate.availability);

  // Score Direction A (0 to 40 pts)
  let teachScore = 0;
  if (youCanTeachThem.length > 0) {
    teachScore = Math.min(40, 30 + (youCanTeachThem.length - 1) * 5);
  }

  // Score Direction B (0 to 40 pts)
  let learnScore = 0;
  if (theyCanTeachYou.length > 0) {
    learnScore = Math.min(40, 30 + (theyCanTeachYou.length - 1) * 5);
  }

  const skillScore = teachScore + learnScore; // max 80

  // Availability score (0 to 20 pts)
  let availabilityScore = 0;
  const maxPossibleSlots = Math.min(
    Math.max(currentUser.availability.length, 1),
    Math.max(candidate.availability.length, 1)
  );
  if (sharedAvailability.length > 0) {
    availabilityScore = Math.round((sharedAvailability.length / maxPossibleSlots) * 20);
  }

  const totalScore = Math.min(100, skillScore + availabilityScore);

  // Categorize the exchange type cleanly
  const isMutual = youCanTeachThem.length > 0 && theyCanTeachYou.length > 0;
  const isOneWay = !isMutual && (youCanTeachThem.length > 0 || theyCanTeachYou.length > 0);

  let matchType = "Exploratory Match";
  if (isMutual) {
    matchType = "Mutual Exchange";
  } else if (isOneWay) {
    matchType = "One-Way Match";
  }

  // Build a plain-English explanation showing exactly why they matched
  const reasons = [];
  if (isMutual) {
    reasons.push(
      `Mutual fit: you can teach ${youCanTeachThem.join(", ")} and learn ${theyCanTeachYou.join(", ")} in return.`
    );
  } else if (theyCanTeachYou.length > 0) {
    reasons.push(`One-way fit: ${candidate.name} can teach ${theyCanTeachYou.join(", ")} that you want to learn.`);
  } else if (youCanTeachThem.length > 0) {
    reasons.push(`One-way fit: you can teach ${youCanTeachThem.join(", ")} that ${candidate.name} wants to learn.`);
  } else {
    reasons.push("No direct skill overlap yet, though you can still propose a custom exchange.");
  }

  if (sharedAvailability.length > 0) {
    reasons.push(`Shared availability: ${sharedAvailability.join(" and ")}.`);
  } else {
    reasons.push("No overlapping time slots listed — coordinate a custom time if you connect.");
  }

  return {
    candidate,
    totalScore,
    skillScore,
    teachScore,
    learnScore,
    availabilityScore,
    youCanTeachThem,
    theyCanTeachYou,
    sharedAvailability,
    isMutual,
    isOneWay,
    matchType,
    explanation: reasons.join(" ")
  };
}

/**
 * Ranks all other students against the current user from highest score to lowest.
 */
export function getRankedMatches(currentUser, allStudents) {
  return allStudents
    .filter((student) => student.id !== currentUser.id)
    .map((candidate) => calculateMatch(currentUser, candidate))
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.isMutual !== a.isMutual) return Number(b.isMutual) - Number(a.isMutual);
      return b.candidate.rating - a.candidate.rating;
    });
}
