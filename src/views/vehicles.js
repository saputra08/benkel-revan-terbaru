import { icon } from '../components/icons.js';
import { closeModal, confirmDialog, openModal } from '../components/modal.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import { getCustomerName, getDb, saveDb } from '../core/store.js';
import {
  calcServiceTotal,
  escapeHtml,
  formatRupiah,
  normalizePlate,
  statusTagHtml,
  uid,
} from '../core/utils.js';

let searchTerm = '';

export function renderVehiclesView(container) {
  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Data Kendaraan</h2>
        <p>Plat nomor, identitas unit kendaraan, dan catatan riwayat servis</p>
      </div>
      <div class="toolbar-controls">
        <div class="search-box">
          ${icon('search')}
          <input
            type="search"
            class="input"
            id="searchKendaraan"
            value="${escapeHtml(searchTerm)}"
            placeholder="Cari plat, merek, pemilik…"
          />
        </div>
        <button type="button" class="btn btn-accent" id="addVehicleBtn">
          ${icon('plus')} Tambah Kendaraan
        </button>
      </div>
    </div>

    <section class="panel">
      <div class="table-wrap" id="vehiclesTableWrap"></div>
    </section>
  `;

  const refreshTable = () => {
    const wrap = document.getElementById('vehiclesTableWrap');
    if (!wrap) return;
    const db = getDb();
    const q = searchTerm.trim().toLowerCase();

    const filtered = db.kendaraan.filter((k) => {
      if (!q) return true;
      return `${k.plat} ${k.merek} ${k.model} ${getCustomerName(k.pelangganId)}`
        .toLowerCase()
        .includes(q);
    });

    const rows = filtered.map((k) => {
      const historyCount = db.servis.filter((s) => s.kendaraanId === k.id).length;
      return `
        <tr>
          <td><strong class="mono">${escapeHtml(k.plat)}</strong></td>
          <td>${escapeHtml(k.merek)} ${escapeHtml(k.model)}</td>
          <td class="mono">${escapeHtml(k.tahun || '—')}</td>
          <td>${escapeHtml(getCustomerName(k.pelangganId))}</td>
          <td>
            <button type="button" class="link-btn" data-veh-history="${escapeHtml(k.id)}">
              Lihat riwayat (${historyCount})
            </button>
          </td>
          <td class="text-right">
            <div class="row-actions" style="justify-content: flex-end;">
              <button type="button" class="btn btn-sm btn-secondary" data-edit-veh="${escapeHtml(k.id)}">Edit</button>
              <button type="button" class="btn btn-sm btn-danger" data-del-veh="${escapeHtml(k.id)}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    });

    wrap.innerHTML = renderDataTable({
      headers: [
        'Plat Nomor',
        'Kendaraan',
        'Tahun',
        'Pemilik',
        'Riwayat',
        { label: 'Aksi', align: 'right' },
      ],
      rows,
      emptyMessage: 'Belum ada data kendaraan yang sesuai.',
    });

    wrap.querySelectorAll('[data-veh-history]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openVehicleHistoryModal(btn.getAttribute('data-veh-history'));
      });
    });

    wrap.querySelectorAll('[data-edit-veh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openVehicleFormModal(btn.getAttribute('data-edit-veh'), refreshTable);
      });
    });

    wrap.querySelectorAll('[data-del-veh]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const kid = btn.getAttribute('data-del-veh');
        const currentDb = getDb();
        if (currentDb.servis.some((s) => s.kendaraanId === kid)) {
          showToast('Tidak dapat menghapus: kendaraan memiliki riwayat servis.');
          return;
        }
        const ok = await confirmDialog({
          title: 'Hapus Data Kendaraan',
          message: 'Yakin ingin menghapus data kendaraan ini secara permanen?',
          confirmLabel: 'Hapus',
        });
        if (!ok) return;
        currentDb.kendaraan = currentDb.kendaraan.filter((k) => k.id !== kid);
        saveDb();
        refreshTable();
        showToast('Data kendaraan berhasil dihapus.');
      });
    });
  };

  refreshTable();

  document.getElementById('searchKendaraan')?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    refreshTable();
  });

  document.getElementById('addVehicleBtn')?.addEventListener('click', () => {
    openVehicleFormModal(null, refreshTable);
  });
}

