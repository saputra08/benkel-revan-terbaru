import { escapeHtml } from '../core/utils.js';

let initialized = false;
let lastFocusedElement = null;

function ensureModalBindings() {
  if (initialized) return;
  initialized = true;

  const backdrop = document.getElementById('modalBackdrop');
  const closeBtn = document.getElementById('modalCloseBtn');

  closeBtn?.addEventListener('click', closeModal);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
      closeModal();
    }
  });
}

export function openModal({ title, html, small = false }) {
  ensureModalBindings();
  const backdrop = document.getElementById('modalBackdrop');
  const dialog = document.getElementById('modalDialog');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');

  if (!backdrop || !dialog || !titleEl || !bodyEl) return;

  lastFocusedElement = document.activeElement;
  titleEl.textContent = title;
  bodyEl.innerHTML = html;
  dialog.classList.toggle('modal-sm', small);
  backdrop.hidden = false;

  const firstInput = bodyEl.querySelector('input, select, textarea, button');
  if (firstInput instanceof HTMLElement) {
    firstInput.focus();
  }
}

export function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  const bodyEl = document.getElementById('modalBody');
  if (!backdrop) return;
  backdrop.hidden = true;
  if (bodyEl) bodyEl.innerHTML = '';
  if (lastFocusedElement instanceof HTMLElement && document.contains(lastFocusedElement)) {
    lastFocusedElement.focus();
  }
  lastFocusedElement = null;
}

export function confirmDialog({
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  danger = true,
}) {
  return new Promise((resolve) => {
    openModal({
      title,
      small: true,
      html: `
        <p style="font-size: 0.9375rem; color: var(--ink-secondary); line-height: 1.55;">
          ${escapeHtml(message)}
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="confirmCancelBtn">${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-accent'}" id="confirmAcceptBtn">${escapeHtml(confirmLabel)}</button>
        </div>
      `,
    });

    const cancelBtn = document.getElementById('confirmCancelBtn');
    const acceptBtn = document.getElementById('confirmAcceptBtn');

    cancelBtn?.addEventListener('click', () => {
      closeModal();
      resolve(false);
    });

    acceptBtn?.addEventListener('click', () => {
      closeModal();
      resolve(true);
    });
  });
}
