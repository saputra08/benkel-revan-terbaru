export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function uid(prefix = '') {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36).slice(-4);
  return prefix ? `${prefix}_${rand}${ts}` : `${rand}${ts}`;
}

export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}

export function normalizePlate(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function calcServiceTotal(service) {
  const labor = Number(service?.biayaJasa) || 0;
  const items = (service?.details || []).reduce(
    (sum, item) => sum + (Number(item.jumlah) || 0) * (Number(item.harga) || 0),
    0
  );
  return labor + items;
}

export function calcServicePaid(service) {
  return (service?.payments || []).reduce(
    (sum, payment) => sum + (Number(payment.jumlah) || 0),
    0
  );
}

export function getPaymentStatus(service) {
  if (service?.status === 'Dibatalkan') return 'Dibatalkan';
  const paid = calcServicePaid(service);
  const total = calcServiceTotal(service);
  if (paid <= 0) return 'Belum lunas';
  if (paid >= total) return 'Lunas';
  return 'Sebagian';
}

export function statusTagHtml(status) {
  const cls =
    status === 'Selesai'
      ? 'done'
      : status === 'Dikerjakan'
        ? 'work'
        : status === 'Dibatalkan'
          ? 'cancel'
          : 'wait';
  return `<span class="status-tag ${cls}">${escapeHtml(status)}</span>`;
}

export function paymentTagHtml(service) {
  const st = getPaymentStatus(service);
  const cls = st === 'Lunas' ? 'paid' : st === 'Dibatalkan' ? 'cancel' : 'wait';
  return `<span class="status-tag ${cls}">${escapeHtml(st)}</span>`;
}

export function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) =>
      row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')
    )
    .join('\r\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
