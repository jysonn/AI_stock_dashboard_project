// ===== 설정 =====
const STOCK_SYMBOLS = [
  'AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','JPM','V',
  'UNH','XOM','LLY','JNJ','WMT','MA','PG','HD','ORCL','COST',
  'MRK','ABBV','CVX','CRM','BAC','KO','PEP','TMO','ACN','MCD',
  'CSCO','ABT','WFC','LIN','DHR','IBM','GE','QCOM','NOW','TXN',
  'ISRG','INTU','AMD','SPGI','GS','BLK','UBER','NFLX','AMGN','SYK',
  'RTX','HON','PFE','CAT','GILD','VRTX','AXP','PANW','BKNG','MS',
  'T','MMC','MDT','DE','BA','SCHW','ADI','MU','LRCX','KLAC',
  'AMAT','REGN','ZTS','MDLZ','BSX','ADP','ETN','DUK','SO','NEE',
  'PLD','AMT','CCI','EQIX','SPG','O','DIS','CMCSA','VZ','TMUS',
  'WM','ECL','ITW','EMR','APH','TT','CTAS','FICO','WELL','MCO'
];
const INDEX_SYMBOLS = ['^GSPC', '^IXIC', '^DJI'];
const INDEX_NAMES = { '^GSPC': 'S&P 500', '^IXIC': 'NASDAQ', '^DJI': '다우 존스' };
const AUTO_REFRESH_MS = 60000;
const ITEMS_PER_PAGE = 16;

// ===== 상태 =====
let allStocks = [];
let allIndices = [];
let currentSort = 'default';
let currentPage = 1;
let refreshTimer = null;

// ===== 초기 실행 =====
document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  startAutoRefresh();
});

function startAutoRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(loadAll, AUTO_REFRESH_MS);
}

// ===== 데이터 로드 =====
async function loadAll() {
  const btn = document.getElementById('refreshBtn');
  btn.classList.add('loading');
  btn.textContent = '↻ 로딩중...';

  // 지수와 종목을 병렬 요청 (서로 영향 없음)
  const [indicesResult, stocksResult] = await Promise.allSettled([
    fetchQuotes(INDEX_SYMBOLS.join(',')),
    fetchQuotes(STOCK_SYMBOLS.join(','))
  ]);

  if (indicesResult.status === 'fulfilled') {
    allIndices = indicesResult.value;
    renderIndices(allIndices);
  } else {
    console.error('지수 로드 실패:', indicesResult.reason);
    document.getElementById('indicesGrid').innerHTML =
      `<div class="error-msg" style="grid-column:1/-1">지수 데이터를 불러오지 못했습니다.</div>`;
  }

  if (stocksResult.status === 'fulfilled') {
    allStocks = stocksResult.value;
    renderStocks(allStocks);
  } else {
    console.error('종목 로드 실패:', stocksResult.reason);
    document.getElementById('stocksGrid').innerHTML =
      `<div class="error-msg" style="grid-column:1/-1">종목 데이터를 불러오지 못했습니다.</div>`;
  }

  updateTimestamp();
  btn.classList.remove('loading');
  btn.textContent = '↻ 새로고침';
}

async function fetchQuotes(symbolsStr) {
  const res = await fetch(`/api/quotes?symbols=${symbolsStr}`);
  if (!res.ok) throw new Error('API 오류');
  const data = await res.json();
  const result = data?.quoteResponse?.result || [];
  if (result.length === 0) throw new Error('데이터 없음');
  return result;
}

// ===== 지수 렌더링 =====
function renderIndices(indices) {
  const grid = document.getElementById('indicesGrid');
  grid.innerHTML = '';

  const ordered = INDEX_SYMBOLS.map(sym => indices.find(i => i.symbol === sym)).filter(Boolean);

  ordered.forEach(idx => {
    const change = idx.regularMarketChange || 0;
    const changePct = idx.regularMarketChangePercent || 0;
    const isUp = change >= 0;

    const card = document.createElement('div');
    card.className = 'index-card clickable';
    card.onclick = () => openIndexModal(idx.symbol);
    card.innerHTML = `
      <div class="index-name">
        ${INDEX_NAMES[idx.symbol] || idx.symbol}
        <span class="index-symbol"> · ${idx.symbol}</span>
      </div>
      <div class="index-price">${formatPrice(idx.regularMarketPrice)}</div>
      <div class="index-change ${isUp ? 'positive' : 'negative'}">
        ${isUp ? '▲' : '▼'} ${formatChange(change)} (${formatPct(changePct)})
      </div>
      <div class="index-hint">클릭하여 상세 보기</div>
    `;
    grid.appendChild(card);
  });
}