function openVehicleFormModal(vehicleId, onSaved) {
  const db = getDb();
  if (!db.pelanggan.length) {
    showToast('Tambahkan data pelanggan terlebih dahulu.');
    return;
  }

  const existing = vehicleId ? db.kendaraan.find((k) => k.id === vehicleId) : null;
  const edit = Boolean(existing);

  openModal({
    title: edit ? 'Edit Data Kendaraan' : 'Tambah Kendaraan Baru',
    html: `
      <form id="vehicleForm">
        <div class="form-grid">
          <div class="field">
            <label for="vehPlat">Plat Nomor</label>
            <input class="input mono" id="vehPlat" name="plat" value="${escapeHtml(existing?.plat || '')}" required placeholder="BL 1234 AB" />
          </div>
          <div class="field">
            <label for="vehTahun">Tahun</label>
            <input class="input mono" id="vehTahun" name="tahun" type="number" min="1950" max="${new Date().getFullYear() + 1}" value="${escapeHtml(existing?.tahun || 2022)}" />
          </div>
          <div class="field">
            <label for="vehMerek">Merek</label>
            <input class="input" id="vehMerek" name="merek" value="${escapeHtml(existing?.merek || '')}" required placeholder="Honda / Toyota" />
          </div>
          <div class="field">
            <label for="vehModel">Model / Tipe</label>
            <input class="input" id="vehModel" name="model" value="${escapeHtml(existing?.model || '')}" required placeholder="Vario 125 / Avanza" />
          </div>
          <div class="field full">
            <label for="vehOwner">Pemilik Kendaraan</label>
            <select class="select" id="vehOwner" name="pelangganId" required>
              ${db.pelanggan
                .map(
                  (p) => `<option value="${escapeHtml(p.id)}" ${existing?.pelangganId === p.id ? 'selected' : ''}>${escapeHtml(p.nama)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="vehCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Kendaraan</button>
        </div>
      </form>
    `,
  });

  document.getElementById('vehCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('vehicleForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const plat = normalizePlate(d.plat);
    if (!plat) {
      showToast('Plat nomor wajib diisi.');
      return;
    }
    if (db.kendaraan.some((k) => k.plat === plat && k.id !== vehicleId)) {
      showToast('Plat nomor sudah terdaftar di sistem.');
      return;
    }

    const payload = {
      plat,
      merek: d.merek.trim(),
      model: d.model.trim(),
      tahun: d.tahun ? Number(d.tahun) : null,
      pelangganId: d.pelangganId,
    };

    if (edit && existing) {
      Object.assign(existing, payload);
    } else {
      db.kendaraan.push({ id: uid('k'), ...payload });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Data kendaraan berhasil disimpan.');
  });
}

function openVehicleHistoryModal(vehicleId) {
  const db = getDb();
  const v = db.kendaraan.find((k) => k.id === vehicleId);
  if (!v) return;

  const history = db.servis
    .filter((s) => s.kendaraanId === vehicleId)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const rows = history.map(
    (s) => `
    <tr>
      <td class="mono">${escapeHtml(s.tanggal)}</td>
      <td class="cell-ellipsis">${escapeHtml(s.keluhan)}</td>
      <td class="cell-ellipsis">${escapeHtml(s.diagnosa || '—')}</td>
      <td>${statusTagHtml(s.status)}</td>
      <td class="mono text-right">${formatRupiah(calcServiceTotal(s))}</td>
    </tr>
  `
  );

  openModal({
    title: `Riwayat Servis · ${v.plat}`,
    html: `
      <p style="font-size: 0.875rem; margin-bottom: 14px;">
        <strong>${escapeHtml(v.merek)} ${escapeHtml(v.model)}</strong> · Pemilik: <strong>${escapeHtml(getCustomerName(v.pelangganId))}</strong>
      </p>
      <div class="table-wrap">
        ${renderDataTable({
          headers: [
            'Tanggal',
            'Keluhan',
            'Diagnosa',
            'Status',
            { label: 'Total', align: 'right' },
          ],
          rows,
          emptyMessage: 'Kendaraan ini belum memiliki catatan servis.',
        })}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-accent" id="vhCloseBtn">Tutup</button>
      </div>
    `,
  });

  document.getElementById('vhCloseBtn')?.addEventListener('click', closeModal);
}
