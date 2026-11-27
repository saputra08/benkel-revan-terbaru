import { icon } from '../components/icons.js';
import { closeModal, confirmDialog, openModal } from '../components/modal.js';
import { openServiceReceiptModal } from '../components/receipt.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import {
  getCustomerName,
  getDb,
  getMechanicName,
  getVehicleById,
  saveDb,
} from '../core/store.js';
import {
  calcServicePaid,
  calcServiceTotal,
  escapeHtml,
  formatRupiah,
  paymentTagHtml,
  statusTagHtml,
  today,
  uid,
} from '../core/utils.js';

let searchTerm = '';
let statusFilter = '';

export function renderServicesView(container) {
  const db = getDb();

  const waiting = db.servis.filter((s) => s.status === 'Menunggu').length;
  const working = db.servis.filter((s) => s.status === 'Dikerjakan').length;
  const doneToday = db.servis.filter((s) => s.status === 'Selesai' && s.tanggal === today()).length;

  container.innerHTML = `
    <div class="stats-grid">
      <article class="stat-card">
        <div class="stat-label">Antrean Menunggu</div>
        <div class="stat-value">${waiting}</div>
        <div class="stat-hint">Perlu segera ditangani</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Sedang Dikerjakan</div>
        <div class="stat-value">${working}</div>
        <div class="stat-hint">Dalam proses mekanik</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Selesai Hari Ini</div>
        <div class="stat-value">${doneToday}</div>
        <div class="stat-hint">Siap diambil atau dibayar</div>
      </article>
    </div>

    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Antrean &amp; Manajemen Servis</h2>
        <p>Kelola antrean masuk, penugasan mekanik, rincian biaya, dan pembayaran pelanggan</p>
      </div>
      <div class="toolbar-controls">
        <select class="select select-inline" id="filterStatusServis" aria-label="Filter status antrean">
          <option value="" ${statusFilter === '' ? 'selected' : ''}>Semua Status Antrean</option>
          <option value="Menunggu" ${statusFilter === 'Menunggu' ? 'selected' : ''}>Menunggu</option>
          <option value="Dikerjakan" ${statusFilter === 'Dikerjakan' ? 'selected' : ''}>Dikerjakan</option>
          <option value="Selesai" ${statusFilter === 'Selesai' ? 'selected' : ''}>Selesai</option>
          <option value="Dibatalkan" ${statusFilter === 'Dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
        </select>
        <div class="search-box">
          ${icon('search')}
          <input
            type="search"
            class="input"
            id="searchServis"
            value="${escapeHtml(searchTerm)}"
            placeholder="Cari plat, keluhan, pelanggan…"
          />
        </div>
        <button type="button" class="btn btn-accent" id="addServiceBtn">
          ${icon('plus')} Tambah Antrean
        </button>
      </div>
    </div>

    <section class="panel">
      <div class="table-wrap" id="servicesTableWrap"></div>
    </section>
  `;

  const refreshTable = () => {
    const tableWrap = document.getElementById('servicesTableWrap');
    if (!tableWrap) return;
    const q = searchTerm.trim().toLowerCase();

    const filtered = [...getDb().servis]
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .filter((s) => {
        if (statusFilter && s.status !== statusFilter) return false;
        if (!q) return true;
        const v = getVehicleById(s.kendaraanId);
        const hay = `${v?.plat || ''} ${getCustomerName(v?.pelangganId)} ${s.keluhan} ${s.jenis}`.toLowerCase();
        return hay.includes(q);
      });

    const rows = filtered.map((s) => {
      const v = getVehicleById(s.kendaraanId);
      return `
        <tr>
          <td class="mono">${escapeHtml(s.tanggal)}</td>
          <td>
            <div class="cell-primary mono">${escapeHtml(v?.plat || '—')}</div>
            <div class="cell-secondary">${escapeHtml(getCustomerName(v?.pelangganId))}</div>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(s.jenis)}</div>
            <div class="cell-secondary cell-ellipsis">${escapeHtml(s.keluhan)}</div>
          </td>
          <td>${escapeHtml(getMechanicName(s.mekanikId))}</td>
          <td>${statusTagHtml(s.status)}</td>
          <td>${paymentTagHtml(s)}</td>
          <td class="mono text-right"><strong>${formatRupiah(calcServiceTotal(s))}</strong></td>
          <td class="text-right">
            <button type="button" class="btn btn-sm btn-accent" data-manage-service="${escapeHtml(s.id)}">
              Kelola Antrean
            </button>
          </td>
        </tr>
      `;
    });

    tableWrap.innerHTML = renderDataTable({
      headers: [
        'Tanggal',
        'Kendaraan & Pemilik',
        'Keluhan & Jenis',
        'Mekanik',
        'Status Antrean',
        'Pembayaran',
        { label: 'Total', align: 'right' },
        { label: 'Aksi', align: 'right' },
      ],
      rows,
      emptyMessage: 'Tidak ada data antrean servis yang cocok dengan filter saat ini.',
    });

    tableWrap.querySelectorAll('[data-manage-service]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openServiceDetailModal(btn.getAttribute('data-manage-service'), () => renderServicesView(container));
      });
    });
  };

  refreshTable();

  document.getElementById('searchServis')?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    refreshTable();
  });

  document.getElementById('filterStatusServis')?.addEventListener('change', (e) => {
    statusFilter = e.target.value;
    refreshTable();
  });

  document.getElementById('addServiceBtn')?.addEventListener('click', () => {
    openServiceFormModal(null, () => renderServicesView(container));
  });
}

