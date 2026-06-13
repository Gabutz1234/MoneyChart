// ─── State & Storage ──────────────────────────────────────────────────────
const STORAGE_KEY = 'catatan_keuangan_v1';
let transaksi = [];
let chart = null;

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) transaksi = JSON.parse(raw);
  } catch (e) {
    transaksi = [];
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transaksi));
}

// ─── Helpers ──────────────────────────────────────────────────────────────
function fmt(n) {
  return 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2400);
}

// ─── UI Controls ──────────────────────────────────────────────────────────
function selectKat(el) {
  document.getElementById('opt-income').className =
    'radio-opt' + (el.value === 'income' ? ' sel-income' : '');
  document.getElementById('opt-expense').className =
    'radio-opt' + (el.value === 'expense' ? ' sel-expense' : '');
}

function switchTab(tab) {
  const btns = document.querySelectorAll('.tab-btn');
  btns[0].classList.toggle('active', tab === 'input');
  btns[0].setAttribute('aria-selected', tab === 'input');
  btns[1].classList.toggle('active', tab === 'detail');
  btns[1].setAttribute('aria-selected', tab === 'detail');
  document.getElementById('tab-input').classList.toggle('active', tab === 'input');
  document.getElementById('tab-detail').classList.toggle('active', tab === 'detail');
  if (tab === 'detail') terapkanFilter();
}

// ─── Tambah & Hapus Transaksi ─────────────────────────────────────────────
function tambahTransaksi() {
  const nama = document.getElementById('namaInput').value.trim();
  const nominal = parseFloat(document.getElementById('nominalInput').value);
  const tgl = document.getElementById('tanggalInput').value;
  const kat = document.querySelector('input[name=kategori]:checked').value;

  if (!nama) {
    showToast('⚠️ Nama barang/kegiatan wajib diisi.');
    return;
  }
  if (!nominal || nominal <= 0) {
    showToast('⚠️ Nominal harus lebih dari 0.');
    return;
  }
  if (!tgl) {
    showToast('⚠️ Tanggal wajib diisi.');
    return;
  }

  transaksi.push({ id: Date.now(), nama, nominal, tgl, kat });
  transaksi.sort((a, b) => a.tgl.localeCompare(b.tgl));
  saveData();

  document.getElementById('namaInput').value = '';
  document.getElementById('nominalInput').value = '';

  updateAll();
  showToast('✓ Transaksi disimpan!');
}

function hapusTransaksi(id) {
  transaksi = transaksi.filter(t => t.id !== id);
  saveData();
  updateAll();
  if (document.getElementById('tab-detail').classList.contains('active')) {
    terapkanFilter();
  }
  showToast('Transaksi dihapus.');
}

// ─── Update UI ────────────────────────────────────────────────────────────
function updateAll() {
  updateHeader();
  updateChart();
}

function updateHeader() {
  let totalIn = 0, totalOut = 0;
  transaksi.forEach(t => {
    if (t.kat === 'income') totalIn += t.nominal;
    else totalOut += t.nominal;
  });
  const total = totalIn - totalOut;

  const el = document.getElementById('totalDisplay');
  el.textContent = (total < 0 ? '-' : '') + fmt(total);
  el.className = 'total-amount ' + (total < 0 ? 'negatif' : 'positif');

  document.getElementById('metricIncome').textContent = fmt(totalIn);
  document.getElementById('metricExpense').textContent = fmt(totalOut);
}

// ─── Chart ────────────────────────────────────────────────────────────────
function buildChartData() {
  if (!transaksi.length) return { labels: ['Mulai'], data: [0] };

  let running = 0;
  const labels = ['Mulai'];
  const data = [0];

  transaksi.forEach(t => {
    running += (t.kat === 'income' ? t.nominal : -t.nominal);
    const d = new Date(t.tgl + 'T00:00:00');
    labels.push(d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }));
    data.push(Math.round(running));
  });

  return { labels, data };
}

