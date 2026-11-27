import { icon } from '../components/icons.js';
import { openServiceReceiptModal } from '../components/receipt.js';
import { renderDataTable } from '../components/table.js';
import {
  ensureCustomerProfileForUser,
  getCurrentUser,
  getDb,
  getVehicleById,
} from '../core/store.js';
import {
  calcServicePaid,
  calcServiceTotal,
  escapeHtml,
  formatRupiah,
  paymentTagHtml,
  statusTagHtml,
} from '../core/utils.js';

export function renderBillingView(container) {
  const db = getDb();
  const pid = ensureCustomerProfileForUser(getCurrentUser());
  const myVehicleIds = new Set(
    db.kendaraan.filter((k) => k.pelangganId === pid).map((v) => v.id)
  );

  const myBills = [...db.servis]
    .filter((s) => myVehicleIds.has(s.kendaraanId) && s.status !== 'Dibatalkan')
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const totalBilled = myBills.reduce((acc, s) => acc + calcServiceTotal(s), 0);
  const totalPaid = myBills.reduce((acc, s) => acc + calcServicePaid(s), 0);
  const totalUnpaid = Math.max(0, totalBilled - totalPaid);

  const rows = myBills.map((s) => {
    const v = getVehicleById(s.kendaraanId);
    const t = calcServiceTotal(s);
    const p = calcServicePaid(s);
    const rem = Math.max(0, t - p);

    return `
      <tr>
        <td class="mono">${escapeHtml(s.tanggal)}</td>
        <td>
          <div class="cell-primary mono">${escapeHtml(v?.plat || '—')}</div>
          <div class="cell-secondary">${escapeHtml(s.jenis)}</div>
        </td>
        <td>${statusTagHtml(s.status)}</td>
        <td class="mono text-right">${formatRupiah(t)}</td>
        <td class="mono text-right" style="color: var(--state-done-fg); font-weight: 600;">${formatRupiah(p)}</td>
        <td class="mono text-right" style="color: ${rem > 0 ? 'var(--state-cancel-fg)' : 'var(--ink-muted)'}; font-weight: 600;">${formatRupiah(rem)}</td>
        <td>${paymentTagHtml(s)}</td>
        <td class="text-right">
          <button type="button" class="btn btn-sm btn-accent" data-bill-detail="${escapeHtml(s.id)}">
            ${icon('printer')} Rincian &amp; Nota
          </button>
        </td>
      </tr>
    `;
  });

  container.innerHTML = `
    <div class="stats-grid">
      <article class="stat-card">
        <div class="stat-label">Total Biaya Servis</div>
        <div class="stat-value stat-value-sm mono">${formatRupiah(totalBilled)}</div>
        <div class="stat-hint">Akumulasi seluruh servis</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Sudah Dibayarkan</div>
        <div class="stat-value stat-value-sm mono" style="color: var(--state-done-fg);">${formatRupiah(totalPaid)}</div>
        <div class="stat-hint">Pembayaran terverifikasi</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Sisa Tagihan Anda</div>
        <div class="stat-value stat-value-sm mono" style="color: ${totalUnpaid > 0 ? 'var(--state-cancel-fg)' : 'var(--ink-muted)'};">${formatRupiah(totalUnpaid)}</div>
        <div class="stat-hint">${totalUnpaid > 0 ? 'Selesaikan di kasir bengkel' : 'Semua tagihan lunas'}</div>
      </article>
    </div>

    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Daftar Tagihan &amp; Rincian Biaya Servis</h2>
          <p class="panel-sub">Cek rincian biaya jasa, sparepart, status pembayaran, serta cetak bukti nota servis Anda</p>
        </div>
      </div>
      <div class="table-wrap">
        ${renderDataTable({
          headers: [
            'Tanggal',
            'Kendaraan & Servis',
            'Status Servis',
            { label: 'Total Tagihan', align: 'right' },
            { label: 'Dibayar', align: 'right' },
            { label: 'Sisa Tagihan', align: 'right' },
            'Status Bayar',
            { label: 'Aksi', align: 'right' },
          ],
          rows,
          emptyMessage: 'Belum ada data tagihan servis untuk akun Anda.',
        })}
      </div>
    </section>
  `;

  container.querySelectorAll('[data-bill-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = db.servis.find((x) => x.id === btn.getAttribute('data-bill-detail'));
      openServiceReceiptModal(s);
    });
  });
}
