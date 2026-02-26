import "./content.css";
import type { CommentSuggestion, MessageResponse, GenerateResponse, UsageData } from "../shared/types";
import { DAILY_LIMIT } from "../shared/types";

// ── State ─────────────────────────────────────────────────────────────────────

let currentCommentBox: HTMLElement | null = null;
let floatingBtn: HTMLButtonElement | null = null;
let modalRoot: HTMLDivElement | null = null;
let buttonDebounce: ReturnType<typeof setTimeout> | null = null;

// ── Utilities ─────────────────────────────────────────────────────────────────

function extractPostContent(commentBox: HTMLElement): string {
  // ── 1. Find the post container by walking up the DOM ─────────────────────
  const postContainer =
    commentBox.closest("[data-urn]") ??
    commentBox.closest(".feed-shared-update-v2") ??
    commentBox.closest("article") ??
    commentBox.closest(".occludable-update");

  if (postContainer) {
    // ── 2. Try specific text-body selectors (most accurate) ─────────────────
    const textSelectors = [
      ".update-components-text span[dir='ltr']",
      ".feed-shared-update-v2__description span[dir='ltr']",
      ".feed-shared-text-view span[dir='ltr']",
      ".update-components-text__text-view",
      ".feed-shared-update-v2__description",
      ".feed-shared-text",
      ".update-components-text",
      ".feed-shared-inline-show-more-text",
      "[data-test-id='main-feed-activity-card__commentary']",
    ];

    for (const sel of textSelectors) {
      const el = postContainer.querySelector(sel);
      if (el && (el as HTMLElement).innerText.trim().length > 20) {
        return (el as HTMLElement).innerText.trim().slice(0, 2000);
      }
    }

    // ── 3. Fallback: get all text inside the post container, strip noise ────
    // Clone so we can remove comment/reaction noise
    const clone = postContainer.cloneNode(true) as HTMLElement;
    [
      ".comments-comments-list",
      ".social-actions-bar",
      ".feed-shared-social-action-bar",
      ".comments-comment-box",
      ".feed-shared-actor",
    ].forEach((s) => clone.querySelectorAll(s).forEach((n) => n.remove()));

    const text = clone.innerText.trim().slice(0, 2000);
    if (text.length > 30) return text;
  }

  return "LinkedIn post";
}

function showToast(message: string) {
  const existing = document.getElementById("cg-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "cg-toast";
  toast.className = "cg-toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 2200);
}

// ── Floating Button ───────────────────────────────────────────────────────────

function removeFloatingBtn() {
  floatingBtn?.remove();
  floatingBtn = null;
}

function injectFloatingBtn(target: HTMLElement) {
  removeFloatingBtn();

  const btn = document.createElement("button");
  btn.className = "cg-btn";
  btn.innerHTML = `<span>✨</span><span>CommentGenius</span>`;
  btn.title = "Generate AI comment suggestions";

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openModal(target);
  });

  // Position below the comment box
  const rect = target.getBoundingClientRect();
  btn.style.cssText = `
    position: fixed;
    top: ${rect.bottom + window.scrollY + 6}px;
    left: ${rect.left + window.scrollX}px;
    z-index: 9998;
  `;

  // Use fixed positioning relative to viewport
  btn.style.position = "fixed";
  btn.style.top = `${rect.bottom + 6}px`;
  btn.style.left = `${rect.left}px`;

  document.body.appendChild(btn);
  floatingBtn = btn;
}

// ── Modal ─────────────────────────────────────────────────────────────────────

function closeModal() {
  modalRoot?.remove();
  modalRoot = null;
}

function renderLoading(container: HTMLElement) {
  container.innerHTML = `
    <div class="cg-loading">
      <div class="cg-spinner"></div>
      <span>Generating smart comments…</span>
    </div>
  `;
}

function renderError(container: HTMLElement, message: string) {
  container.innerHTML = `
    <div class="cg-error">
      <div class="cg-error-icon">⚠️</div>
      <p>${message}</p>
      <button class="cg-action-btn cg-btn-copy" id="cg-retry" style="margin:12px auto 0;display:flex;">
        Try Again
      </button>
    </div>
  `;
}

