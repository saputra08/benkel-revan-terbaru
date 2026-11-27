import { icon } from '../components/icons.js';
import { closeModal, confirmDialog, openModal } from '../components/modal.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import { getDb, saveDb } from '../core/store.js';
import { escapeHtml, uid } from '../core/utils.js';

let searchTerm = '';

export function renderMechanicsView(container) {
  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Tim Mekanik</h2>
        <p>Kelola data mekanik yang menangani pengerjaan servis bengkel</p>
      </div>
      <div class="toolbar-controls">
        <div class="search-box">
          ${icon('search')}
          <input
            type="search"
            class="input"
            id="searchMekanik"
            value="${escapeHtml(searchTerm)}"
            placeholder="Cari nama atau keahlian…"
          />
        </div>
        <button type="button" class="btn btn-accent" id="addMechanicBtn">
          ${icon('plus')} Tambah Mekanik
        </button>
      </div>
    </div>

    <section class="panel">
      <div class="table-wrap" id="mechanicsTableWrap"></div>
    </section>
  `;

  const refreshTable = () => {
    const wrap = document.getElementById('mechanicsTableWrap');
    if (!wrap) return;
    const db = getDb();
    const q = searchTerm.trim().toLowerCase();

    const filtered = db.mekanik.filter((m) => {
      if (!q) return true;
      return `${m.nama} ${m.keahlian} ${m.telepon}`.toLowerCase().includes(q);
    });

    const rows = filtered.map((m) => {
      const assignedCount = db.servis.filter((s) => s.mekanikId === m.id && s.status !== 'Dibatalkan').length;
      return `
        <tr>
          <td><strong>${escapeHtml(m.nama)}</strong></td>
          <td class="mono">${escapeHtml(m.telepon || '—')}</td>
          <td>${escapeHtml(m.keahlian || '—')}</td>
          <td class="tabular">${assignedCount} servis</td>
          <td>
            <span class="status-tag ${m.aktif ? 'done' : 'wait'}">
              ${m.aktif ? 'Aktif' : 'Nonaktif'}
            </span>
          </td>
          <td class="text-right">
            <div class="row-actions" style="justify-content: flex-end;">
              <button type="button" class="btn btn-sm btn-secondary" data-edit-mech="${escapeHtml(m.id)}">Edit</button>
              <button type="button" class="btn btn-sm btn-danger" data-del-mech="${escapeHtml(m.id)}">
                ${m.aktif ? 'Nonaktifkan' : 'Hapus'}
              </button>
            </div>
          </td>
        </tr>
      `;
    });

    wrap.innerHTML = renderDataTable({
      headers: [
        'Nama Mekanik',
        'Telepon',
        'Keahlian',
        'Penugasan',
        'Status',
        { label: 'Aksi', align: 'right' },
      ],
      rows,
      emptyMessage: 'Belum ada data mekanik.',
    });

    wrap.querySelectorAll('[data-edit-mech]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openMechanicFormModal(btn.getAttribute('data-edit-mech'), refreshTable);
      });
    });

    wrap.querySelectorAll('[data-del-mech]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mid = btn.getAttribute('data-del-mech');
        const currentDb = getDb();
        const mech = currentDb.mekanik.find((x) => x.id === mid);
        if (!mech) return;

        if (currentDb.servis.some((s) => s.mekanikId === mid)) {
          mech.aktif = !mech.aktif;
          saveDb();
          refreshTable();
          showToast(
            mech.aktif
              ? `Mekanik ${mech.nama} diaktifkan kembali.`
              : `Mekanik ${mech.nama} dinonaktifkan karena memiliki riwayat servis.`
          );
          return;
        }

        const ok = await confirmDialog({
          title: 'Hapus Data Mekanik',
          message: `Yakin ingin menghapus ${mech.nama} secara permanen?`,
          confirmLabel: 'Hapus',
        });
        if (!ok) return;
        currentDb.mekanik = currentDb.mekanik.filter((x) => x.id !== mid);
        saveDb();
        refreshTable();
        showToast('Data mekanik berhasil dihapus.');
      });
    });
  };

  refreshTable();

  document.getElementById('searchMekanik')?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    refreshTable();
  });

  document.getElementById('addMechanicBtn')?.addEventListener('click', () => {
    openMechanicFormModal(null, refreshTable);
  });
}

function openMechanicFormModal(mechanicId, onSaved) {
  const db = getDb();
  const existing = mechanicId ? db.mekanik.find((m) => m.id === mechanicId) : null;
  const edit = Boolean(existing);

  openModal({
    title: edit ? 'Edit Data Mekanik' : 'Tambah Mekanik Baru',
    small: true,
    html: `
      <form id="mechanicForm">
        <div class="form-grid">
          <div class="field full">
            <label for="mechNama">Nama Mekanik</label>
            <input class="input" id="mechNama" name="nama" value="${escapeHtml(existing?.nama || '')}" required />
          </div>
          <div class="field full">
            <label for="mechTelp">Nomor Telepon</label>
            <input class="input" id="mechTelp" name="telepon" value="${escapeHtml(existing?.telepon || '')}" placeholder="0813-xxxx-xxxx" />
          </div>
          <div class="field full">
            <label for="mechSkill">Keahlian</label>
            <input class="input" id="mechSkill" name="keahlian" value="${escapeHtml(existing?.keahlian || '')}" placeholder="Mesin, Kelistrikan, Rem…" />
          </div>
          <div class="field full">
            <label for="mechAktif">Status</label>
            <select class="select" id="mechAktif" name="aktif">
              <option value="true" ${existing?.aktif !== false ? 'selected' : ''}>Aktif</option>
              <option value="false" ${existing?.aktif === false ? 'selected' : ''}>Nonaktif</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="mechCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Data</button>
        </div>
      </form>
    `,
  });

  document.getElementById('mechCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('mechanicForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const payload = {
      nama: d.nama.trim(),
      telepon: d.telepon.trim() || '-',
      keahlian: d.keahlian.trim() || '-',
      aktif: d.aktif === 'true',
    };

    if (edit && existing) {
      Object.assign(existing, payload);
    } else {
      db.mekanik.push({ id: uid('m'), ...payload });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Data mekanik berhasil disimpan.');
  });
}
