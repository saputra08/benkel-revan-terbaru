import { icon } from './icons.js';
import { openModal, closeModal } from './modal.js';
import { renderDataTable } from './table.js';
import { getCustomerName, getMechanicName, getVehicleById } from '../core/store.js';
import {
  calcServicePaid,
  calcServiceTotal,
  escapeHtml,
  formatRupiah,
  paymentTagHtml,
  statusTagHtml,
} from '../core/utils.js';

export function openServiceReceiptModal(service) {
  if (!service) return;
  const v = getVehicleById(service.kendaraanId);
  const totalAmount = calcServiceTotal(service);
  const paidAmount = calcServicePaid(service);
  const isCanceled = service.status === 'Dibatalkan';
  const remaining = isCanceled ? 0 : Math.max(0, totalAmount - paidAmount);

  const step1 = !isCanceled ? 'done' : '';
  const step2 = service.status === 'Dikerjakan' ? 'active' : service.status === 'Selesai' ? 'done' : '';
  const step3 = service.status === 'Selesai' ? 'done' : '';

  const itemRows = [
    `<tr>
      <td>Biaya Jasa Utama (${escapeHtml(service.jenis)})</td>
      <td class="mono text-right">1</td>
      <td class="mono text-right">${formatRupiah(service.biayaJasa)}</td>
      <td class="mono text-right">${formatRupiah(service.biayaJasa)}</td>
    </tr>`,
    ...(service.details || []).map(
      (d) => `<tr>
        <td>[${escapeHtml(d.tipe)}] ${escapeHtml(d.deskripsi)}</td>
        <td class="mono text-right">${Number(d.jumlah)}</td>
        <td class="mono text-right">${formatRupiah(d.harga)}</td>
        <td class="mono text-right">${formatRupiah(d.jumlah * d.harga)}</td>
      </tr>`
    ),
  ];

  openModal({
    title: `Progres & Nota Tagihan · ${v?.plat || service.id.toUpperCase()}`,
    html: `
      ${
        !isCanceled
          ? `<div class="stepper">
              <div class="step ${step1}">1. Antrean Masuk</div>
              <div class="step ${step2}">2. Sedang Dikerjakan</div>
              <div class="step ${step3}">3. Selesai</div>
            </div>`
          : `<div style="margin-bottom: 14px;">${statusTagHtml('Dibatalkan')}</div>`
      }
      <div class="receipt-sheet">
        <div class="receipt-header">
          <div>
            <div style="font-family: var(--font-display); font-size: 1.0625rem; font-weight: 800;">BENGKEL AUTORA</div>
            <div class="cell-secondary mono">
              No. Servis #${escapeHtml(service.id.toUpperCase())} · ${escapeHtml(service.tanggal)}
            </div>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${statusTagHtml(service.status)}
            ${paymentTagHtml(service)}
          </div>
        </div>

        <div class="receipt-meta-grid">
          <div><span class="muted">Pelanggan:</span> <strong>${escapeHtml(getCustomerName(v?.pelangganId))}</strong></div>
          <div><span class="muted">Kendaraan:</span> <strong class="mono">${escapeHtml(v?.plat || '—')}</strong> (${escapeHtml(v?.merek || '')} ${escapeHtml(v?.model || '')})</div>
          <div><span class="muted">Jenis Servis:</span> <strong>${escapeHtml(service.jenis)}</strong></div>
          <div><span class="muted">Mekanik:</span> <strong>${escapeHtml(getMechanicName(service.mekanikId))}</strong></div>
        </div>

        <div style="font-size: 0.875rem; margin-bottom: 14px; display: grid; gap: 4px;">
          <div><strong>Keluhan:</strong> ${escapeHtml(service.keluhan)}</div>
          <div><strong>Diagnosa / Catatan:</strong> ${escapeHtml(service.diagnosa || 'Belum ada catatan')}</div>
        </div>

        <div class="table-wrap">
          ${renderDataTable({
            headers: [
              'Item / Deskripsi',
              { label: 'Qty', align: 'right' },
              { label: 'Harga', align: 'right' },
              { label: 'Subtotal', align: 'right' },
            ],
            rows: itemRows,
          })}
        </div>

        <div class="receipt-totals">
          <div class="receipt-total-row">
            <span>Total Tagihan</span>
            <strong class="mono">${formatRupiah(totalAmount)}</strong>
          </div>
          <div class="receipt-total-row">
            <span>Sudah Dibayar</span>
            <strong class="mono" style="color: var(--state-done-fg);">${formatRupiah(paidAmount)}</strong>
          </div>
          <div class="receipt-total-row">
            <span>Sisa Tagihan</span>
            <strong class="mono" style="color: ${remaining > 0 ? 'var(--state-cancel-fg)' : 'var(--ink-muted)'};">${formatRupiah(remaining)}</strong>
          </div>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" id="receiptPrintBtn">
          ${icon('printer')} Cetak Nota
        </button>
        <button type="button" class="btn btn-accent" id="receiptCloseBtn">Tutup</button>
      </div>
    `,
  });

  document.getElementById('receiptPrintBtn')?.addEventListener('click', () => window.print());
  document.getElementById('receiptCloseBtn')?.addEventListener('click', closeModal);
}
