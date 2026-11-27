import { escapeHtml } from '../core/utils.js';

export function renderDataTable({
  headers,
  rows,
  emptyMessage = 'Belum ada data untuk ditampilkan.',
  emptyActionHtml = '',
}) {
  if (!rows.length) {
    return `
      <div class="empty-state">
        <p>${escapeHtml(emptyMessage)}</p>
        ${emptyActionHtml}
      </div>
    `;
  }

  const ths = headers
    .map((h) => {
      const label = typeof h === 'string' ? h : h.label;
      const cls = typeof h === 'object' && h.align === 'right' ? ' class="text-right"' : '';
      return `<th${cls}>${escapeHtml(label)}</th>`;
    })
    .join('');

  return `
    <table class="data-table">
      <thead>
        <tr>${ths}</tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
  `;
}
