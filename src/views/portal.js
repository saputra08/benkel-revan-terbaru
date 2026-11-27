import { icon } from '../components/icons.js';
import { closeModal, confirmDialog, openModal } from '../components/modal.js';
import { openServiceReceiptModal } from '../components/receipt.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import {
  ensureCustomerProfileForUser,
  getCurrentUser,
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
  normalizePlate,
  paymentTagHtml,
  statusTagHtml,
  today,
  uid,
} from '../core/utils.js';

export function renderPortalView(container) {
  const db = getDb();
  const user = getCurrentUser();
  const pid = ensureCustomerProfileForUser(user);

  const myVehicles = db.kendaraan.filter((k) => k.pelangganId === pid);
  const myVehicleIds = new Set(myVehicles.map((v) => v.id));
  const myServices = [...db.servis]
    .filter((s) => myVehicleIds.has(s.kendaraanId))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const activeCount = myServices.filter(
    (s) => s.status === 'Menunggu' || s.status === 'Dikerjakan'
  ).length;
  const doneCount = myServices.filter((s) => s.status === 'Selesai').length;

  const serviceRows = myServices.map((s) => {
    const v = getVehicleById(s.kendaraanId);
    const canCancel = s.status === 'Menunggu' && calcServicePaid(s) === 0;
    return `
      <tr>
        <td class="mono">${escapeHtml(s.tanggal)}</td>
        <td>
          <div class="cell-primary mono">${escapeHtml(v?.plat || '—')}</div>
          <div class="cell-secondary">${escapeHtml(v?.merek || '')} ${escapeHtml(v?.model || '')}</div>
        </td>
        <td>
          <div class="cell-primary">${escapeHtml(s.jenis)}</div>
          <div class="cell-secondary cell-ellipsis">${escapeHtml(s.keluhan)}</div>
        </td>
        <td>${escapeHtml(getMechanicName(s.mekanikId))}</td>
        <td>${statusTagHtml(s.status)}</td>
        <td>
          <div class="cell-primary mono">${formatRupiah(calcServiceTotal(s))}</div>
          <div style="margin-top: 3px;">${paymentTagHtml(s)}</div>
        </td>
        <td class="text-right">
          <div class="row-actions" style="justify-content: flex-end;">
            <button type="button" class="btn btn-sm btn-secondary" data-view-srv="${escapeHtml(s.id)}">
              Pantau &amp; Nota
            </button>
            ${
              canCancel
                ? `<button type="button" class="btn btn-sm btn-danger" data-cancel-srv="${escapeHtml(s.id)}">Batalkan</button>`
                : ''
            }
          </div>
        </td>
      </tr>
    `;
  });

  container.innerHTML = `
    <div class="stats-grid">
      <article class="stat-card">
        <div class="stat-label">Kendaraan Saya</div>
        <div class="stat-value">${myVehicles.length}</div>
        <div class="stat-hint">Terdaftar atas nama Anda</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Dalam Antrean / Proses</div>
        <div class="stat-value">${activeCount}</div>
        <div class="stat-hint">Menunggu atau sedang dikerjakan</div>
      </article>
      <article class="stat-card">
        <div class="stat-label">Servis Selesai</div>
        <div class="stat-value">${doneCount}</div>
        <div class="stat-hint">Riwayat servis selesai</div>
      </article>
    </div>

    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Booking Servis &amp; Pantau Progres</h2>
          <p class="panel-sub">Ajukan booking servis baru dan pantau status pengerjaan kendaraan Anda</p>
        </div>
        <div class="toolbar-controls">
          <button type="button" class="btn btn-sm btn-secondary" id="addMyVehBtn">
            ${icon('plus')} Tambah Kendaraan
          </button>
          <button type="button" class="btn btn-sm btn-accent" id="newBookingBtn">
            ${icon('plus')} Booking Servis Baru
          </button>
        </div>
      </div>

      ${
        myVehicles.length
          ? `<div class="vehicle-grid">
              ${myVehicles
                .map((v) => {
                  const srvCount = myServices.filter((s) => s.kendaraanId === v.id).length;
                  return `
                    <article class="vehicle-card">
                      <div class="vehicle-card-top">
                        <span class="plate-badge">${escapeHtml(v.plat)}</span>
                        <span class="muted tabular" style="font-size: 0.75rem;">${srvCount}x servis</span>
                      </div>
                      <div>
                        <div class="vehicle-card-model">${escapeHtml(v.merek)} ${escapeHtml(v.model)}</div>
                        <div class="cell-secondary mono">Tahun: ${escapeHtml(v.tahun || '—')}</div>
                      </div>
                      <div class="row-actions" style="margin-top: 4px;">
                        <button type="button" class="btn btn-sm btn-accent" data-book-veh="${escapeHtml(v.id)}">
                          Booking Servis
                        </button>
                        <button type="button" class="btn btn-sm btn-secondary" data-edit-myveh="${escapeHtml(v.id)}">
                          Edit
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="empty-state">
              <p>Anda belum mendaftarkan kendaraan. Tambahkan kendaraan terlebih dahulu untuk mulai booking servis.</p>
              <button type="button" class="btn btn-accent" id="emptyAddVehBtn">${icon('plus')} Daftarkan Kendaraan Pertama</button>
            </div>`
      }

      <div class="table-wrap" style="margin-top: 12px;">
        ${renderDataTable({
          headers: [
            'Tanggal Booking',
            'Kendaraan',
            'Layanan & Keluhan',
            'Mekanik',
            'Progres',
            'Estimasi / Tagihan',
            { label: 'Aksi', align: 'right' },
          ],
          rows: serviceRows,
          emptyMessage: 'Belum ada riwayat booking servis. Klik "Booking Servis Baru" untuk memesan.',
        })}
      </div>
    </section>
  `;

  document.getElementById('addMyVehBtn')?.addEventListener('click', () => {
    openUserVehicleModal(null, () => renderPortalView(container));
  });
  document.getElementById('emptyAddVehBtn')?.addEventListener('click', () => {
    openUserVehicleModal(null, () => renderPortalView(container));
  });
  document.getElementById('newBookingBtn')?.addEventListener('click', () => {
    openUserBookingModal('', () => renderPortalView(container));
  });

  container.querySelectorAll('[data-book-veh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openUserBookingModal(btn.getAttribute('data-book-veh'), () => renderPortalView(container));
    });
  });

  container.querySelectorAll('[data-edit-myveh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openUserVehicleModal(btn.getAttribute('data-edit-myveh'), () => renderPortalView(container));
    });
  });

  container.querySelectorAll('[data-view-srv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = db.servis.find((x) => x.id === btn.getAttribute('data-view-srv'));
      openServiceReceiptModal(s);
    });
  });

  container.querySelectorAll('[data-cancel-srv]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sid = btn.getAttribute('data-cancel-srv');
      const s = db.servis.find((x) => x.id === sid);
      if (!s || s.status !== 'Menunggu') return;
      const ok = await confirmDialog({
        title: 'Batalkan Booking Servis',
        message: 'Apakah Anda yakin ingin membatalkan pengajuan booking servis ini?',
        confirmLabel: 'Ya, Batalkan',
      });
      if (!ok) return;
      s.status = 'Dibatalkan';
      saveDb();
      renderPortalView(container);
      showToast('Booking servis telah dibatalkan.');
    });
  });
}

function openUserVehicleModal(vehicleId, onSaved) {
  const db = getDb();
  const pid = ensureCustomerProfileForUser(getCurrentUser());
  const existing = vehicleId
    ? db.kendaraan.find((k) => k.id === vehicleId && k.pelangganId === pid)
    : null;
  const edit = Boolean(existing);

  openModal({
    title: edit ? 'Edit Kendaraan Saya' : 'Tambah Kendaraan Saya',
    small: true,
    html: `
      <form id="userVehicleForm">
        <div class="form-grid">
          <div class="field">
            <label for="uvPlat">Plat Nomor</label>
            <input class="input mono" id="uvPlat" name="plat" value="${escapeHtml(existing?.plat || '')}" required placeholder="BL 4567 XY" />
          </div>
          <div class="field">
            <label for="uvTahun">Tahun</label>
            <input class="input mono" id="uvTahun" name="tahun" type="number" min="1970" max="${new Date().getFullYear() + 1}" value="${escapeHtml(existing?.tahun || 2022)}" />
          </div>
          <div class="field">
            <label for="uvMerek">Merek</label>
            <input class="input" id="uvMerek" name="merek" value="${escapeHtml(existing?.merek || '')}" required placeholder="Honda / Toyota" />
          </div>
          <div class="field">
            <label for="uvModel">Model / Tipe</label>
            <input class="input" id="uvModel" name="model" value="${escapeHtml(existing?.model || '')}" required placeholder="Beat / Avanza" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="uvCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Kendaraan</button>
        </div>
      </form>
    `,
  });

  document.getElementById('uvCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('userVehicleForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const plat = normalizePlate(d.plat);
    if (!plat) {
      showToast('Plat nomor wajib diisi.');
      return;
    }
    if (db.kendaraan.some((k) => k.plat === plat && k.id !== vehicleId)) {
      showToast('Nomor plat sudah terdaftar di sistem.');
      return;
    }

    const payload = {
      plat,
      merek: d.merek.trim(),
      model: d.model.trim(),
      tahun: d.tahun ? Number(d.tahun) : null,
    };

    if (edit && existing) {
      Object.assign(existing, payload);
    } else {
      db.kendaraan.push({
        id: uid('k'),
        pelangganId: pid,
        ...payload,
      });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Kendaraan Anda berhasil disimpan.');
  });
}

function openUserBookingModal(preselectVehicleId, onSaved) {
  const db = getDb();
  const pid = ensureCustomerProfileForUser(getCurrentUser());
  const myVehicles = db.kendaraan.filter((k) => k.pelangganId === pid);

  if (!myVehicles.length) {
    showToast('Tambahkan kendaraan Anda terlebih dahulu sebelum booking servis.');
    openUserVehicleModal(null, onSaved);
    return;
  }

  openModal({
    title: 'Booking Servis Online',
    html: `
      <form id="userBookingForm">
        <div class="form-grid">
          <div class="field">
            <label for="ubVeh">Pilih Kendaraan Anda</label>
            <select class="select" id="ubVeh" name="kendaraanId" required>
              ${myVehicles
                .map(
                  (k) => `<option value="${escapeHtml(k.id)}" ${k.id === preselectVehicleId ? 'selected' : ''}>${escapeHtml(k.plat)} — ${escapeHtml(k.merek)} ${escapeHtml(k.model)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="ubTanggal">Tanggal Rencana Servis</label>
            <input class="input" id="ubTanggal" type="date" name="tanggal" min="${today()}" value="${today()}" required />
          </div>
          <div class="field full">
            <label for="ubJenis">Jenis Layanan Servis</label>
            <select class="select" id="ubJenis" name="jenis" required>
              <option value="Servis Berkala">Servis Berkala &amp; Ganti Oli</option>
              <option value="Tune Up">Tune Up Mesin</option>
              <option value="Perbaikan Rem">Perbaikan Rem &amp; Kaki-kaki</option>
              <option value="Kelistrikan">Pemeriksaan Kelistrikan / Aki</option>
              <option value="Servis Umum">Keluhan Umum / Pemeriksaan</option>
            </select>
          </div>
          <div class="field full">
            <label for="ubKeluhan">Keluhan Kendaraan</label>
            <textarea class="textarea" id="ubKeluhan" name="keluhan" required placeholder="Tuliskan keluhan atau gejala pada kendaraan Anda…"></textarea>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="ubCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Kirim Booking Servis</button>
        </div>
      </form>
    `,
  });

  document.getElementById('ubCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('userBookingForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    db.servis.push({
      id: uid('s'),
      kendaraanId: d.kendaraanId,
      mekanikId: null,
      tanggal: d.tanggal,
      keluhan: d.keluhan.trim(),
      diagnosa: 'Booking online pelanggan — menunggu pemeriksaan mekanik',
      jenis: d.jenis,
      biayaJasa: 50000,
      status: 'Menunggu',
      details: [],
      payments: [],
    });
    saveDb();
    closeModal();
    onSaved();
    showToast('Booking servis berhasil dikirim. Status Anda sekarang dalam antrean.');
  });
}
