import { icon } from '../components/icons.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import { getCustomerName, getDb, getVehicleById } from '../core/store.js';
import {
  calcServicePaid,
  calcServiceTotal,
  downloadCsv,
  escapeHtml,
  formatRupiah,
  getPaymentStatus,
  paymentTagHtml,
  statusTagHtml,
  today,
} from '../core/utils.js';

export function renderReportsView(container) {
  const db = getDb();
  const validServices = db.servis.filter((s) => s.status !== 'Dibatalkan');
  const totalBilled = validServices.reduce((acc, s) => acc + calcServiceTotal(s), 0);
  const totalPaid = validServices.reduce((acc, s) => acc + calcServicePaid(s), 0);
  const totalOutstanding = Math.max(0, totalBilled - totalPaid);

  const rows = [...db.servis]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
    .map((s) => {
      const v = getVehicleById(s.kendaraanId);
      const t = calcServiceTotal(s);
      const p = calcServicePaid(s);
      const rem = s.status === 'Dibatalkan' ? 0 : Math.max(0, t - p);
      return `
        <tr>
          <td class="mono">${escapeHtml(s.tanggal)}</td>
          <td><strong class="mono">${escapeHtml(v?.plat || '—')}</strong></td>
          <td>${escapeHtml(getCustomerName(v?.pelangganId))}</td>
          <td>${escapeHtml(s.jenis)}</td>
          <td>${statusTagHtml(s.status)}</td>
          <td>${paymentTagHtml(s)}</td>
          <td class="mono text-right">${formatRupiah(t)}</td>
          <td class="mono text-right">${formatRupiah(p)}</td>
          <td class="mono text-right">${formatRupiah(rem)}</td>
        </tr>
      `;
    });

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Laporan Keuangan &amp; Operasional</h2>
        <p>Rekap pendapatan bengkel dan status tagihan seluruh transaksi servis</p>
      </div>
      <div class="toolbar-controls">
        <button type="button" class="btn btn-accent" id="exportCsvBtn">
          ${icon('download')} Ekspor CSV
        </button>
      </div>
    </div>

    <div class="stats-grid">
      <article class="stat-card">
        <div class="stat-label">Total Tagihan Aktif</div>
        <div class="stat-value stat-value-sm mono">${formatRupiah(totalBilled)}</div>
        <div class="stat-hint">Seluruh transaksi non-batal</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Pembayaran Diterima</div>
        <div class="stat-value stat-value-sm mono" style="color: var(--state-done-fg);">${formatRupiah(totalPaid)}</div>
        <div class="stat-hint">Nominal masuk terverifikasi</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Sisa Piutang / Belum Lunas</div>
        <div class="stat-value stat-value-sm mono" style="color: ${totalOutstanding > 0 ? 'var(--state-cancel-fg)' : 'var(--ink-muted)'};">${formatRupiah(totalOutstanding)}</div>
        <div class="stat-hint">Tagihan menunggu pelunasan</div>
      </article>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Rekap Servis &amp; Pembayaran</h2>
        <span class="muted tabular" style="font-size: 0.8125rem;">${db.servis.length} total catatan servis</span>
      </div>
      <div class="table-wrap">
        ${renderDataTable({
          headers: [
            'Tanggal',
            'Plat',
            'Pelanggan',
            'Jenis Servis',
            'Status Servis',
            'Pembayaran',
            { label: 'Tagihan', align: 'right' },
            { label: 'Dibayar', align: 'right' },
            { label: 'Sisa', align: 'right' },
          ],
          rows,
        })}
      </div>
    </section>

    <p class="footer-note">
      Catatan: Pendapatan adalah nominal yang sudah dibayarkan oleh pelanggan, tidak termasuk tagihan yang belum lunas atau dibatalkan.
    </p>
  `;

  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    const csvRows = [
      ['Tanggal', 'Plat', 'Pelanggan', 'Jenis Servis', 'Status Servis', 'Status Pembayaran', 'Total', 'Dibayar', 'Sisa'],
    ];
    db.servis.forEach((s) => {
      const v = getVehicleById(s.kendaraanId);
      const t = calcServiceTotal(s);
      const p = calcServicePaid(s);
      const rem = s.status === 'Dibatalkan' ? 0 : Math.max(0, t - p);
      csvRows.push([
        s.tanggal,
        v?.plat || '',
        getCustomerName(v?.pelangganId),
        s.jenis,
        s.status,
        getPaymentStatus(s),
        t,
        p,
        rem,
      ]);
    });
    downloadCsv(`laporan-autora-${today()}.csv`, csvRows);
    showToast('Laporan CSV berhasil diekspor.');
  });
}
