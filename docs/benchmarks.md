# NexAITrace benchmarks

Only numbers we measured ourselves, with how. Re-run them on your own hardware: they depend on CPU, disk and network.

## Run 1: 27 November 2026, a laptop (everything on one machine)

| | |
|---|---|
| Machine | Intel Core i7-10750H (6 cores), 16 GB RAM, NVMe SSD, Windows 10 |
| NexAITrace | one process: `uvicorn app.main:app` (one worker, Python 3.14), default settings |
| Database | PostgreSQL 17.9 on the same laptop, default settings |
| Load generator | `scripts/loadtest.py` on the same laptop, so it competes with the server for CPU |

### Ingestion (`POST /v1/traces`)

Method: `scripts/loadtest.py --stages 5,10,20,40,80,160,320,640 --seconds 30` (two runs of stages). Each run is an
agent run of 8 spans (model calls, a search, tool calls), 5 runs per request, protobuf, open loop (requests go out on
schedule whether or not earlier ones finished). About 1 in 20 runs is a failure.

| Runs per second | Spans per second | Requests failed | p50 | p95 | p99 |
|---:|---:|---:|---:|---:|---:|
| 5 | 40 | 0 % | 40 ms | 60 ms | 100 ms |
| 20 | 160 | 0 % | 30 ms | 40 ms | 40 ms |
| 80 | 640 | 0 % | 30 ms | 30 ms | 50 ms |
| **160** | **1,280** | **0 %** | **30 ms** | **40 ms** | **50 ms** |
| 320 | 2,560 | 0 % | 5.2 s | 9.4 s | 9.8 s |
| 640 | 5,120 | 0 % | 24.9 s | 45.8 s | 47.6 s |

**Reading it:** one process on this laptop takes **160 agent runs a second (about 1,280 spans a second, or about
13.8 million runs a day) with p95 under 50 ms**. At 320 runs a second every request was still accepted but answers
slowed to seconds: past its capacity. Nothing was refused at any rate. A dedicated server, more Uvicorn workers or
more instances raise these numbers; we will publish them only once measured.

**Again with weekly partitions** (the spans table partitioned by week, same laptop, same method, after the
conversion's statistics were in place): 40, 80 and 160 runs a second at p95 40 to 50 ms, no failed requests;
320 runs a second still overloaded (p95 4.2 s). Capacity unchanged.

### LLM gateway: time it adds to a model call

Method: `scripts/gateway_overhead.py --requests 500`, twice: the same OpenAI-style chat request sent 500 times one
after another straight to a local fake provider (which answers in about 2 ms), then 500 times through
`/gateway/fake/v1/chat/completions`. Each gateway call is also recorded (in the background).

| | p50 | p95 |
|---|---:|---:|
| Straight to the provider | 1.8 ms | 2.6 ms |
| Through the gateway | 9.3 to 9.8 ms | 11.5 to 13.3 ms |
| **Added by the gateway** | **7.5 to 7.9 ms** | **8.9 to 10.5 ms** |

For comparison, a real model call usually takes hundreds of milliseconds to several seconds.

## Not measured yet

- Larger servers, several workers or instances, managed PostgreSQL in the cloud.
- Dashboards with months of data (query times as the tables grow).
- The MCP proxy's added time.
