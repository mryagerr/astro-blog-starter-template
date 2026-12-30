---
title: 'Working with WebSockets and Streaming Data'
description: 'Move beyond request-response APIs and collect real-time data streams using WebSockets — with practical examples for market data, news feeds, and social platforms.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-websockets.png'
difficulty: 'high'
tags: ['collection']
---

Most data collection tutorials focus on REST APIs — you send a request, you get a response. But some data doesn't fit that model. Stock prices tick continuously. Order books update hundreds of times per second. News breaks in real time. For these sources, you need a persistent connection that pushes data to you as it happens. That's what WebSockets are for.

## REST vs. WebSockets

With REST, you pull:

```
Client → GET /prices/AAPL → Server
Client ← { price: 182.50 }  ← Server
# ... wait 1 second ...
Client → GET /prices/AAPL → Server
Client ← { price: 182.51 }  ← Server
```

With WebSockets, the server pushes:

```
Client ←→ WS connection established
Server → { price: 182.50 }
Server → { price: 182.51 }
Server → { price: 182.49 }
# ... continuously, until connection closes
```

The difference matters for high-frequency data. Polling a REST endpoint every second creates 3,600 HTTP requests per hour per ticker. A single WebSocket connection delivers all updates with far less overhead. The request count is not just an efficiency concern — many APIs rate-limit by request count. A WebSocket subscription that streams every update uses one connection slot. The same data via polling can exhaust your daily API quota before lunch.

## Core Concepts

- **Handshake** — A WebSocket connection starts as an HTTP request that is "upgraded" to a persistent WebSocket connection.
- **Frame** — Data is sent in frames. Text frames carry JSON; binary frames carry raw bytes.
- **Heartbeat / Ping-Pong** — Most servers send periodic pings to verify the connection is alive. Your client must respond with pongs, or the server will close the connection. The `websockets` library used below answers them for you.
- **Reconnection** — WebSocket connections drop. Real pipelines need automatic reconnection logic. The harder failure mode is a stalled connection — the WebSocket is technically open, the server thinks it's alive, but messages have stopped coming. This is why heartbeat monitoring is not optional; a stream that silently stops delivering data is worse than one that crashes loudly.

## Basic WebSocket Client

```bash
pip install websockets
```

```python
import asyncio
import json
import websockets

async def stream_prices(uri: str):
    async with websockets.connect(uri) as ws:
        # Subscribe to a ticker after connecting
        await ws.send(json.dumps({
            "action": "subscribe",
            "params": "T.AAPL,T.MSFT"
        }))

        async for message in ws:
            data = json.loads(message)
            print(data)

asyncio.run(stream_prices("wss://stream.example.com/v2/stocks"))
```

The `async for message in ws:` loop blocks and processes each incoming message. The connection stays open until the loop breaks or an exception is raised.

## Practical Example: Alpaca Market Data Stream

