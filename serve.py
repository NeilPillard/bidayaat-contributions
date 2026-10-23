from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from urllib.parse import unquote, urlencode, urlsplit
from datetime import datetime, timezone
import json
import os
import time
from threading import Lock


SYMBOLS = ("QNBK", "IQCD", "ORDS", "QIBK", "QGTS", "CBQK")
CACHE_SECONDS = 15 * 60
quote_cache = {"expires": 0, "body": None}
quote_cache_lock = Lock()


def load_api_key():
    key = os.environ.get("TWELVE_DATA_API_KEY")
    if key:
        return key
    env_path = Path(__file__).with_name(".env")
    if not env_path.exists():
        return None
    for line in env_path.read_text().splitlines():
        name, separator, value = line.partition("=")
        if separator and name.strip() == "TWELVE_DATA_API_KEY":
            return value.strip().strip("\"'") or None
    return None


def normalize_quote(symbol, quote):
    price = float(quote.get("close") or 0)
    if price <= 0 or quote.get("currency") != "QAR":
        return None
    timestamp = quote.get("timestamp")
    return {
        "symbol": symbol,
        "name": quote.get("name", symbol),
        "price": price,
        "changePercent": float(quote.get("percent_change") or 0),
        "previousClose": float(quote.get("previous_close") or price),
        "currency": quote["currency"],
        "exchange": quote.get("exchange", "QE"),
        "marketDate": quote.get("datetime"),
        "marketTimestamp": datetime.fromtimestamp(int(timestamp), timezone.utc).isoformat() if timestamp else None,
    }


def twelve_data_quote_snapshot():
    with quote_cache_lock:
        if quote_cache["body"] is not None and quote_cache["expires"] > time.time():
            return quote_cache["body"]

    api_key = load_api_key()
    if not api_key:
        raise RuntimeError("Twelve Data is not configured. Add TWELVE_DATA_API_KEY to the server environment or local .env file.")
    query = urlencode({"symbol": ",".join(f"{symbol}:QE" for symbol in SYMBOLS), "format": "JSON"})
    request = Request(
        f"https://api.twelvedata.com/quote?{query}",
        headers={"Authorization": f"apikey {api_key}", "Accept": "application/json"},
    )
    try:
        with urlopen(request, timeout=20) as response:
            payload = json.loads(response.read())
    except HTTPError as error:
        if error.code in (401, 403):
            raise RuntimeError("Twelve Data rejected the API key or plan request.") from error
        raise RuntimeError(f"Twelve Data returned HTTP {error.code}.") from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise RuntimeError("Twelve Data quote service is temporarily unavailable.") from error

    quotes, errors = [], []
    for symbol in SYMBOLS:
        result = payload.get(f"{symbol}:QE") or payload.get(symbol) or {}
        if result.get("status") == "error":
            errors.append({"symbol": symbol, "code": result.get("code"), "message": result.get("message", "Quote unavailable")})
            continue
        try:
            quote = normalize_quote(symbol, result)
        except (TypeError, ValueError):
            quote = None
        if quote:
            quotes.append(quote)
        else:
            errors.append({"symbol": symbol, "code": "invalid_quote", "message": "No valid QAR quote was returned."})

    body = {"source": "Twelve Data", "fetchedAt": datetime.now(timezone.utc).isoformat(), "quotes": quotes, "errors": errors}
    with quote_cache_lock:
        quote_cache.update(body=body, expires=time.time() + CACHE_SECONDS)
    return body


class AppHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path == "/api/qse-quotes":
            try:
                body = json.dumps(twelve_data_quote_snapshot()).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", f"public, max-age={CACHE_SECONDS}")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except Exception as error:
                body = json.dumps({"error": str(error)}).encode("utf-8")
                self.send_response(503 if "not configured" in str(error) else 502)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            return
        requested = Path(unquote(urlsplit(self.path).path).lstrip("/"))
        if not requested.exists() and not requested.suffix:
            self.path = "/index.html"
        super().do_GET()


ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("BIDAYAT_PORT", "4173"))), AppHandler).serve_forever()
