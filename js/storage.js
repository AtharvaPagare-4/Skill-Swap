/**
 * storage.js
 * ----------
 * Handles saving and loading the entire SkillSwap state inside browser
 * LocalStorage so changes survive page refreshes without any backend server.
 */

import { createInitialState } from "./data.js";

const STORAGE_KEY = "skillswap_app_state_v1";

/**
 * Loads persisted state from LocalStorage.
 * If nothing is stored yet or the JSON is corrupted, safely initializes fresh
 * demo data and saves it immediately.
 */
export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }

    const parsed = JSON.parse(raw);

    // Refresh legacy v1 demo data (previously seeded with stu-atharva)
    // so returning browsers immediately display Shubham Sir's profile.
    if (
      !parsed ||
      parsed.version !== 2 ||
      parsed.currentUserId === "stu-atharva" ||
      !Array.isArray(parsed.students) ||
      !parsed.currentUserId ||
      !Array.isArray(parsed.requests) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.transactions)
    ) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }

    // Normalize legacy root-relative image paths cached from older builds
    // so avatars also resolve correctly on GitHub Pages subpaths.
    parsed.students.forEach((student) => {
      if (typeof student.avatar === "string" && student.avatar.startsWith("/src/assets/")) {
        student.avatar = `.${student.avatar}`;
      }
    });

    return parsed;
  } catch (error) {
    console.warn("SkillSwap: Failed to read LocalStorage, loading defaults.", error);
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
}

/**
 * Serializes and writes the updated application state to LocalStorage.
 */
export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("SkillSwap: Unable to save to LocalStorage.", error);
  }
}

/**
 * Restores all demo profiles, requests, sessions, credits, and notifications
 * back to the clean initial dataset.
 */
export function resetState() {
  const fresh = createInitialState();
  saveState(fresh);
  return fresh;
}

/**
 * Returns the approximate LocalStorage footprint in kilobytes for the
 * Settings page so students can inspect persistence clearly during a viva.
 */
export function getStorageInfo() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || "";
    const bytes = new Blob([raw]).size;
    return {
      key: STORAGE_KEY,
      sizeKb: (bytes / 1024).toFixed(1)
    };
  } catch {
    return {
      key: STORAGE_KEY,
      sizeKb: "0.0"
    };
  }
}
