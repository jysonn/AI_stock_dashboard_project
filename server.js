const express = require('express');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Yahoo Finance 주식 시세 API 프록시
app.get('/api/quotes', async (req, res) => {
  const symbols = req.query.symbols || 'AAPL,MSFT,NVDA,GOOGL,AMZN,META,TSLA,AVGO,^GSPC,^IXIC,^DJI';
  const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols}&fields=symbol,shortName,regularMarketPrice,regularMarketChange,regularMarketChangePercent,regularMarketVolume,marketCap,fiftyTwoWeekHigh,fiftyTwoWeekLow,regularMarketDayHigh,regularMarketDayLow`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
      }
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Yahoo Finance API 오류:', error.message);
    res.status(500).json({ error: '데이터를 가져오는데 실패했습니다.' });
  }
});

// 개별 종목 차트 데이터 (1일 1분봉)
app.get('/api/chart/:symbol', async (req, res) => {
  const { symbol } = req.params;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=5m&range=1d`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
      }
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: '차트 데이터를 가져오는데 실패했습니다.' });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 주식 대시보드 서버 실행중`);
  console.log(`👉 브라우저에서 열기: http://localhost:${PORT}\n`);
});