// ===== 종목 렌더링 (페이지네이션 포함) =====
function renderStocks(stocks) {
  const grid = document.getElementById('stocksGrid');
  const countEl = document.getElementById('stockCount');

  const query = document.getElementById('searchInput').value.toLowerCase();
  let filtered = query
    ? stocks.filter(s =>
        s.symbol.toLowerCase().includes(query) ||
        (s.shortName || '').toLowerCase().includes(query)
      )
    : [...stocks];

  if (currentSort === 'change') {
    filtered.sort((a, b) => (b.regularMarketChangePercent || 0) - (a.regularMarketChangePercent || 0));
  } else if (currentSort === 'price') {
    filtered.sort((a, b) => (b.regularMarketPrice || 0) - (a.regularMarketPrice || 0));
  } else if (currentSort === 'market_cap') {
    filtered.sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0));
  }

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  if (currentPage > totalPages) currentPage = 1;

  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

  countEl.textContent = filtered.length;
  grid.innerHTML = '';

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="error-msg" style="grid-column:1/-1"><span>검색 결과가 없습니다.</span></div>`;
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  pageItems.forEach(stock => {
    const change = stock.regularMarketChange || 0;
    const changePct = stock.regularMarketChangePercent || 0;
    const isUp = change >= 0;

    const card = document.createElement('div');
    card.className = `stock-card ${isUp ? 'up' : 'down'}`;
    card.onclick = () => openModal(stock.symbol);
    card.innerHTML = `
      <div class="card-header">
        <div>
          <div class="card-symbol">${stock.symbol}</div>
          <div class="card-name">${stock.shortName || ''}</div>
        </div>
        <div class="card-change-badge">${isUp ? '+' : ''}${formatPct(changePct)}</div>
      </div>
      <div class="card-price">$${formatPrice(stock.regularMarketPrice)}</div>
      <div class="card-change-dollar">${isUp ? '+' : ''}$${formatChange(change)}</div>
      <div class="card-stats">
        <div class="stat-item">
          <span class="stat-label">고가</span>
          <span class="stat-value">$${formatPrice(stock.regularMarketDayHigh)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">저가</span>
          <span class="stat-value">$${formatPrice(stock.regularMarketDayLow)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">시총</span>
          <span class="stat-value">${formatMarketCap(stock.marketCap)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">거래량</span>
          <span class="stat-value">${formatVolume(stock.regularMarketVolume)}</span>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  renderPagination(totalPages, filtered.length);
}

// ===== 페이지네이션 =====
function renderPagination(totalPages, totalCount) {
  const el = document.getElementById('pagination');
  if (totalPages <= 1) { el.innerHTML = ''; return; }

  const showing_start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const showing_end = Math.min(currentPage * ITEMS_PER_PAGE, totalCount);

  let html = `<div class="page-info">${showing_start}–${showing_end} / 총 ${totalCount}개</div><div class="page-btns">`;

  html += `<button class="page-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>&#8249;</button>`;

  // 페이지 번호 (최대 7개 표시)
  const pages = getPageRange(currentPage, totalPages);
  pages.forEach(p => {
    if (p === '...') {
      html += `<span class="page-ellipsis">…</span>`;
    } else {
      html += `<button class="page-btn ${p === currentPage ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`;
    }
  });

  html += `<button class="page-btn" onclick="goPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>&#8250;</button>`;
  html += `</div>`;
  el.innerHTML = html;
}

function getPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '...', total];
  if (current >= total - 3) return [1, '...', total-4, total-3, total-2, total-1, total];
  return [1, '...', current-1, current, current+1, '...', total];
}