function renderSuggestions(
  container: HTMLElement,
  suggestions: CommentSuggestion[],
  commentBox: HTMLElement,
  usage: UsageData
) {
  const usagePct = Math.min((usage.count / DAILY_LIMIT) * 100, 100);

  container.innerHTML = `
    <div class="cg-usage">
      <span>${usage.count}/${DAILY_LIMIT} today</span>
      <div class="cg-usage-bar">
        <div class="cg-usage-fill" style="width:${usagePct}%"></div>
      </div>
    </div>
    ${suggestions
      .map(
        (s, i) => `
      <div class="cg-card" data-idx="${i}">
        <div class="cg-card-header">
          <span>${s.emoji}</span>
          <span class="cg-tone-badge cg-badge-${s.tone}">${s.label}</span>
        </div>
        <p class="cg-card-text">${escapeHtml(s.text)}</p>
        <div class="cg-card-actions">
          <button class="cg-action-btn cg-btn-insert" data-action="insert" data-idx="${i}">
            ↵ Insert
          </button>
          <button class="cg-action-btn cg-btn-copy" data-action="copy" data-idx="${i}">
            📋 Copy
          </button>
        </div>
      </div>
    `
      )
      .join("")}
  `;

  // Attach action handlers
  container.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const el = e.currentTarget as HTMLElement;
      const idx = parseInt(el.dataset.idx ?? "0", 10);
      const action = el.dataset.action;
      const text = suggestions[idx].text;

      if (action === "copy") {
        navigator.clipboard.writeText(text).then(() => showToast("✓ Copied to clipboard!"));
      } else if (action === "insert") {
        insertIntoCommentBox(commentBox, text);
        showToast("✓ Comment inserted!");
        closeModal();
      }
    });
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function insertIntoCommentBox(box: HTMLElement, text: string) {
  box.focus();

  // LinkedIn uses contenteditable divs
  if (box.contentEditable === "true") {
    box.innerText = text;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    // Move cursor to end
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(box);
    range.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(range);
  } else if (box instanceof HTMLTextAreaElement || box instanceof HTMLInputElement) {
    box.value = text;
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

async function openModal(commentBox: HTMLElement) {
  closeModal();

  const root = document.createElement("div");
  root.id = "cg-root";
  document.body.appendChild(root);
  modalRoot = root;

  const overlay = document.createElement("div");
  overlay.className = "cg-overlay";

  const modal = document.createElement("div");
  modal.className = "cg-modal";

  // Header
  const header = document.createElement("div");
  header.className = "cg-header-row";
  header.innerHTML = `
    <div>
      <h2>✨ CommentGenius</h2>
      <p class="cg-subtitle">AI-powered comment suggestions for this post</p>
    </div>
    <button class="cg-close" id="cg-close-btn">✕</button>
  `;

  // Body
  const body = document.createElement("div");
  body.id = "cg-body";
  renderLoading(body);

  modal.appendChild(header);
  modal.appendChild(body);
  overlay.appendChild(modal);
  root.appendChild(overlay);

  // Close handlers
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });
  header.querySelector("#cg-close-btn")?.addEventListener("click", closeModal);

  // Generate comments
  const postContent = extractPostContent(commentBox);

  try {
    chrome.runtime.sendMessage(
      { type: "GENERATE_COMMENTS", payload: { postContent } },
      (response: MessageResponse) => {
        try {
          if (chrome.runtime.lastError || !response?.success) {
            const errMsg = chrome.runtime.lastError?.message ?? response?.error ?? "Something went wrong.";
            renderError(body, errMsg);
            body.querySelector("#cg-retry")?.addEventListener("click", () => {
              renderLoading(body);
              openModal(commentBox);
            });
            return;
          }

          const { suggestions } = response.data as GenerateResponse;
          try {
            chrome.runtime.sendMessage({ type: "GET_USAGE" }, (usageRes: MessageResponse) => {
              try {
                const usage = (usageRes?.data as UsageData) ?? { count: 0, date: "", weeklyCount: 0, weekStart: "" };
                renderSuggestions(body, suggestions, commentBox, usage);
              } catch {
                renderSuggestions(body, suggestions, commentBox, { count: 0, date: "", weeklyCount: 0, weekStart: "" });
              }
            });
          } catch {
            renderSuggestions(body, suggestions, commentBox, { count: 0, date: "", weeklyCount: 0, weekStart: "" });
          }
        } catch (err) {
          renderError(body, err instanceof Error ? err.message : "Unexpected error occurred.");
        }
      }
    );
  } catch (err) {
    // Extension context invalidated — happens when extension is reloaded while page is open
    renderError(body, "Extension was reloaded. Please refresh this LinkedIn page and try again.");
  }
}

// ── Observer: detect LinkedIn comment boxes ───────────────────────────────────

const COMMENT_BOX_SELECTORS = [
  ".comments-comment-box__form [contenteditable='true']",
  ".comments-comment-texteditor [contenteditable='true']",
  "[data-placeholder*='comment' i][contenteditable='true']",
  "[aria-label*='comment' i][contenteditable='true']",
  ".ql-editor[contenteditable='true']",
];

function isLinkedInCommentBox(el: HTMLElement): boolean {
  return COMMENT_BOX_SELECTORS.some((sel) => el.matches(sel));
}

function handleFocus(e: FocusEvent) {
  const target = e.target as HTMLElement;
  if (!isLinkedInCommentBox(target)) return;

  currentCommentBox = target;

  // Debounce button injection (300ms delay per spec)
  if (buttonDebounce) clearTimeout(buttonDebounce);
  buttonDebounce = setTimeout(() => {
    injectFloatingBtn(target);
  }, 300);
}

function handleBlur(e: FocusEvent) {
  const related = (e as FocusEvent & { relatedTarget: EventTarget | null }).relatedTarget as HTMLElement | null;
  // Don't remove button if focus moved to the button itself or modal
  if (related && (floatingBtn?.contains(related) || modalRoot?.contains(related))) return;
  if (related && related.classList.contains("cg-btn")) return;

  if (buttonDebounce) clearTimeout(buttonDebounce);
  setTimeout(() => {
    if (!modalRoot) removeFloatingBtn();
  }, 150);
}

document.addEventListener("focusin", handleFocus, true);
document.addEventListener("focusout", handleBlur, true);

// Reposition button on scroll/resize
window.addEventListener("scroll", () => {
  if (floatingBtn && currentCommentBox) {
    const rect = currentCommentBox.getBoundingClientRect();
    floatingBtn.style.top = `${rect.bottom + 6}px`;
    floatingBtn.style.left = `${rect.left}px`;
  }
}, { passive: true });