Alpaca offers a free WebSocket feed of US stock trades. On the [free plan](https://docs.alpaca.markets/us/docs/about-market-data-api) the feed is real time, but it covers only trades made on one exchange, IEX, and at most 30 symbols. The paid plan covers every US exchange. IEX handles a small share of total trading, so don't read volume from the free feed as the market's volume.

The server speaks first. The conversation has a fixed order, and each reply has to be read before the next step:

```
Server → [{"T": "success", "msg": "connected"}]          (as soon as you connect)
Client → {"action": "auth", "key": "...", "secret": "..."}
Server → [{"T": "success", "msg": "authenticated"}]
Client → {"action": "subscribe", "trades": ["AAPL"]}
Server → [{"T": "subscription", "trades": ["AAPL"], ...}]
Server → [{"T": "t", "S": "AAPL", "p": 182.5, ...}]      (trades, until you disconnect)
```

The easy mistake is to skip the welcome message. A client that sends its keys and then reads one reply gets `connected`, which says `success`, and concludes that it has logged in. With wrong keys, that client sits waiting for trades that never come. So check the text of each reply, not just its type:

```python
import asyncio
import csv
import json
import os
from pathlib import Path

import websockets

ALPACA_WS = "wss://stream.data.alpaca.markets/v2/iex"
API_KEY = os.environ["ALPACA_API_KEY"]
API_SECRET = os.environ["ALPACA_API_SECRET"]
TICKERS = ["AAPL", "MSFT", "GOOG"]

OUTPUT = Path("data/streaming/trades.csv")
OUTPUT.parent.mkdir(parents=True, exist_ok=True)

class StreamError(Exception):
    """The server reported a problem that may clear up on its own."""

class StreamRejected(Exception):
    """The server turned us down for a reason that retrying won't fix."""

# Wrong keys, too many symbols, feed not included in your plan
FATAL_CODES = {402, 405, 409}

async def read_reply(ws) -> dict:
    reply = json.loads(await asyncio.wait_for(ws.recv(), timeout=10))[0]
    if reply["T"] == "error":
        kind = StreamRejected if reply["code"] in FATAL_CODES else StreamError
        raise kind(f"{reply['code']}: {reply['msg']}")
    return reply

async def authenticate(ws):
    welcome = await read_reply(ws)
    if welcome.get("msg") != "connected":
        raise StreamError(f"Expected a welcome message, got {welcome}")

    await ws.send(json.dumps({"action": "auth", "key": API_KEY, "secret": API_SECRET}))
    reply = await read_reply(ws)
    if reply.get("msg") != "authenticated":
        raise StreamError(f"Expected a login reply, got {reply}")

async def subscribe(ws, tickers: list):
    await ws.send(json.dumps({"action": "subscribe", "trades": tickers}))
    reply = await read_reply(ws)
    print(f"Subscribed to trades for {reply['trades']}")

async def record_trades(ws):
    await authenticate(ws)
    await subscribe(ws, TICKERS)

    with open(OUTPUT, "a", newline="") as f:
        writer = csv.writer(f)
        if f.tell() == 0:   # new file: write the column names first
            writer.writerow(["symbol", "price", "size", "timestamp"])

        async for raw in ws:
            for msg in json.loads(raw):
                if msg["T"] == "t":  # trade event
                    writer.writerow([msg["S"], msg["p"], msg["s"], msg["t"]])
                    print(f"{msg['S']} {msg['p']} @ {msg['t']}")
            f.flush()

async def main():
    async with websockets.connect(ALPACA_WS) as ws:
        await record_trades(ws)

if __name__ == "__main__":
    asyncio.run(main())
```

The keys come from environment variables, so they never end up in your repository. [Secrets Management](/article/scheduling-and-automating-pipelines/#secrets-management) covers the ways to set them.

## Reconnection with Exponential Backoff

WebSocket connections drop — network blips, server restarts, rate limit resets. A production client needs automatic reconnection.

```python
import asyncio
import logging
import random
import time

import websockets

logger = logging.getLogger(__name__)

HEALTHY_AFTER = 60   # seconds a connection must last to count as recovered

async def connect_with_retry(uri: str, handler, max_failures: int = 10):
    failures = 0

    while failures < max_failures:
        started = time.monotonic()
        try:
            async with websockets.connect(uri, ping_interval=20, ping_timeout=10) as ws:
                await handler(ws)
            logger.info("Server closed the connection")
        except (OSError, TimeoutError, StreamError, websockets.WebSocketException) as e:
            logger.warning("Connection lost: %r", e)

        if time.monotonic() - started > HEALTHY_AFTER:
            failures = 0

        delay = min(2 ** failures, 60) + random.random()   # 1s, 2s, 4s ... about a minute
        failures += 1
        logger.info("Reconnecting in %.1fs (%d of %d)", delay, failures, max_failures)
        await asyncio.sleep(delay)

    raise RuntimeError(f"Gave up after {max_failures} failed connections in a row")
```

Pass your message-handling coroutine as `handler`. For the Alpaca example, that means replacing the body of `main()` with `await connect_with_retry(ALPACA_WS, record_trades)`.

Two details keep this loop from hiding problems:

- **`StreamRejected` isn't caught.** Wrong keys will still be wrong in a minute, so the program stops and shows the error. A bug in your own handler stops it too, instead of being retried ten times.
- **The failure count resets only after a minute of healthy connection.** If it reset on every successful connect, a server that accepts you and then drops you straight away would keep the loop running forever.

The `websockets` library can also reconnect on its own: `async for ws in websockets.connect(uri):` starts a fresh connection each time the last one ends, with its own backoff. Use that when every error is worth retrying.

## Writing to a Database Instead of CSV

Start with CSV append. It requires no schema, no setup, and you can open the file in any tool immediately. Once you have data flowing and understand its shape, migrate to SQLite or a proper database. The temptation to engineer the storage layer before you understand the data is real — resist it. Many streaming projects never make it to production because they spent the first week on the wrong problem.

That said, CSV append is simple but creates large files with no query capability. SQLite works well for streaming data with a simple write loop once you're ready to move on.

```python
import sqlite3
from datetime import datetime, timezone

conn = sqlite3.connect("data/streaming/trades.db")
conn.execute("""
    CREATE TABLE IF NOT EXISTS trades (
        symbol TEXT,
        price REAL,
        size INTEGER,
        timestamp TEXT,
        received_at TEXT
    )
""")
conn.commit()

def save_trade(symbol, price, size, timestamp):
    conn.execute(
        "INSERT INTO trades VALUES (?, ?, ?, ?, ?)",
        (symbol, price, size, timestamp, datetime.now(timezone.utc).isoformat()),
    )
    conn.commit()
```

For higher write throughput, batch inserts:

```python
BUFFER = []
FLUSH_EVERY = 100  # rows

def flush():
    if BUFFER:
        with conn:   # commits at the end, or rolls back if an insert fails
            conn.executemany("INSERT INTO trades VALUES (?, ?, ?, ?, ?)", BUFFER)
        BUFFER.clear()

def buffer_trade(symbol, price, size, timestamp):
    BUFFER.append((symbol, price, size, timestamp, datetime.now(timezone.utc).isoformat()))
    if len(BUFFER) >= FLUSH_EVERY:
        flush()
```

The buffer almost never ends on a round hundred, so write the remainder when the program stops:

```python
try:
    asyncio.run(main())
finally:
    flush()   # runs on Ctrl+C and on errors too
```

Without that `finally`, up to 99 trades disappear every time you stop the script.

## Aggregating Real-Time Ticks into OHLCV Bars

Raw tick data is noisy. Most analyses work on aggregated bars (1-minute, 5-minute, etc.). Build bars from ticks in real time:

```python
from collections import defaultdict
from datetime import datetime, timedelta

bars = defaultdict(lambda: {"open": None, "high": None, "low": None, "close": None, "volume": 0})

BAR_MINUTES = 1

def update_bar(symbol: str, price: float, size: int, ts: datetime):
    # Determine which bar this tick belongs to
    bar_key = ts.replace(second=0, microsecond=0) - timedelta(minutes=ts.minute % BAR_MINUTES)

    bar = bars[(symbol, bar_key)]

    if bar["open"] is None:
        bar["open"] = price
    bar["high"] = price if bar["high"] is None else max(bar["high"], price)
    bar["low"] = price if bar["low"] is None else min(bar["low"], price)
    bar["close"] = price
    bar["volume"] += size

    return bar_key, bar
```

Alpaca sends timestamps as text, such as `2026-12-30T15:30:00.123456789Z`, so convert before calling the function: `update_bar(msg["S"], msg["p"], msg["s"], datetime.fromisoformat(msg["t"]))`. This needs Python 3.11 or newer. Older versions reject the trailing `Z` and the nanoseconds.

When a trade arrives for a later `bar_key`, the previous bar is finished and ready to save or feed to a model. Trades can arrive slightly out of order, so wait a few seconds before you treat a bar as final.

## Monitoring Stream Health

A stream that silently stalls is worse than a stream that crashes loudly. Add heartbeat monitoring:

```python
import asyncio
import time

STALE_AFTER_SECONDS = 30
last_message_at = time.monotonic()

def mark_alive():
    global last_message_at
    last_message_at = time.monotonic()

async def monitor_health():
    while True:
        await asyncio.sleep(10)
        age = time.monotonic() - last_message_at
        if age > STALE_AFTER_SECONDS:
            logger.warning("No messages for %.0fs, stream may be stalled", age)
```

Call `mark_alive()` for every message, as the first line inside `async for raw in ws:`. Then run the monitor next to the stream:

```python
async def main():
    await asyncio.gather(
        connect_with_retry(ALPACA_WS, record_trades),
        monitor_health(),
    )
```

`time.monotonic()` is a clock that only moves forward, so the age stays right even when the system clock is adjusted. Choose the limit to suit the data. Thirty seconds is reasonable for heavily traded stocks during market hours, but nights and weekends are silent, and a warning every ten seconds from Friday evening to Monday morning teaches people to ignore the warning. Only check while the market is open.

## When to Use WebSockets vs. REST

| Use case | Use |
|----------|-----|
| Historical data, bulk download | REST |
| Data updated once per minute or slower | REST with polling |
| Real-time prices, order books | WebSocket |
| News and events as they happen | WebSocket or SSE |
| IoT sensor streams | WebSocket or MQTT |

WebSockets add operational complexity — reconnection logic, heartbeat handling, buffer management. Use them when the latency or efficiency of polling is genuinely a problem. The reconnection code in this article is largely copy-paste, so the operational overhead is lower than it sounds. The real question is whether your data genuinely changes faster than you can poll it. If you're polling once a minute and the data updates every 30 seconds, WebSockets are worth it. If you're polling once every 5 minutes, keep polling.

## Next Steps

- **[Scheduling and Automating Pipelines](/article/scheduling-and-automating-pipelines/)** — Running your streaming collector as a persistent service.
- **[Pulling Data from REST APIs](/article/pulling-data-from-apis/)** — The polling alternative for lower-frequency data.
- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)** — The foundational pipeline pattern that streaming and polling architectures build on.
