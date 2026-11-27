import { icon } from '../components/icons.js';
import { closeModal, confirmDialog, openModal } from '../components/modal.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import { isAdmin } from '../core/rbac.js';
import { getCurrentUser, getDb, saveDb } from '../core/store.js';
import { escapeHtml, normalizePlate, uid } from '../core/utils.js';

let searchTerm = '';

export function renderCustomersView(container) {
  const admin = isAdmin(getCurrentUser());

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Data Pelanggan</h2>
        <p>Kelola identitas pelanggan dan daftarkan unit kendaraan mereka</p>
      </div>
      <div class="toolbar-controls">
        <div class="search-box">
          ${icon('search')}
          <input
            type="search"
            class="input"
            id="searchPelanggan"
            value="${escapeHtml(searchTerm)}"
            placeholder="Cari nama, telepon, alamat…"
          />
        </div>
        <button type="button" class="btn btn-accent" id="addCustomerBtn">
          ${icon('plus')} Tambah Pelanggan
        </button>
      </div>
    </div>

    <section class="panel">
      <div class="table-wrap" id="customersTableWrap"></div>
    </section>
  `;

  const refreshTable = () => {
    const wrap = document.getElementById('customersTableWrap');
    if (!wrap) return;
    const db = getDb();
    const q = searchTerm.trim().toLowerCase();

    const filtered = db.pelanggan.filter((p) => {
      if (!q) return true;
      return `${p.nama} ${p.telepon} ${p.alamat}`.toLowerCase().includes(q);
    });

    const rows = filtered.map((p) => {
      const linkedUser = db.users.find((u) => u.pelangganId === p.id);
      const unitCount = db.kendaraan.filter((k) => k.pelangganId === p.id).length;
      return `
        <tr>
          <td><strong>${escapeHtml(p.nama)}</strong></td>
          <td class="mono">${escapeHtml(p.telepon || '—')}</td>
          <td class="cell-ellipsis">${escapeHtml(p.alamat || '—')}</td>
          <td>
            ${
              linkedUser
                ? `<span class="status-tag done mono">@${escapeHtml(linkedUser.username)}</span>`
                : '<span class="muted">Offline</span>'
            }
          </td>
          <td class="tabular">${unitCount} unit</td>
          <td class="text-right">
            <div class="row-actions" style="justify-content: flex-end;">
              <button type="button" class="btn btn-sm btn-secondary" data-edit-cust="${escapeHtml(p.id)}">Edit</button>
              <button type="button" class="btn btn-sm btn-secondary" data-add-veh="${escapeHtml(p.id)}">${icon('plus')} Kendaraan</button>
              ${
                admin
                  ? `<button type="button" class="btn btn-sm btn-danger" data-del-cust="${escapeHtml(p.id)}">Hapus</button>`
                  : ''
              }
            </div>
          </td>
        </tr>
      `;
    });

    wrap.innerHTML = renderDataTable({
      headers: [
        'Nama Pelanggan',
        'Telepon',
        'Alamat',
        'Akun Login',
        'Kendaraan',
        { label: 'Aksi', align: 'right' },
      ],
      rows,
      emptyMessage: 'Belum ada data pelanggan yang sesuai.',
    });

    wrap.querySelectorAll('[data-edit-cust]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openCustomerFormModal(btn.getAttribute('data-edit-cust'), refreshTable);
      });
    });

    wrap.querySelectorAll('[data-add-veh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openQuickVehicleModal(btn.getAttribute('data-add-veh'), refreshTable);
      });
    });

    wrap.querySelectorAll('[data-del-cust]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-del-cust');
        const currentDb = getDb();
        if (currentDb.kendaraan.some((k) => k.pelangganId === pid)) {
          showToast('Tidak dapat menghapus: pelanggan masih memiliki kendaraan terdaftar.');
          return;
        }
        const ok = await confirmDialog({
          title: 'Hapus Data Pelanggan',
          message: 'Yakin ingin menghapus data pelanggan ini secara permanen?',
          confirmLabel: 'Hapus',
        });
        if (!ok) return;
        currentDb.pelanggan = currentDb.pelanggan.filter((p) => p.id !== pid);
        saveDb();
        refreshTable();
        showToast('Data pelanggan berhasil dihapus.');
      });
    });
  };

  refreshTable();

  document.getElementById('searchPelanggan')?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    refreshTable();
  });

  document.getElementById('addCustomerBtn')?.addEventListener('click', () => {
    openCustomerFormModal(null, refreshTable);
  });
}

function openCustomerFormModal(customerId, onSaved) {
  const db = getDb();
  const existing = customerId ? db.pelanggan.find((p) => p.id === customerId) : null;
  const edit = Boolean(existing);

  openModal({
    title: edit ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru',
    small: true,
    html: `
      <form id="customerForm">
        <div class="form-grid">
          <div class="field full">
            <label for="custNama">Nama Lengkap</label>
            <input class="input" id="custNama" name="nama" value="${escapeHtml(existing?.nama || '')}" required />
          </div>
          <div class="field full">
            <label for="custTelp">Nomor Telepon</label>
            <input class="input" id="custTelp" name="telepon" value="${escapeHtml(existing?.telepon || '')}" placeholder="0812-xxxx-xxxx" />
          </div>
          <div class="field full">
            <label for="custAlamat">Alamat</label>
            <textarea class="textarea" id="custAlamat" name="alamat">${escapeHtml(existing?.alamat || '')}</textarea>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="custCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Data</button>
        </div>
      </form>
    `,
  });

  document.getElementById('custCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('customerForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const nama = d.nama.trim();
    if (!nama) {
      showToast('Nama pelanggan wajib diisi.');
      return;
    }

    if (edit && existing) {
      existing.nama = nama;
      existing.telepon = d.telepon.trim() || '-';
      existing.alamat = d.alamat.trim() || '-';
    } else {
      db.pelanggan.push({
        id: uid('p'),
        nama,
        telepon: d.telepon.trim() || '-',
        alamat: d.alamat.trim() || '-',
      });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Data pelanggan berhasil disimpan.');
  });
}

function openQuickVehicleModal(customerId, onSaved) {
  const db = getDb();
  const customer = db.pelanggan.find((p) => p.id === customerId);
  if (!customer) return;

  openModal({
    title: `Tambah Kendaraan · ${customer.nama}`,
    small: true,
    html: `
      <form id="quickVehForm">
        <div class="form-grid">
          <div class="field">
            <label for="qvPlat">Plat Nomor</label>
            <input class="input mono" id="qvPlat" name="plat" required placeholder="Contoh: BL 7788 ZZ" />
          </div>
          <div class="field">
            <label for="qvTahun">Tahun</label>
            <input class="input mono" id="qvTahun" name="tahun" type="number" min="1950" max="${new Date().getFullYear() + 1}" value="2022" />
          </div>
          <div class="field">
            <label for="qvMerek">Merek</label>
            <input class="input" id="qvMerek" name="merek" required placeholder="Honda / Toyota" />
          </div>
          <div class="field">
            <label for="qvModel">Model</label>
            <input class="input" id="qvModel" name="model" required placeholder="Beat / Avanza" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="qvCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Kendaraan</button>
        </div>
      </form>
    `,
  });

  document.getElementById('qvCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('quickVehForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const plat = normalizePlate(d.plat);
    if (!plat) {
      showToast('Plat nomor wajib diisi.');
      return;
    }
    if (db.kendaraan.some((k) => k.plat === plat)) {
      showToast('Plat nomor sudah terdaftar di sistem.');
      return;
    }

    db.kendaraan.push({
      id: uid('k'),
      pelangganId: customerId,
      plat,
      merek: d.merek.trim(),
      model: d.model.trim(),
      tahun: d.tahun ? Number(d.tahun) : null,
    });
    saveDb();
    closeModal();
    onSaved();
    showToast(`Kendaraan berhasil ditambahkan untuk ${customer.nama}.`);
  });
}
