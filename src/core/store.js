import { hashPassword, makeSalt } from './crypto.js';
import { today, uid } from './utils.js';

const DB_KEY = 'autora_workshop_db_v3';
const SESSION_KEY = 'autora_active_session_v3';

const state = {
  db: null,
  currentUser: null,
  activeView: 'dashboard',
};

export async function buildSeedData() {
  const mkUser = async (id, username, nama, role, pass, pelangganId = null) => {
    const salt = makeSalt();
    const hash = await hashPassword(pass, salt);
    return {
      id,
      username,
      nama,
      role,
      pelangganId,
      salt,
      hash,
      aktif: true,
      createdAt: today(),
    };
  };

  const users = [
    await mkUser('u_admin', 'admin', 'Administrator Utama', 'admin', 'Autora123', null),
    await mkUser('u_op1', 'operator', 'Rizky Operator', 'operator', 'Operator123', null),
  ];

  return {
    users,
    pelanggan: [
      { id: 'p1', nama: 'Andi Pratama', telepon: '0812-0000-0101', alamat: 'Jl. Melati No. 12, Banda Aceh' },
      { id: 'p2', nama: 'Siti Rahma', telepon: '0812-0000-0102', alamat: 'Jl. Kenanga No. 5, Banda Aceh' },
      { id: 'p3', nama: 'Budi Santoso', telepon: '0812-0000-0103', alamat: 'Jl. Mawar No. 8, Banda Aceh' },
    ],
    kendaraan: [
      { id: 'k1', pelangganId: 'p1', plat: 'BL 1234 AB', merek: 'Honda', model: 'Vario 125', tahun: 2021 },
      { id: 'k2', pelangganId: 'p2', plat: 'BL 5678 CD', merek: 'Toyota', model: 'Avanza', tahun: 2019 },
      { id: 'k3', pelangganId: 'p3', plat: 'BL 9012 EF', merek: 'Yamaha', model: 'NMAX', tahun: 2022 },
    ],
    mekanik: [
      { id: 'm1', nama: 'Doni Saputra', telepon: '0813-0000-0201', keahlian: 'Mesin & Tune Up', aktif: true },
      { id: 'm2', nama: 'Rina Amelia', telepon: '0813-0000-0202', keahlian: 'Kelistrikan & ECU', aktif: true },
      { id: 'm3', nama: 'Agus Setiawan', telepon: '0813-0000-0203', keahlian: 'Rem & Kaki-kaki', aktif: true },
    ],
    servis: [
      {
        id: 's1',
        kendaraanId: 'k1',
        mekanikId: 'm1',
        tanggal: today(),
        keluhan: 'Mesin terasa kurang bertenaga saat akselerasi',
        diagnosa: 'Filter udara kotor & perlu pembersihan throttle body',
        jenis: 'Tune Up',
        biayaJasa: 75000,
        status: 'Dikerjakan',
        details: [
          { id: 'd1', tipe: 'Sparepart', deskripsi: 'Filter udara OEM', jumlah: 1, harga: 45000 },
        ],
        payments: [],
      },
      {
        id: 's2',
        kendaraanId: 'k2',
        mekanikId: 'm3',
        tanggal: today(),
        keluhan: 'Rem berbunyi decit saat diinjak',
        diagnosa: 'Kampas rem depan sudah tipis',
        jenis: 'Perbaikan Rem',
        biayaJasa: 120000,
        status: 'Selesai',
        details: [
          { id: 'd2', tipe: 'Sparepart', deskripsi: 'Kampas rem depan', jumlah: 1, harga: 180000 },
        ],
        payments: [{ id: 'pay2', tanggal: today(), jumlah: 300000, metode: 'Tunai' }],
      },
      {
        id: 's3',
        kendaraanId: 'k3',
        mekanikId: null,
        tanggal: today(),
        keluhan: 'Servis rutin 10.000 km & ganti oli',
        diagnosa: 'Menunggu pengecekan mekanik',
        jenis: 'Servis Berkala',
        biayaJasa: 50000,
        status: 'Menunggu',
        details: [],
        payments: [],
      },
    ],
  };
}

function isValidDbShape(data) {
  return Boolean(
    data &&
      Array.isArray(data.users) &&
      data.users.length > 0 &&
      Array.isArray(data.pelanggan) &&
      Array.isArray(data.kendaraan) &&
      Array.isArray(data.mekanik) &&
      Array.isArray(data.servis)
  );
}

export async function initStore() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    state.db = isValidDbShape(parsed) ? parsed : null;
  } catch {
    state.db = null;
  }

  if (!state.db) {
    state.db = await buildSeedData();
    saveDb();
  } else {
    const legacyDemoIds = new Set(['u_user1', 'u_user2']);
    const beforeCount = state.db.users.length;
    state.db.users = state.db.users.filter((u) => !legacyDemoIds.has(u.id));
    if (state.db.users.length !== beforeCount) {
      saveDb();
    }
  }

  try {
    const sess = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (sess && sess.id) {
      const found = state.db.users.find((u) => u.id === sess.id && u.aktif);
      if (found) {
        state.currentUser = found;
      }
    }
  } catch {
    state.currentUser = null;
  }
}

export function saveDb() {
  if (state.db) {
    localStorage.setItem(DB_KEY, JSON.stringify(state.db));
  }
}

export function getDb() {
  return state.db;
}

export function getCurrentUser() {
  return state.currentUser;
}

export function setCurrentUser(user) {
  state.currentUser = user;
  if (user) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id }));
  } else {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

export function getActiveView() {
  return state.activeView;
}

export function setActiveView(viewId) {
  state.activeView = viewId;
}

export async function resetDemoData() {
  state.db = await buildSeedData();
  saveDb();
  const prevId = state.currentUser?.id;
  const adminUser =
    state.db.users.find((u) => u.id === prevId && u.aktif) ||
    state.db.users.find((u) => u.role === 'admin');
  setCurrentUser(adminUser || null);
  return adminUser;
}

export function getCustomerById(pid) {
  return state.db.pelanggan.find((x) => x.id === pid) || null;
}

export function getCustomerName(pid) {
  return getCustomerById(pid)?.nama || '—';
}

export function getVehicleById(kid) {
  return state.db.kendaraan.find((x) => x.id === kid) || null;
}

export function getMechanicName(mid) {
  return state.db.mekanik.find((x) => x.id === mid)?.nama || 'Belum ditugaskan';
}

export function ensureCustomerProfileForUser(user) {
  if (!user) return null;
  if (user.pelangganId && state.db.pelanggan.some((p) => p.id === user.pelangganId)) {
    return user.pelangganId;
  }
  const pid = uid('p');
  state.db.pelanggan.push({
    id: pid,
    nama: user.nama,
    telepon: '-',
    alamat: '-',
  });
  user.pelangganId = pid;
  saveDb();
  return pid;
}