export function openServiceFormModal(serviceId = null, onSaved = () => {}) {
  const db = getDb();
  if (!db.kendaraan.length) {
    showToast('Tambahkan data kendaraan terlebih dahulu.');
    return;
  }

  const existing = serviceId ? db.servis.find((s) => s.id === serviceId) : null;
  const edit = Boolean(existing);

  openModal({
    title: edit ? 'Edit Data Antrean Servis' : 'Tambah Antrean Servis',
    html: `
      <form id="serviceEntityForm">
        <div class="form-grid">
          <div class="field full">
            <label for="srvKendaraan">Kendaraan &amp; Pemilik</label>
            <select class="select" id="srvKendaraan" name="kendaraanId" required>
              ${db.kendaraan
                .map(
                  (k) => `
                <option value="${escapeHtml(k.id)}" ${existing?.kendaraanId === k.id ? 'selected' : ''}>
                  ${escapeHtml(k.plat)} — ${escapeHtml(k.merek)} ${escapeHtml(k.model)} (${escapeHtml(getCustomerName(k.pelangganId))})
                </option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="srvTanggal">Tanggal Servis</label>
            <input class="input" id="srvTanggal" type="date" name="tanggal" value="${escapeHtml(existing?.tanggal || today())}" required />
          </div>
          <div class="field">
            <label for="srvJenis">Jenis Servis</label>
            <input class="input" id="srvJenis" name="jenis" value="${escapeHtml(existing?.jenis || 'Servis Umum')}" required />
          </div>
          <div class="field">
            <label for="srvMekanik">Mekanik Ditugaskan</label>
            <select class="select" id="srvMekanik" name="mekanikId">
              <option value="">Belum ditugaskan</option>
              ${db.mekanik
                .filter((m) => m.aktif || existing?.mekanikId === m.id)
                .map(
                  (m) => `
                <option value="${escapeHtml(m.id)}" ${existing?.mekanikId === m.id ? 'selected' : ''}>
                  ${escapeHtml(m.nama)}${m.aktif ? '' : ' (Nonaktif)'}
                </option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="srvBiaya">Biaya Jasa Utama (Rp)</label>
            <input class="input mono" id="srvBiaya" type="number" name="biayaJasa" min="0" value="${Number(existing?.biayaJasa ?? 50000)}" required />
          </div>
          <div class="field full">
            <label for="srvKeluhan">Keluhan Pelanggan</label>
            <textarea class="textarea" id="srvKeluhan" name="keluhan" required>${escapeHtml(existing?.keluhan || '')}</textarea>
          </div>
          <div class="field full">
            <label for="srvDiagnosa">Diagnosa / Catatan Mekanik</label>
            <textarea class="textarea" id="srvDiagnosa" name="diagnosa">${escapeHtml(existing?.diagnosa || '')}</textarea>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="srvFormCancel">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Data</button>
        </div>
      </form>
    `,
  });

  document.getElementById('srvFormCancel')?.addEventListener('click', () => {
    if (edit) {
      openServiceDetailModal(serviceId, onSaved);
    } else {
      closeModal();
    }
  });

  document.getElementById('serviceEntityForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const payload = {
      kendaraanId: d.kendaraanId,
      tanggal: d.tanggal,
      jenis: d.jenis.trim(),
      mekanikId: d.mekanikId || null,
      biayaJasa: Math.max(0, Number(d.biayaJasa) || 0),
      keluhan: d.keluhan.trim(),
      diagnosa: d.diagnosa.trim(),
    };

    if (edit && existing) {
      Object.assign(existing, payload);
    } else {
      db.servis.push({
        id: uid('s'),
        ...payload,
        status: 'Menunggu',
        details: [],
        payments: [],
      });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Data antrean servis berhasil disimpan.');
  });
}

export function openServiceDetailModal(serviceId, onChanged = () => {}) {
  const db = getDb();
  const s = db.servis.find((x) => x.id === serviceId);
  if (!s) return;

  const v = getVehicleById(s.kendaraanId);
  const totalAmount = calcServiceTotal(s);
  const paidAmount = calcServicePaid(s);
  const isCanceled = s.status === 'Dibatalkan';
  const remaining = isCanceled ? 0 : Math.max(0, totalAmount - paidAmount);
  const nextStatus =
    s.status === 'Menunggu' ? 'Dikerjakan' : s.status === 'Dikerjakan' ? 'Selesai' : null;
  const canCancel = s.status === 'Menunggu' && paidAmount === 0;

  const detailRows = (s.details || []).map(
    (d) => `
    <tr>
      <td>${escapeHtml(d.tipe)}</td>
      <td>${escapeHtml(d.deskripsi)}</td>
      <td class="mono text-right">${Number(d.jumlah)}</td>
      <td class="mono text-right">${formatRupiah(d.harga)}</td>
      <td class="mono text-right">${formatRupiah(d.jumlah * d.harga)}</td>
      <td class="text-right">
        ${
          !isCanceled
            ? `<button type="button" class="link-btn" data-remove-detail="${escapeHtml(d.id)}">Hapus</button>`
            : ''
        }
      </td>
    </tr>
  `
  );

  const paymentRows = (s.payments || []).map(
    (p) => `
    <tr>
      <td class="mono">${escapeHtml(p.tanggal)}</td>
      <td>${escapeHtml(p.metode)}</td>
      <td class="mono text-right">${formatRupiah(p.jumlah)}</td>
    </tr>
  `
  );

  openModal({
    title: `Kelola Antrean Servis · ${v?.plat || serviceId.toUpperCase()}`,
    html: `
      <div class="summary-strip">
        <div class="summary-cell">
          <span>Pelanggan</span>
          <strong>${escapeHtml(getCustomerName(v?.pelangganId))}</strong>
        </div>
        <div class="summary-cell">
          <span>Total Biaya</span>
          <strong class="mono">${formatRupiah(totalAmount)}</strong>
        </div>
        <div class="summary-cell">
          <span>Sisa Tagihan</span>
          <strong class="mono">${formatRupiah(remaining)}</strong>
        </div>
      </div>

      <div style="display: grid; gap: 6px; font-size: 0.875rem; margin-bottom: 14px;">
        <div><strong>Keluhan:</strong> ${escapeHtml(s.keluhan)}</div>
        <div><strong>Diagnosa:</strong> ${escapeHtml(s.diagnosa || 'Belum ada')}</div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span><strong>Mekanik:</strong> ${escapeHtml(getMechanicName(s.mekanikId))}</span>
          <span aria-hidden="true">·</span>
          ${statusTagHtml(s.status)}
          ${paymentTagHtml(s)}
        </div>
      </div>

      <div class="modal-actions" style="justify-content: flex-start; margin: 0 0 18px;">
        ${
          !isCanceled && nextStatus
            ? `<button type="button" class="btn btn-sm btn-accent" id="srvAdvanceBtn">Proses ke ${escapeHtml(nextStatus)}</button>`
            : ''
        }
        ${
          !isCanceled
            ? `<button type="button" class="btn btn-sm btn-secondary" id="srvEditBtn">Edit Data / Pilih Mekanik</button>`
            : ''
        }
        ${
          !isCanceled
            ? `<button type="button" class="btn btn-sm btn-secondary" id="srvAddDetailBtn">${icon('plus')} Jasa / Sparepart</button>`
            : ''
        }
        ${
          !isCanceled && remaining > 0
            ? `<button type="button" class="btn btn-sm btn-success" id="srvAddPaymentBtn">${icon('plus')} Input Pembayaran</button>`
            : ''
        }
        <button type="button" class="btn btn-sm btn-secondary" id="srvPrintNoteBtn">${icon('printer')} Lihat Nota</button>
        ${
          canCancel
            ? `<button type="button" class="btn btn-sm btn-danger" id="srvCancelBtn">Batalkan Antrean</button>`
            : ''
        }
      </div>

      <h3 style="font-size: 0.875rem; font-weight: 700; margin-bottom: 8px;">Rincian Pekerjaan &amp; Sparepart</h3>
      <div class="table-wrap">
        ${renderDataTable({
          headers: [
            'Tipe',
            'Deskripsi',
            { label: 'Qty', align: 'right' },
            { label: 'Harga', align: 'right' },
            { label: 'Subtotal', align: 'right' },
            { label: '', align: 'right' },
          ],
          rows: detailRows,
          emptyMessage: 'Belum ada tambahan jasa atau sparepart.',
        })}
      </div>

      <div style="display: grid; gap: 4px; margin-top: 10px; font-size: 0.875rem;">
        <div style="display: flex; justify-content: space-between;">
          <span class="muted">Biaya jasa utama</span>
          <strong class="mono">${formatRupiah(s.biayaJasa)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-top: 1px solid var(--border-hairline); padding-top: 6px;">
          <strong>Total Tagihan Servis</strong>
          <strong class="mono">${formatRupiah(totalAmount)}</strong>
        </div>
      </div>

      <h3 style="font-size: 0.875rem; font-weight: 700; margin: 18px 0 8px;">Riwayat Pembayaran</h3>
      <div class="table-wrap">
        ${renderDataTable({
          headers: ['Tanggal', 'Metode', { label: 'Jumlah', align: 'right' }],
          rows: paymentRows,
          emptyMessage: 'Belum ada pembayaran tercatat.',
        })}
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 0.875rem;">
        <strong>Total Dibayar</strong>
        <strong class="mono" style="color: var(--state-done-fg);">${formatRupiah(paidAmount)}</strong>
      </div>
    `,
  });

  document.getElementById('srvAdvanceBtn')?.addEventListener('click', () => {
    if (s.status === 'Menunggu') s.status = 'Dikerjakan';
    else if (s.status === 'Dikerjakan') s.status = 'Selesai';
    saveDb();
    openServiceDetailModal(serviceId, onChanged);
    onChanged();
    showToast(`Status antrean diperbarui ke ${s.status}.`);
  });

  document.getElementById('srvEditBtn')?.addEventListener('click', () => {
    openServiceFormModal(serviceId, onChanged);
  });

  document.getElementById('srvAddDetailBtn')?.addEventListener('click', () => {
    openAddDetailModal(serviceId, onChanged);
  });

  document.getElementById('srvAddPaymentBtn')?.addEventListener('click', () => {
    openAddPaymentModal(serviceId, onChanged);
  });

  document.getElementById('srvPrintNoteBtn')?.addEventListener('click', () => {
    openServiceReceiptModal(s);
  });

  document.getElementById('srvCancelBtn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Batalkan Antrean Servis',
      message: 'Yakin ingin membatalkan antrean servis ini?',
      confirmLabel: 'Ya, Batalkan',
    });
    if (!ok) {
      openServiceDetailModal(serviceId, onChanged);
      return;
    }
    s.status = 'Dibatalkan';
    saveDb();
    onChanged();
    showToast('Antrean servis telah dibatalkan.');
  });

  document.querySelectorAll('[data-remove-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const did = btn.getAttribute('data-remove-detail');
      s.details = s.details.filter((d) => d.id !== did);
      saveDb();
      openServiceDetailModal(serviceId, onChanged);
      onChanged();
      showToast('Rincian berhasil dihapus.');
    });
  });
}

