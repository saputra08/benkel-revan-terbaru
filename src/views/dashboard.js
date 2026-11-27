import { drawRevenueChart } from '../components/chart.js';
import { renderDataTable } from '../components/table.js';
import { getCustomerName, getDb, getMechanicName, getVehicleById } from '../core/store.js';
import {
  calcServicePaid,
  calcServiceTotal,
  escapeHtml,
  formatRupiah,
  getPaymentStatus,
  statusTagHtml,
  today,
} from '../core/utils.js';

let resizeObserver = null;

export function renderDashboardView(container, { onNavigate, onOpenService }) {
  const db = getDb();
  const activeServices = db.servis.filter((s) => s.status !== 'Dibatalkan');
  const revenue = activeServices.reduce((acc, s) => acc + calcServicePaid(s), 0);
  const todayCount = activeServices.filter((s) => s.tanggal === today()).length;
  const workingCount = activeServices.filter((s) => s.status === 'Dikerjakan').length;
  const doneCount = activeServices.filter((s) => s.status === 'Selesai').length;
  const unpaidCount = activeServices.filter((s) => getPaymentStatus(s) !== 'Lunas').length;
  const activeMechanics = db.mekanik.filter((m) => m.aktif).length;

  const kpis = [
    { label: 'Total Pelanggan', value: db.pelanggan.length, hint: 'Pemilik kendaraan terdaftar' },
    { label: 'Total Kendaraan', value: db.kendaraan.length, hint: 'Unit kendaraan aktif' },
    { label: 'Servis Hari Ini', value: todayCount, hint: 'Pekerjaan masuk hari ini' },
    { label: 'Sedang Dikerjakan', value: workingCount, hint: 'Dalam proses mekanik' },
    { label: 'Servis Selesai', value: doneCount, hint: 'Selesai dikerjakan' },
    { label: 'Pendapatan Masuk', value: formatRupiah(revenue), hint: 'Pembayaran terverifikasi', small: true },
  ];

  const recentRows = [...db.servis]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
    .slice(0, 6)
    .map((s) => {
      const v = getVehicleById(s.kendaraanId);
      return `
        <tr>
          <td>
            <div class="cell-primary mono">${escapeHtml(v?.plat || '—')}</div>
            <div class="cell-secondary">${escapeHtml(v?.merek || '')} ${escapeHtml(v?.model || '')}</div>
          </td>
          <td>${escapeHtml(getCustomerName(v?.pelangganId))}</td>
          <td>${escapeHtml(s.jenis)}</td>
          <td>${escapeHtml(getMechanicName(s.mekanikId))}</td>
          <td>${statusTagHtml(s.status)}</td>
          <td class="mono text-right">${formatRupiah(calcServiceTotal(s))}</td>
          <td class="text-right">
            <button type="button" class="link-btn" data-open-service="${escapeHtml(s.id)}">Kelola</button>
          </td>
        </tr>
      `;
    });

  const statusBreakdown = ['Menunggu', 'Dikerjakan', 'Selesai'].map((st) => ({
    label: st,
    count: activeServices.filter((s) => s.status === st).length,
  }));

  container.innerHTML = `
    <div class="stats-grid">
      ${kpis
        .map(
          (k) => `
        <article class="stat-card">
          <div class="stat-label">${escapeHtml(k.label)}</div>
          <div class="stat-value ${k.small ? 'stat-value-sm mono' : ''}">${escapeHtml(k.value)}</div>
          <div class="stat-hint">${escapeHtml(k.hint)}</div>
        </article>
      `
        )
        .join('')}
    </div>

    <div class="grid-split">
      <section class="panel" style="margin-bottom: 0;">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">Pendapatan Bulanan</h2>
            <p class="panel-sub">Berdasarkan pembayaran masuk 6 bulan terakhir</p>
          </div>
        </div>
        <div class="chart-wrap">
          <canvas class="chart-canvas" id="revenueChart" aria-label="Grafik pendapatan bulanan"></canvas>
        </div>
      </section>

      <section class="panel" style="margin-bottom: 0;">
        <div class="panel-head">
          <h2 class="panel-title">Ringkasan Operasional</h2>
        </div>
        <div class="ops-list">
          ${statusBreakdown
            .map(
              (item) => `
            <div class="ops-row">
              <span>${statusTagHtml(item.label)}</span>
              <strong class="tabular">${item.count} servis</strong>
            </div>
          `
            )
            .join('')}
        </div>
        <div class="ops-metrics-grid">
          <div class="ops-metric-cell">
            <strong>${unpaidCount}</strong>
            <span>Belum lunas</span>
          </div>
          <div class="ops-metric-cell">
            <strong>${activeMechanics}</strong>
            <span>Mekanik aktif</span>
          </div>
          <div class="ops-metric-cell">
            <strong>${db.users.length}</strong>
            <span>Akun terdaftar</span>
          </div>
        </div>
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Servis Terbaru</h2>
          <p class="panel-sub">6 transaksi servis paling baru di bengkel</p>
        </div>
        <button type="button" class="btn btn-sm btn-accent" id="goAllServicesBtn">
          Kelola semua servis
        </button>
      </div>
      <div class="table-wrap">
        ${renderDataTable({
          headers: [
            'Kendaraan',
            'Pelanggan',
            'Jenis Servis',
            'Mekanik',
            'Status',
            { label: 'Total', align: 'right' },
            { label: 'Aksi', align: 'right' },
          ],
          rows: recentRows,
        })}
      </div>
    </section>
  `;

  const canvas = document.getElementById('revenueChart');
  if (canvas) {
    drawRevenueChart(canvas, db.servis);
    if (resizeObserver) resizeObserver.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (document.contains(canvas)) {
          drawRevenueChart(canvas, getDb().servis);
        }
      });
      resizeObserver.observe(canvas.parentElement);
    }
  }

  document.getElementById('goAllServicesBtn')?.addEventListener('click', () => {
    onNavigate('servis');
  });

  container.querySelectorAll('[data-open-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenService(btn.getAttribute('data-open-service'));
    });
  });
}
