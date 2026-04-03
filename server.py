"""
미국 주식 대시보드 서버 (yfinance 기반)
실행: python server.py
"""
import http.server
import json
import os
import urllib.parse
from pathlib import Path
import yfinance as yf

PORT = int(os.environ.get('PORT', 3000))
PUBLIC_DIR = Path(__file__).parent / 'public'

# 종목 표시 이름 (간략화)
SHORT_NAMES = {
    'AAPL': 'Apple Inc.',
    'MSFT': 'Microsoft Corp.',
    'NVDA': 'NVIDIA Corp.',
    'GOOGL': 'Alphabet Inc.',
    'AMZN': 'Amazon.com Inc.',
    'META': 'Meta Platforms',
    'TSLA': 'Tesla Inc.',
    'AVGO': 'Broadcom Inc.',
    'JPM': 'JPMorgan Chase',
    'V': 'Visa Inc.',
    'UNH': 'UnitedHealth Group',
    'XOM': 'Exxon Mobil',
    '^GSPC': 'S&P 500',
    '^IXIC': 'NASDAQ Composite',
    '^DJI': 'Dow Jones',
}


def get_quotes(symbols_str):
    symbols = [s.strip() for s in symbols_str.split(',') if s.strip()]
    tickers = yf.Tickers(' '.join(symbols))
    results = []

    for sym in symbols:
        try:
            t = tickers.tickers.get(sym)
            if t is None:
                t = yf.Ticker(sym)
            fi = t.fast_info

            price = getattr(fi, 'last_price', None)
            prev_close = getattr(fi, 'previous_close', None)
            change = (price - prev_close) if price and prev_close else None
            change_pct = (change / prev_close * 100) if change and prev_close else None

            results.append({
                'symbol': sym,
                'shortName': SHORT_NAMES.get(sym, sym),
                'regularMarketPrice': round(price, 4) if price else None,
                'regularMarketChange': round(change, 4) if change else None,
                'regularMarketChangePercent': round(change_pct, 4) if change_pct else None,
                'regularMarketVolume': getattr(fi, 'three_month_average_volume', None),
                'marketCap': getattr(fi, 'market_cap', None),
                'regularMarketDayHigh': getattr(fi, 'day_high', None),
                'regularMarketDayLow': getattr(fi, 'day_low', None),
                'fiftyTwoWeekHigh': getattr(fi, 'year_high', None),
                'fiftyTwoWeekLow': getattr(fi, 'year_low', None),
            })
        except Exception as e:
            print(f"  [WARN] {sym}: {e}")

    return {'quoteResponse': {'result': results, 'error': []}}


def get_chart(symbol):
    try:
        t = yf.Ticker(symbol)
        hist = t.history(period='1d', interval='5m')
        closes = [round(float(v), 4) for v in hist['Close'].tolist()]
        timestamps = [int(ts.timestamp()) for ts in hist.index.tolist()]
        return {
            'chart': {
                'result': [{
                    'indicators': {'quote': [{'close': closes}]},
                    'timestamp': timestamps,
                }],
                'error': None
            }
        }
    except Exception as e:
        return {'chart': {'result': None, 'error': str(e)}}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def log_message(self, fmt, *args):
        print(f"  {self.address_string()} - {args[0]} {args[1]}")

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == '/api/quotes':
            params = urllib.parse.parse_qs(parsed.query)
            symbols = params.get('symbols', ['AAPL'])[0]
            print(f"  [API] quotes: {symbols}")
            data = get_quotes(symbols)
            self._send_json(data)

        elif parsed.path.startswith('/api/chart/'):
            symbol = urllib.parse.unquote(parsed.path.split('/api/chart/')[1])
            print(f"  [API] chart: {symbol}")
            data = get_chart(symbol)
            self._send_json(data)

        else:
            super().do_GET()

    def _send_json(self, data):
        body = json.dumps(data).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    server = http.server.HTTPServer(('', PORT), Handler)
    print(f"\n[Stock Dashboard] Server running at http://localhost:{PORT}")
    print("Press Ctrl+C to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
