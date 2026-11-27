import { icon } from '../components/icons.js';
import { closeModal, openModal } from '../components/modal.js';
import { renderDataTable } from '../components/table.js';
import { showToast } from '../components/toast.js';
import { hashPassword, makeSalt } from '../core/crypto.js';
import { ROLE_CONFIG } from '../core/rbac.js';
import { getCurrentUser, getCustomerName, getDb, saveDb } from '../core/store.js';
import { escapeHtml, today, uid } from '../core/utils.js';

let searchTerm = '';

function roleTagHtml(role) {
  const cls = role === 'admin' ? 'wait' : role === 'operator' ? 'work' : 'done';
  const label = ROLE_CONFIG[role]?.label || role;
  return `<span class="status-tag ${cls}">${escapeHtml(label)}</span>`;
}

export function renderUsersView(container) {
  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-heading">
        <h2>Manajemen Akun &amp; Hak Akses</h2>
        <p>Buat dan kelola akun untuk setiap Admin, Operator, dan Pelanggan</p>
      </div>
      <div class="toolbar-controls">
        <div class="search-box">
          ${icon('search')}
          <input
            type="search"
            class="input"
            id="searchPengguna"
            value="${escapeHtml(searchTerm)}"
            placeholder="Cari username, nama, peran…"
          />
        </div>
        <button type="button" class="btn btn-accent" id="addUserBtn">
          ${icon('plus')} Buat Akun Baru
        </button>
      </div>
    </div>

    <section class="panel">
      <div class="table-wrap" id="usersTableWrap"></div>
    </section>
  `;

  const refreshTable = () => {
    const wrap = document.getElementById('usersTableWrap');
    if (!wrap) return;
    const db = getDb();
    const currentUser = getCurrentUser();
    const q = searchTerm.trim().toLowerCase();

    const filtered = db.users.filter((u) => {
      if (!q) return true;
      const roleLabel = ROLE_CONFIG[u.role]?.label || u.role;
      return `${u.username} ${u.nama} ${u.role} ${roleLabel}`.toLowerCase().includes(q);
    });

    const rows = filtered.map((u) => {
      const isSelf = u.id === currentUser?.id;
      return `
        <tr>
          <td><strong class="mono">@${escapeHtml(u.username)}</strong></td>
          <td>${escapeHtml(u.nama)}</td>
          <td>${roleTagHtml(u.role)}</td>
          <td>${u.pelangganId ? escapeHtml(getCustomerName(u.pelangganId)) : '<span class="muted">—</span>'}</td>
          <td>
            <span class="status-tag ${u.aktif ? 'done' : 'cancel'}">
              ${u.aktif ? 'Aktif' : 'Nonaktif'}
            </span>
          </td>
          <td class="text-right">
            <div class="row-actions" style="justify-content: flex-end;">
              <button type="button" class="btn btn-sm btn-secondary" data-edit-user="${escapeHtml(u.id)}">
                Edit / Reset Password
              </button>
              ${
                !isSelf
                  ? `<button type="button" class="btn btn-sm btn-danger" data-toggle-user="${escapeHtml(u.id)}">
                      ${u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>`
                  : '<span class="muted" style="font-size: 0.75rem; padding: 0 6px;">Akun Anda</span>'
              }
            </div>
          </td>
        </tr>
      `;
    });

    wrap.innerHTML = renderDataTable({
      headers: [
        'Username',
        'Nama Lengkap',
        'Peran',
        'Profil Pelanggan',
        'Status',
        { label: 'Aksi', align: 'right' },
      ],
      rows,
      emptyMessage: 'Tidak ada akun pengguna yang cocok.',
    });

    wrap.querySelectorAll('[data-edit-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openUserAccountModal(btn.getAttribute('data-edit-user'), refreshTable);
      });
    });

    wrap.querySelectorAll('[data-toggle-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-user');
        if (targetId === currentUser?.id) return;
        const target = db.users.find((x) => x.id === targetId);
        if (!target) return;
        target.aktif = !target.aktif;
        saveDb();
        refreshTable();
        showToast(`Akun @${target.username} ${target.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`);
      });
    });
  };

  refreshTable();

  document.getElementById('searchPengguna')?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    refreshTable();
  });

  document.getElementById('addUserBtn')?.addEventListener('click', () => {
    openUserAccountModal(null, refreshTable);
  });
}

function openUserAccountModal(userId, onSaved) {
  const db = getDb();
  const currentUser = getCurrentUser();
  const existing = userId ? db.users.find((u) => u.id === userId) : null;
  const edit = Boolean(existing);
  const isSelf = existing && existing.id === currentUser?.id;

  openModal({
    title: edit ? `Edit Akun @${existing.username}` : 'Buat Akun Pengguna Baru',
    small: true,
    html: `
      <form id="accountForm">
        <div class="form-grid">
          <div class="field">
            <label for="accUsername">Username</label>
            <input
              class="input mono"
              id="accUsername"
              name="username"
              value="${escapeHtml(existing?.username || '')}"
              ${edit ? 'readonly style="background: var(--bg-subtle);"' : 'required'}
              placeholder="Username login unik"
            />
          </div>
          <div class="field">
            <label for="accRole">Peran (Role)</label>
            <select class="select" id="accRole" name="role" ${isSelf ? 'disabled' : ''}>
              <option value="user" ${existing?.role === 'user' ? 'selected' : ''}>Pelanggan (User Biasa)</option>
              <option value="operator" ${existing?.role === 'operator' ? 'selected' : ''}>Operator Bengkel</option>
              <option value="admin" ${existing?.role === 'admin' ? 'selected' : ''}>Administrator</option>
            </select>
          </div>
          <div class="field full">
            <label for="accNama">Nama Lengkap</label>
            <input class="input" id="accNama" name="nama" value="${escapeHtml(existing?.nama || '')}" required placeholder="Nama lengkap pengguna" />
          </div>
          <div class="field full">
            <label for="accPass">${edit ? 'Password Baru (Kosongkan jika tidak mengubah)' : 'Password'}</label>
            <input class="input" id="accPass" name="password" type="password" ${edit ? '' : 'required'} placeholder="Minimal 6 karakter" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="accCancelBtn">Batal</button>
          <button type="submit" class="btn btn-accent">Simpan Akun</button>
        </div>
      </form>
    `,
  });

  document.getElementById('accCancelBtn')?.addEventListener('click', closeModal);

  document.getElementById('accountForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    const uname = d.username.trim().toLowerCase();
    const role = isSelf ? existing.role : d.role;

    if (!edit && !/^[a-z0-9_.-]{3,20}$/.test(uname)) {
      showToast('Username harus 3–20 karakter (huruf kecil, angka, titik, underscore).');
      return;
    }
    if (!edit && db.users.some((u) => u.username.toLowerCase() === uname)) {
      showToast('Username sudah terdaftar.');
      return;
    }
    if (d.password && d.password.length < 6) {
      showToast('Password minimal 6 karakter.');
      return;
    }

    if (edit && existing) {
      existing.nama = d.nama.trim();
      existing.role = role;
      if (role === 'user' && !existing.pelangganId) {
        const pid = uid('p');
        db.pelanggan.push({ id: pid, nama: existing.nama, telepon: '-', alamat: '-' });
        existing.pelangganId = pid;
      }
      if (d.password) {
        existing.salt = makeSalt();
        existing.hash = await hashPassword(d.password, existing.salt);
      }
    } else {
      let pelangganId = null;
      if (role === 'user') {
        pelangganId = uid('p');
        db.pelanggan.push({ id: pelangganId, nama: d.nama.trim(), telepon: '-', alamat: '-' });
      }
      const salt = makeSalt();
      const hash = await hashPassword(d.password, salt);
      db.users.push({
        id: uid('u'),
        username: uname,
        nama: d.nama.trim(),
        role,
        pelangganId,
        salt,
        hash,
        aktif: true,
        createdAt: today(),
      });
    }

    saveDb();
    closeModal();
    onSaved();
    showToast('Data akun pengguna berhasil disimpan.');
  });
}