function openAddDetailModal(serviceId, onChanged) {
  const s = getDb().servis.find((x) => x.id === serviceId);
  if (!s) return;

  openModal({
    title: 'Tambah Rincian Jasa / Sparepart',
    small: true,
    html: `
      <form id="detailForm">
        <div class="form-grid">
          <div class="field">
            <label for="detTipe">Tipe Rincian</label>
            <select class="select" id="detTipe" name="tipe">
              <option value="Sparepart">Sparepart</option>
              <option value="Jasa">Jasa</option>
            </select>
          </div>
          <div class="field">
            <label for="detQty">Jumlah</label>
            <input class="input mono" id="detQty" name="jumlah" type="number" min="1" value="1" required />
          </div>
          <div class="field full">
            <label for="detDesc">Deskripsi</label>
            <input class="input" id="detDesc" name="deskripsi" required placeholder="Contoh: Oli Mesin 1L" />
          </div>
          <div class="field full">
            <label for="detHarga">Harga Satuan (Rp)</label>
            <input class="input mono" id="detHarga" name="harga" type="number" min="0" value="50000" required />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="detCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Tambahkan</button>
        </div>
      </form>
    `,
  });

  document.getElementById('detCancelBtn')?.addEventListener('click', () => {
    openServiceDetailModal(serviceId, onChanged);
  });

  document.getElementById('detailForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    s.details.push({
      id: uid('d'),
      tipe: d.tipe,
      deskripsi: d.deskripsi.trim(),
      jumlah: Math.max(1, Number(d.jumlah) || 1),
      harga: Math.max(0, Number(d.harga) || 0),
    });
    saveDb();
    openServiceDetailModal(serviceId, onChanged);
    onChanged();
    showToast('Rincian berhasil ditambahkan.');
  });
}

