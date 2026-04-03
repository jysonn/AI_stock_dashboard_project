# 미국 주식 대시보드

## 실행 방법

**방법 1 - 더블클릭으로 실행:**
`start.bat` 파일을 더블클릭

**방법 2 - 터미널에서 실행:**
```
cd stock-dashboard
python server.py
```

서버 시작 후 브라우저에서 → http://localhost:3000

## 주요 기능
- S&P 500 / NASDAQ / 다우존스 지수 실시간 현황
- AAPL, MSFT, NVDA, GOOGL, AMZN, META, TSLA 등 12개 주요 종목
- 종목 검색 / 정렬 (등락률, 주가, 시총)
- 종목 클릭 → 상세 정보 + 오늘 가격 차트

## 필요 조건
- Python 3.8+
- yfinance 라이브러리: `pip install yfinance`