function goPage(page) {
  const totalPages = Math.ceil(
    (document.getElementById('searchInput').value
      ? allStocks.filter(s =>
          s.symbol.toLowerCase().includes(document.getElementById('searchInput').value.toLowerCase()) ||
          (s.shortName || '').toLowerCase().includes(document.getElementById('searchInput').value.toLowerCase())
        )
      : allStocks
    ).length / ITEMS_PER_PAGE
  );
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  renderStocks(allStocks);
  window.scrollTo({ top: document.querySelector('.stocks-section').offsetTop - 20, behavior: 'smooth' });
}

// ===== 검색 필터 =====
function filterStocks() {
  currentPage = 1;
  renderStocks(allStocks);
}

// ===== 정렬 =====
function sortStocks(type, btn) {
  currentSort = type;
  currentPage = 1;
  document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderStocks(allStocks);
}

// ===== 지수 모달 =====
function openIndexModal(symbol) {
  const idx = allIndices.find(i => i.symbol === symbol);
  if (!idx) return;

  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  overlay.classList.add('open');

  const change = idx.regularMarketChange || 0;
  const changePct = idx.regularMarketChangePercent || 0;
  const isUp = change >= 0;

  content.innerHTML = `
    <div class="modal-tag">주요 지수</div>
    <div class="modal-symbol">${INDEX_NAMES[idx.symbol] || idx.symbol}</div>
    <div class="modal-name">${idx.symbol}</div>
    <div class="modal-price-row">
      <div class="modal-price">${formatPrice(idx.regularMarketPrice)}</div>
      <div class="modal-change ${isUp ? 'positive' : 'negative'}">
        ${isUp ? '▲ +' : '▼ '}${formatChange(change)} (${isUp ? '+' : ''}${formatPct(changePct)})
      </div>
    </div>
    <div class="modal-stats-grid">
      <div class="modal-stat">
        <div class="modal-stat-label">오늘 고가</div>
        <div class="modal-stat-value">${formatPrice(idx.regularMarketDayHigh)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">오늘 저가</div>
        <div class="modal-stat-value">${formatPrice(idx.regularMarketDayLow)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">전일 종가</div>
        <div class="modal-stat-value">${formatPrice(idx.regularMarketPrice - change)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">52주 최고</div>
        <div class="modal-stat-value">${formatPrice(idx.fiftyTwoWeekHigh)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">52주 최저</div>
        <div class="modal-stat-value">${formatPrice(idx.fiftyTwoWeekLow)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">등락</div>
        <div class="modal-stat-value ${isUp ? 'positive' : 'negative'}">${isUp ? '+' : ''}${formatChange(change)}</div>
      </div>
    </div>
    <div class="chart-title">오늘 가격 차트 (5분봉)</div>
  `;

  drawChart(symbol, isUp);
}