function openAddPaymentModal(serviceId, onChanged) {
  const s = getDb().servis.find((x) => x.id === serviceId);
  if (!s) return;
  const remain = Math.max(0, calcServiceTotal(s) - calcServicePaid(s));
  if (remain <= 0) {
    showToast('Tagihan sudah lunas.');
    return;
  }

  openModal({
    title: 'Catat Pembayaran Pelanggan',
    small: true,
    html: `
      <p class="muted" style="font-size: 0.875rem; margin-bottom: 14px;">
        Sisa tagihan saat ini: <strong class="mono" style="color: var(--ink-primary);">${formatRupiah(remain)}</strong>
      </p>
      <form id="paymentForm">
        <div class="form-grid">
          <div class="field">
            <label for="payTanggal">Tanggal Pembayaran</label>
            <input class="input" id="payTanggal" type="date" name="tanggal" value="${today()}" required />
          </div>
          <div class="field">
            <label for="payJumlah">Jumlah (Rp)</label>
            <input class="input mono" id="payJumlah" type="number" name="jumlah" min="1" max="${remain}" value="${remain}" required />
          </div>
          <div class="field full">
            <label for="payMetode">Metode Pembayaran</label>
            <select class="select" id="payMetode" name="metode">
              <option value="Tunai">Tunai</option>
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="QRIS">QRIS</option>
              <option value="Debit / Kartu">Debit / Kartu</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="payCancelBtn">Batal</button>
          <button type="submit" class="btn btn-success">Simpan Pembayaran</button>
        </div>
      </form>
    `,
  });

  document.getElementById('payCancelBtn')?.addEventListener('click', () => {
    openServiceDetailModal(serviceId, onChanged);
  });

  document.getElementById('paymentForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const amount = Number(d.jumlah) || 0;
    const left = calcServiceTotal(s) - calcServicePaid(s);
    if (amount <= 0 || amount > left) {
      showToast('Jumlah pembayaran tidak valid atau melebihi sisa tagihan.');
      return;
    }
    s.payments.push({
      id: uid('pay'),
      tanggal: d.tanggal,
      jumlah: amount,
      metode: d.metode,
    });
    saveDb();
    openServiceDetailModal(serviceId, onChanged);
    onChanged();
    showToast('Pembayaran berhasil dicatat.');
  });
}
