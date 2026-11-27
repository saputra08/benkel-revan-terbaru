import { formatRupiah } from '../core/utils.js';

export function drawRevenueChart(canvas, services) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const cssWidth = Math.max(320, Math.floor(rect.width || 680));
  const cssHeight = Math.max(200, Math.floor(rect.height || 230));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
    });
  }

  const values = months.map((m) =>
    services.reduce(
      (acc, srv) =>
        acc +
        (srv.payments || [])
          .filter((p) => p.tanggal && p.tanggal.slice(0, 7) === m.key)
          .reduce((sum, p) => sum + (Number(p.jumlah) || 0), 0),
      0
    )
  );

  const max = Math.max(100000, ...values);
  const padLeft = 72;
  const padRight = 16;
  const padTop = 22;
  const padBottom = 32;
  const chartW = cssWidth - padLeft - padRight;
  const chartH = cssHeight - padTop - padBottom;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#64748b';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';

  const steps = 3;
  for (let i = 0; i <= steps; i += 1) {
    const y = Math.round(padTop + (i * chartH) / steps) + 0.5;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(cssWidth - padRight, y);
    ctx.stroke();

    const tickVal = Math.round(max * (1 - i / steps));
    const tickLabel =
      tickVal === 0
        ? 'Rp 0'
        : tickVal >= 1000000
          ? `${(tickVal / 1000000).toFixed(1)}jt`
          : `${Math.round(tickVal / 1000)}rb`;
    ctx.fillText(tickLabel, padLeft - 10, y + 4);
  }

  const slot = chartW / months.length;
  const barW = Math.min(44, Math.max(18, slot * 0.44));

  values.forEach((val, idx) => {
    const ratio = val / max;
    const barH = Math.max(val > 0 ? 4 : 0, ratio * (chartH - 4));
    const x = padLeft + idx * slot + (slot - barW) / 2;
    const y = padTop + chartH - barH;

    ctx.fillStyle = val > 0 ? '#b45309' : '#e2e8f0';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
    } else {
      ctx.rect(x, y, barW, barH);
    }
    ctx.fill();

    if (val > 0) {
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const shortVal = formatRupiah(val).replace('Rp', '').trim();
      ctx.fillText(shortVal, x + barW / 2, Math.max(12, y - 6));
    }

    ctx.fillStyle = '#475569';
    ctx.font = '500 11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(months[idx].label, x + barW / 2, padTop + chartH + 20);
  });
}
