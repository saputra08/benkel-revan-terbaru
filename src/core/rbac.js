const FULL_ACCESS_MENUS = [
  { id: 'dashboard', icon: 'dashboard', label: 'Dashboard' },
  { id: 'servis', icon: 'wrench', label: 'Antrean & Servis' },
  { id: 'pelanggan', icon: 'users', label: 'Pelanggan' },
  { id: 'kendaraan', icon: 'car', label: 'Kendaraan' },
  { id: 'mekanik', icon: 'mechanic', label: 'Mekanik' },
  { id: 'laporan', icon: 'report', label: 'Laporan Keuangan' },
  { id: 'pengguna', icon: 'shield', label: 'Manajemen User' },
];

const FULL_ACCESS_CAPABILITIES = [
  'Akses penuh seluruh modul',
  'Hapus data & reset sistem',
  'Laporan keuangan & ekspor CSV',
  'Kelola akun & peran pengguna',
];

export const ROLE_CONFIG = {
  admin: {
    label: 'Admin',
    eyebrow: 'Panel Pengelola Bengkel',
    defaultView: 'dashboard',
    menus: FULL_ACCESS_MENUS,
    notice:
      '<strong>Mode Admin:</strong> Akses penuh ke seluruh modul operasional, laporan keuangan, ekspor CSV, dan manajemen akun.',
    capabilities: FULL_ACCESS_CAPABILITIES,
  },
  operator: {
    label: 'Operator',
    eyebrow: 'Panel Pengelola Bengkel',
    defaultView: 'dashboard',
    menus: FULL_ACCESS_MENUS,
    notice:
      '<strong>Mode Operator:</strong> Akses penuh ke seluruh modul operasional, laporan keuangan, ekspor CSV, dan manajemen akun (setara Admin).',
    capabilities: FULL_ACCESS_CAPABILITIES,
  },
  user: {
    label: 'Pelanggan',
    eyebrow: 'Portal Pelanggan',
    defaultView: 'portal',
    menus: [
      { id: 'portal', icon: 'calendar', label: 'Booking & Pantau' },
      { id: 'tagihan', icon: 'receipt', label: 'Tagihan Saya' },
    ],
    notice:
      '<strong>Portal Pelanggan:</strong> Ajukan jadwal booking servis kendaraan, pantau progres pengerjaan, dan cek nota tagihan Anda.',
    capabilities: [
      'Kelola daftar kendaraan pribadi',
      'Booking jadwal servis online',
      'Pantau progres pengerjaan bengkel',
      'Lihat & cetak nota tagihan',
    ],
  },
};

export const VIEW_TITLES = {
  dashboard: 'Dashboard Pengelola',
  portal: 'Booking & Pantau Servis',
  tagihan: 'Tagihan & Pembayaran Saya',
  pelanggan: 'Data Pelanggan',
  kendaraan: 'Data Kendaraan',
  mekanik: 'Tim Mekanik',
  servis: 'Antrean & Manajemen Servis',
  laporan: 'Laporan Keuangan',
  pengguna: 'Manajemen User & Hak Akses',
};

export function canAccessView(user, viewId) {
  if (!user) return false;
  const cfg = ROLE_CONFIG[user.role];
  return Boolean(cfg && cfg.menus.some((m) => m.id === viewId));
}

export function isAdmin(user) {
  return Boolean(user && (user.role === 'admin' || user.role === 'operator'));
}

export function isStaff(user) {
  return Boolean(user && (user.role === 'admin' || user.role === 'operator'));
}
