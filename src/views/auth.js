import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { hashPassword, makeSalt, verifyPassword } from '../core/crypto.js';
import { ROLE_CONFIG } from '../core/rbac.js';
import { getDb, saveDb, setCurrentUser } from '../core/store.js';
import { escapeHtml, today, uid } from '../core/utils.js';

export function renderAuthScreen(rootEl, { onAuthenticated }) {
  let activeTab = 'login';
  let passwordVisible = false;

  rootEl.innerHTML = `
    <div class="auth-shell">
      <div class="auth-container">
        <aside class="auth-aside">
          <div>
            <div class="auth-brand">
              <div class="auth-logo">${icon('brand')}</div>
              <div>
                <div class="auth-brand-name">AUTORA</div>
                <div class="auth-brand-sub">Sistem Manajemen Bengkel</div>
              </div>
            </div>

            <div class="auth-hero-copy" style="margin-top: 28px;">
              <h1>Operasional bengkel terstruktur dalam satu sistem</h1>
              <p>
                Kelola antrean servis, penugasan mekanik, profil pelanggan, booking online,
                dan rekonsiliasi pembayaran dengan kontrol akses berbasis peran.
              </p>
            </div>
          </div>

          <div class="demo-box" id="demoBox">
            <div class="demo-box-title">Kebijakan Akses Sistem</div>
            <div class="demo-accounts">
              <div class="demo-item">
                <div class="demo-item-info">
                  <div class="demo-item-head">
                    <strong>Admin &amp; Operator</strong>
                    <span class="status-tag wait">Privat</span>
                  </div>
                  <div class="demo-item-desc">
                    Akun pengelola bersifat privat. Masuk secara manual menggunakan username dan password resmi Anda.
                  </div>
                </div>
              </div>

              <div class="demo-item" style="background: rgba(255, 255, 255, 0.04);">
                <div class="demo-item-info">
                  <div class="demo-item-head">
                    <strong>Pelanggan Bengkel</strong>
                    <span class="status-tag done">Daftar Mandiri</span>
                  </div>
                  <div class="demo-item-desc">
                    Pelanggan baru wajib mendaftar akun pribadi agar data kendaraan dan riwayat servis tetap terisolasi.
                  </div>
                </div>
                <div class="demo-item-actions">
                  <button type="button" class="btn-demo" id="asideRegisterBtn">Daftar</button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section class="auth-main">
          <div class="segmented-tabs" role="tablist">
            <button type="button" class="segmented-tab active" id="tabLogin" role="tab" aria-selected="true">Masuk Akun</button>
            <button type="button" class="segmented-tab" id="tabRegister" role="tab" aria-selected="false">Daftar Pelanggan</button>
          </div>

          <h2 id="authTitle" style="font-size: 1.375rem; font-weight: 700; margin-bottom: 4px;">Masuk ke Sistem AUTORA</h2>
          <p id="authDesc" class="muted" style="font-size: 0.875rem; margin-bottom: 20px;">
            Masukkan username dan password akun Anda untuk masuk ke sistem.
          </p>

          <form id="authForm" novalidate>
            <div class="form-grid" id="authFieldsContainer"></div>

            <div class="form-error" id="authError" role="alert" hidden></div>

            <button type="submit" class="btn btn-accent" id="authSubmit" style="width: 100%; margin-top: 18px;">
              Masuk ke AUTORA
            </button>
          </form>

          <p class="footer-note" style="margin-top: 16px;">
            Belum punya akun pelanggan? Pilih tab <strong>Daftar Pelanggan</strong> di atas.
          </p>
        </section>
      </div>
    </div>
  `;

  const tabLogin = document.getElementById('tabLogin');
  const tabRegister = document.getElementById('tabRegister');
  const asideRegisterBtn = document.getElementById('asideRegisterBtn');
  const authForm = document.getElementById('authForm');
  const fieldsContainer = document.getElementById('authFieldsContainer');
  const authError = document.getElementById('authError');
  const authTitle = document.getElementById('authTitle');
  const authDesc = document.getElementById('authDesc');
  const authSubmit = document.getElementById('authSubmit');

  function showError(msg) {
    if (!authError) return;
    authError.textContent = msg;
    authError.hidden = false;
  }

  function clearError() {
    if (authError) authError.hidden = true;
  }

  function renderFields() {
    if (!fieldsContainer) return;
    passwordVisible = false;
    const isReg = activeTab === 'register';

    if (isReg) {
      fieldsContainer.innerHTML = `
        <div class="field full">
          <label for="regName">Nama Lengkap</label>
          <input class="input" id="regName" name="nama" autocomplete="name" required placeholder="Contoh: Raka Wijaya" />
        </div>

        <div class="field full">
          <label for="regPhone">Nomor Telepon / WhatsApp</label>
          <input class="input" id="regPhone" name="telepon" type="tel" autocomplete="tel" required placeholder="Contoh: 0812-3456-7890" />
        </div>

        <div class="field full">
          <label for="authUser">Username</label>
          <input class="input" id="authUser" name="username" autocomplete="username" required placeholder="Masukkan username" />
        </div>

        <div class="field full">
          <label for="authPass">Password</label>
          <div class="password-wrap">
            <input class="input" id="authPass" name="password" type="password" autocomplete="new-password" required placeholder="Minimal 6 karakter" />
            <button type="button" class="password-toggle" id="togglePassBtn" aria-label="Tampilkan password">
              ${icon('eye')}
            </button>
          </div>
        </div>

        <div class="field full">
          <label for="authConfirm">Ulangi Password</label>
          <input class="input" id="authConfirm" name="confirm" type="password" autocomplete="new-password" required placeholder="Ulangi password" />
        </div>
      `;
    } else {
      fieldsContainer.innerHTML = `
        <div class="field full">
          <label for="authUser">Username</label>
          <input class="input" id="authUser" name="username" autocomplete="username" required placeholder="Masukkan username" />
        </div>

        <div class="field full">
          <label for="authPass">Password</label>
          <div class="password-wrap">
            <input class="input" id="authPass" name="password" type="password" autocomplete="current-password" required placeholder="Masukkan password" />
            <button type="button" class="password-toggle" id="togglePassBtn" aria-label="Tampilkan password">
              ${icon('eye')}
            </button>
          </div>
        </div>
      `;
    }

    const authPass = document.getElementById('authPass');
    const togglePassBtn = document.getElementById('togglePassBtn');
    togglePassBtn?.addEventListener('click', () => {
      passwordVisible = !passwordVisible;
      if (authPass) authPass.type = passwordVisible ? 'text' : 'password';
      togglePassBtn.innerHTML = icon(passwordVisible ? 'eyeOff' : 'eye');
      togglePassBtn.setAttribute(
        'aria-label',
        passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'
      );
    });
  }

  function switchTab(tab) {
    activeTab = tab;
    const isReg = tab === 'register';
    tabLogin?.classList.toggle('active', !isReg);
    tabRegister?.classList.toggle('active', isReg);
    tabLogin?.setAttribute('aria-selected', String(!isReg));
    tabRegister?.setAttribute('aria-selected', String(isReg));

    if (authTitle) {
      authTitle.textContent = isReg ? 'Daftar Akun Pelanggan Baru' : 'Masuk ke Sistem AUTORA';
    }
    if (authDesc) {
      authDesc.textContent = isReg
        ? 'Lengkapi nama lengkap, nomor telepon, username, dan password untuk membuat akun pribadi.'
        : 'Masukkan username dan password akun Anda untuk masuk ke sistem.';
    }
    if (authSubmit) {
      authSubmit.textContent = isReg ? 'Daftar & Masuk Sekarang' : 'Masuk ke AUTORA';
    }
    renderFields();
    clearError();
  }

  async function attemptLogin(username, password) {
    const db = getDb();
    const user = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    if (!user) {
      showError('Username tidak ditemukan.');
      return;
    }
    if (!user.aktif) {
      showError('Akun ini sedang dinonaktifkan oleh pengelola.');
      return;
    }
    const valid = await verifyPassword(password, user.salt, user.hash);
    if (!valid) {
      showError('Password yang dimasukkan salah.');
      return;
    }
    setCurrentUser(user);
    showToast(`Berhasil masuk sebagai ${user.nama} (${ROLE_CONFIG[user.role].label})`);
    onAuthenticated(user);
  }

  tabLogin?.addEventListener('click', () => switchTab('login'));
  tabRegister?.addEventListener('click', () => switchTab('register'));

  asideRegisterBtn?.addEventListener('click', () => {
    switchTab('register');
    document.getElementById('regName')?.focus();
  });

  authForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const username = (document.getElementById('authUser')?.value || '').trim().toLowerCase();
    const password = document.getElementById('authPass')?.value || '';

    if (activeTab === 'register') {
      const nama = (document.getElementById('regName')?.value || '').trim();
      const telepon = (document.getElementById('regPhone')?.value || '').trim();
      const confirmPass = document.getElementById('authConfirm')?.value || '';

      if (!nama) {
        showError('Nama lengkap wajib diisi.');
        return;
      }
      if (!telepon) {
        showError('Nomor telepon wajib diisi.');
        return;
      }
      if (!username) {
        showError('Username wajib diisi.');
        return;
      }
      if (!/^[a-z0-9_.-]{3,20}$/.test(username)) {
        showError('Username harus 3–20 karakter (huruf kecil, angka, titik, atau underscore).');
        return;
      }
      if (password.length < 6) {
        showError('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPass) {
        showError('Konfirmasi password tidak cocok.');
        return;
      }

      const db = getDb();
      if (db.users.some((u) => u.username.toLowerCase() === username)) {
        showError('Username sudah digunakan, silakan pilih username lain.');
        return;
      }

      const pelangganId = uid('p');
      db.pelanggan.push({
        id: pelangganId,
        nama,
        telepon,
        alamat: 'Terdaftar mandiri',
      });

      const salt = makeSalt();
      const hash = await hashPassword(password, salt);
      const newUser = {
        id: uid('u'),
        username,
        nama,
        role: 'user',
        pelangganId,
        salt,
        hash,
        aktif: true,
        createdAt: today(),
      };
      db.users.push(newUser);
      saveDb();
      setCurrentUser(newUser);
      showToast(`Akun berhasil dibuat. Selamat datang, ${escapeHtml(nama)}.`);
      onAuthenticated(newUser);
      return;
    }

    if (!username || !password) {
      showError('Username dan password wajib diisi.');
      return;
    }

    await attemptLogin(username, password);
  });

  renderFields();
}