function updateChart() {
  const { labels, data } = buildChartData();
  const lastVal = data[data.length - 1];
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;

  const lineColor = lastVal >= 0 ? '#1D9E75' : '#E24B4A';
  const fillColor = lastVal >= 0 ? 'rgba(29,158,117,0.10)' : 'rgba(226,75,74,0.10)';
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
  const textColor = isDark ? '#6a6a64' : '#9a9a94';

  if (chart) {
    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.data.datasets[0].borderColor = lineColor;
    chart.data.datasets[0].backgroundColor = fillColor;
    chart.data.datasets[0].pointBackgroundColor = lineColor;
    chart.update();
    return;
  }

  chart = new Chart(document.getElementById('finChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Saldo',
        data,
        borderColor: lineColor,
        backgroundColor: fillColor,
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: lineColor,
        pointBorderColor: isDark ? '#242422' : '#fff',
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => 'Saldo: ' + (ctx.raw < 0 ? '-' : '') + fmt(Math.abs(ctx.raw))
          }
        }
      },
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            font: { size: 11 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 7
          }
        },
        y: {
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            font: { size: 11 },
            callback: v => (v < 0 ? '-' : '') + 'Rp ' + Math.abs(v).toLocaleString('id-ID')
          }
        }
      }
    }
  });
}

// ─── Filter & Detail ──────────────────────────────────────────────────────
function terapkanFilter() {
  const dari = document.getElementById('filterDari').value;
  const sampai = document.getElementById('filterSampai').value;
  let filtered = transaksi;
  if (dari) filtered = filtered.filter(t => t.tgl >= dari);
  if (sampai) filtered = filtered.filter(t => t.tgl <= sampai);
  renderList(filtered);
}

function resetFilter() {
  document.getElementById('filterDari').value = '';
  document.getElementById('filterSampai').value = '';
  renderList(transaksi);
}

function renderList(filtered) {
  const list = document.getElementById('trxList');
  const summary = document.getElementById('detailSummary');

  if (!filtered.length) {
    list.innerHTML =
      '<div class="empty"><i class="ti ti-inbox" aria-hidden="true"></i>' +
      (transaksi.length ? 'Tidak ada transaksi pada periode ini.' : 'Belum ada transaksi.') +
      '</div>';
    summary.style.display = 'none';
    return;
  }

  let totalIn = 0, totalOut = 0;
  filtered.forEach(t => {
    if (t.kat === 'income') totalIn += t.nominal;
    else totalOut += t.nominal;
  });
  const net = totalIn - totalOut;

  document.getElementById('sumIncome').textContent = fmt(totalIn);
  document.getElementById('sumExpense').textContent = fmt(totalOut);
  const netEl = document.getElementById('sumNet');
  netEl.textContent = (net < 0 ? '-' : '') + fmt(Math.abs(net));
  netEl.style.color = net >= 0 ? 'var(--green)' : 'var(--red)';
  summary.style.display = 'flex';

  list.innerHTML = [...filtered].reverse().map(t => {
    const d = new Date(t.tgl + 'T00:00:00');
    const tglFmt = d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const sign = t.kat === 'income' ? '+' : '-';
    const icon = t.kat === 'income' ? 'ti-arrow-up' : 'ti-arrow-down';

    return `
      <div class="trx-item ${t.kat}">
        <div class="trx-icon">
          <i class="ti ${icon}" aria-hidden="true"></i>
        </div>
        <div class="trx-info">
          <div class="trx-name">${t.nama}</div>
          <div class="trx-date">${tglFmt} · ${t.kat === 'income' ? 'Pendapatan' : 'Pengeluaran'}</div>
        </div>
        <div class="trx-right">
          <div class="trx-amt">${sign}${fmt(t.nominal)}</div>
          <button class="trx-delete" onclick="hapusTransaksi(${t.id})" aria-label="Hapus transaksi">
            <i class="ti ti-trash" style="font-size:13px"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ─── Init ─────────────────────────────────────────────────────────────────
loadData();
document.getElementById('tanggalInput').value = todayStr();
updateAll();