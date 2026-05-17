let allData = [], headers = [], colTypes = {}, currentChart = null, chartType = 'bar';
let sortCol = null, sortDir = 1, filteredData = [];
let activeChartCol = null;

// ── DRAG & DROP ──
const dz = document.getElementById('dropzone');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
dz.addEventListener('drop', e => {
  e.preventDefault();
  dz.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) parseFile(file);
});
document.getElementById('fileInput').addEventListener('change', e => {
  if (e.target.files[0]) parseFile(e.target.files[0]);
});
dz.addEventListener('click', e => {
  if (e.target.tagName !== 'BUTTON') document.getElementById('fileInput').click();
});

function parseFile(file) {
  if (!file.name.endsWith('.csv')) { alert('Please upload a .csv file'); return; }
  Papa.parse(file, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
    complete(results) {
      allData = results.data;
      headers = results.meta.fields || [];
      detectTypes();
      renderDashboard(file);
    }
  });
}

function detectTypes() {
  colTypes = {};
  headers.forEach(h => {
    const vals = allData.map(r => r[h]).filter(v => v !== null && v !== '' && v !== undefined);
    colTypes[h] = vals.length > 0 && vals.every(v => typeof v === 'number') ? 'num' : 'str';
  });
}

function renderDashboard(file) {
  document.getElementById('dropzone').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';

  document.getElementById('fileName').textContent = file.name + ' ';
  document.getElementById('fileMeta').textContent = `(${(file.size / 1024).toFixed(1)} KB)`;

  const numCols = headers.filter(h => colTypes[h] === 'num');
  const strCols = headers.filter(h => colTypes[h] === 'str');

  document.getElementById('statRows').textContent = allData.length.toLocaleString();
  document.getElementById('statCols').textContent = headers.length;
  document.getElementById('statNum').textContent = numCols.length;
  document.getElementById('statStr').textContent = strCols.length;

  // pills
  const pills = document.getElementById('colPills');
  pills.innerHTML = '';
  headers.forEach(h => {
    const p = document.createElement('span');
    p.className = 'pill ' + colTypes[h];
    p.textContent = h;
    p.title = colTypes[h] === 'num' ? 'Numeric' : 'Text';
    p.onclick = () => {
      if (colTypes[h] === 'num') {
        document.querySelectorAll('.pill').forEach(x => x.classList.remove('active'));
        p.classList.add('active');
        renderChart(h);
      }
    };
    pills.appendChild(p);
  });

  // stats table
  const sb = document.getElementById('statsBody');
  sb.innerHTML = '';
  numCols.forEach(h => {
    const vals = allData.map(r => r[h]).filter(v => typeof v === 'number');
    const nulls = allData.length - vals.length;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${h}</td><td>${fmt(min)}</td><td>${fmt(max)}</td><td>${fmt(mean)}</td><td style="color:var(--muted)">${nulls}</td>`;
    sb.appendChild(tr);
  });
  if (!numCols.length) sb.innerHTML = '<tr><td colspan="5" class="empty">No numeric columns detected</td></tr>';

  // auto-chart first numeric col
  if (numCols.length > 0) {
    const firstPill = pills.querySelector('.pill.num');
    if (firstPill) { firstPill.classList.add('active'); }
    renderChart(numCols[0]);
  }

  // table
  sortCol = null; sortDir = 1;
  filteredData = [...allData];
  renderTableHead();
  renderTableBody();
}

function fmt(n) { return Number.isFinite(n) ? (Number.isInteger(n) ? n.toLocaleString() : n.toFixed(2)) : '—'; }

// ── CHART ──
function renderChart(col) {
  activeChartCol = col;
  document.getElementById('chartColName').textContent = col;
  const vals = allData.map(r => r[col]).filter(v => typeof v === 'number');
  const labels = vals.map((_, i) => i + 1);

  if (currentChart) currentChart.destroy();

  const ctx = document.getElementById('myChart').getContext('2d');
  const isBar = chartType === 'bar';

  currentChart = new Chart(ctx, {
    type: chartType,
    data: {
      labels,
      datasets: [{
        label: col,
        data: vals,
        backgroundColor: isBar ? 'rgba(34,211,238,0.25)' : 'transparent',
        borderColor: isBar ? 'rgba(34,211,238,0.8)' : '#4ade80',
        borderWidth: isBar ? 1 : 1.5,
        pointRadius: isBar ? 0 : (vals.length > 200 ? 0 : 2),
        pointBackgroundColor: '#4ade80',
        tension: 0.3,
        fill: !isBar
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: {
        backgroundColor: '#1e1e24',
        titleColor: '#888',
        bodyColor: '#f0f0f0',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        callbacks: { label: ctx => ' ' + fmt(ctx.raw) }
      }},
      scales: {
        x: { display: false },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#666', font: { family: "'DM Mono'", size: 10 }, maxTicksLimit: 5 }
        }
      }
    }
  });
}

function switchChart(type) {
  chartType = type;
  document.getElementById('btnBar').classList.toggle('active', type === 'bar');
  document.getElementById('btnLine').classList.toggle('active', type === 'line');
  if (activeChartCol) renderChart(activeChartCol);
}

// ── TABLE ──
function renderTableHead() {
  const head = document.getElementById('tableHead');
  head.innerHTML = '<tr>' + headers.map(h => {
    const isSorted = sortCol === h;
    const arrow = isSorted ? (sortDir === 1 ? '↑' : '↓') : '↕';
    return `<th class="${isSorted ? 'sorted' : ''}" onclick="sortBy('${h.replace(/'/g,"\\'")}')">
      ${h} <span class="sort-ind">${arrow}</span>
    </th>`;
  }).join('') + '</tr>';
}

function renderTableBody() {
  const body = document.getElementById('tableBody');
  const PAGE = 200;
  const rows = filteredData.slice(0, PAGE);
  body.innerHTML = rows.map(row =>
    '<tr>' + headers.map(h => {
      const v = row[h];
      const isNum = colTypes[h] === 'num';
      return `<td class="${isNum ? 'num-cell' : ''}" title="${v ?? ''}">${v ?? ''}</td>`;
    }).join('') + '</tr>'
  ).join('');
  document.getElementById('rowCount').textContent =
    `${filteredData.length.toLocaleString()} rows${filteredData.length > PAGE ? ` (showing ${PAGE})` : ''}`;
}

function sortBy(col) {
  if (sortCol === col) sortDir *= -1;
  else { sortCol = col; sortDir = 1; }
  filteredData.sort((a, b) => {
    const av = a[col], bv = b[col];
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    return av < bv ? -sortDir : av > bv ? sortDir : 0;
  });
  renderTableHead();
  renderTableBody();
}

function filterTable() {
  const q = document.getElementById('searchInput').value.toLowerCase().trim();
  filteredData = q
    ? allData.filter(row => headers.some(h => String(row[h] ?? '').toLowerCase().includes(q)))
    : [...allData];
  if (sortCol) {
    filteredData.sort((a, b) => {
      const av = a[sortCol], bv = b[sortCol];
      if (av === null) return 1; if (bv === null) return -1;
      return av < bv ? -sortDir : av > bv ? sortDir : 0;
    });
  }
  renderTableBody();
}

function resetApp() {
  allData = []; headers = []; colTypes = {};
  if (currentChart) { currentChart.destroy(); currentChart = null; }
  document.getElementById('fileInput').value = '';
  document.getElementById('searchInput').value = '';
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('dropzone').style.display = 'block';
}