// ===== 종목 모달 =====
async function openModal(symbol) {
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  overlay.classList.add('open');

  const stock = allStocks.find(s => s.symbol === symbol);
  if (!stock) return;

  const change = stock.regularMarketChange || 0;
  const changePct = stock.regularMarketChangePercent || 0;
  const isUp = change >= 0;

  content.innerHTML = `
    <div class="modal-tag">주식 종목</div>
    <div class="modal-symbol">${stock.symbol}</div>
    <div class="modal-name">${stock.shortName || ''}</div>
    <div class="modal-price-row">
      <div class="modal-price">$${formatPrice(stock.regularMarketPrice)}</div>
      <div class="modal-change ${isUp ? 'positive' : 'negative'}">
        ${isUp ? '▲ +' : '▼ '}$${formatChange(change)} (${isUp ? '+' : ''}${formatPct(changePct)})
      </div>
    </div>
    <div class="modal-stats-grid">
      <div class="modal-stat">
        <div class="modal-stat-label">시가총액</div>
        <div class="modal-stat-value">${formatMarketCap(stock.marketCap)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">오늘 고가</div>
        <div class="modal-stat-value">$${formatPrice(stock.regularMarketDayHigh)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">오늘 저가</div>
        <div class="modal-stat-value">$${formatPrice(stock.regularMarketDayLow)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">52주 최고</div>
        <div class="modal-stat-value">$${formatPrice(stock.fiftyTwoWeekHigh)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">52주 최저</div>
        <div class="modal-stat-value">$${formatPrice(stock.fiftyTwoWeekLow)}</div>
      </div>
      <div class="modal-stat">
        <div class="modal-stat-label">거래량</div>
        <div class="modal-stat-value">${formatVolume(stock.regularMarketVolume)}</div>
      </div>
    </div>
    <div class="chart-title">오늘 가격 차트 (5분봉)</div>
  `;

  drawChart(symbol, isUp);
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

// ===== 캔버스 차트 =====
async function drawChart(symbol, isUp) {
  const canvas = document.getElementById('chartCanvas');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#8b949e';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('차트 로딩 중...', canvas.width / 2, canvas.height / 2);

  try {
    const res = await fetch(`/api/chart/${encodeURIComponent(symbol)}`);
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return;

    const closes = result.indicators?.quote?.[0]?.close || [];
    const prices = closes.filter(p => p !== null && p !== undefined);
    if (prices.length < 2) return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = { top: 16, bottom: 24, left: 12, right: 12 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const minP = Math.min(...prices) * 0.999;
    const maxP = Math.max(...prices) * 1.001;
    const range = maxP - minP;

    const toX = i => pad.left + (i / (prices.length - 1)) * cw;
    const toY = p => pad.top + ch - ((p - minP) / range) * ch;

    ctx.clearRect(0, 0, w, h);

    // 그라디언트 영역
    const grad = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
    grad.addColorStop(0, isUp ? 'rgba(63,185,80,0.25)' : 'rgba(248,81,73,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(prices[0]));
    prices.forEach((p, i) => ctx.lineTo(toX(i), toY(p)));
    ctx.lineTo(toX(prices.length - 1), h - pad.bottom);
    ctx.lineTo(toX(0), h - pad.bottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 선
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(prices[0]));
    prices.forEach((p, i) => ctx.lineTo(toX(i), toY(p)));
    ctx.strokeStyle = isUp ? '#3fb950' : '#f85149';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 최고/최저 레이블
    const maxIdx = prices.indexOf(Math.max(...prices));
    const minIdx = prices.indexOf(Math.min(...prices));
    ctx.font = '11px sans-serif';
    ctx.fillStyle = isUp ? '#3fb950' : '#f85149';
    ctx.textAlign = maxIdx > prices.length / 2 ? 'right' : 'left';
    ctx.fillText(`${prices[maxIdx].toFixed(2)}`, toX(maxIdx), toY(prices[maxIdx]) - 5);
    ctx.fillStyle = '#8b949e';
    ctx.textAlign = minIdx > prices.length / 2 ? 'right' : 'left';
    ctx.fillText(`${prices[minIdx].toFixed(2)}`, toX(minIdx), toY(prices[minIdx]) + 14);

  } catch (e) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#8b949e';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('차트 데이터를 불러올 수 없습니다', canvas.width / 2, canvas.height / 2);
  }
}

// ===== 에러 표시 =====
function showError() {
  document.getElementById('indicesGrid').innerHTML =
    `<div class="error-msg" style="grid-column:1/-1">데이터를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>`;
  document.getElementById('stocksGrid').innerHTML = '';
}

// ===== 시간 업데이트 =====
function updateTimestamp() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  document.getElementById('lastUpdated').textContent = `마지막 업데이트: ${timeStr}`;
}

// ===== 포맷 유틸 =====
function formatPrice(v) {
  if (v == null) return '--';
  return v >= 1000 ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toFixed(2);
}
function formatChange(v) {
  if (v == null) return '--';
  return Math.abs(v).toFixed(2);
}
function formatPct(v) {
  if (v == null) return '--';
  return (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
}
function formatMarketCap(v) {
  if (!v) return '--';
  if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
  if (v >= 1e9)  return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6)  return (v / 1e6).toFixed(0) + 'M';
  return v.toLocaleString();
}
function formatVolume(v) {
  if (!v) return '--';
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return v.toLocaleString();
}
