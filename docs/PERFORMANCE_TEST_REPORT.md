# Performance & Load Test Report

## Test Configuration
- **Runner**: `tsx tests/performance/load-tests/load-runner.ts` (plus `tests/performance/load-tests/k6-load.js` for k6 CLI)
- **Targets**: `GET /` (Frontend `next dev`), `GET /api/developers?featured=true&limit=5`, `GET /api/developers/godrej-properties`, `GET /api/properties/search?city=Bengaluru&bhk=3`, `GET /api/projects?limit=12`
- **Database**: PostgreSQL 19 (`estate_marketplace_test`)

## Measured Results

| Profile | Total Requests | RPS | Error Rate | Avg (ms) | p50 (ms) | p90 (ms) | p95 (ms) | p99 (ms) | Search API p95 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Profile 1: Baseline (1 VU) | 221 | 21.4 | 0.00% | 46.6 | 15.6 | 141.0 | 168.9 | 333.0 | 31.1 |
| Profile 2: Normal Load (20 VUs) | 350 | 21.5 | 0.00% | 907.4 | 19.0 | 4476.2 | 4984.5 | 5719.3 | 125.1 |
| Profile 3: Moderate Load (50 VUs) | 510 | 23.0 | 0.00% | 1915.6 | 18.8 | 8624.7 | 9064.0 | 10253.7 | 170.9 |
| Profile 4: Stress Test (100 VUs) | 650 | 18.3 | 0.00% | 4585.7 | 157.4 | 23023.9 | 25843.4 | 28906.2 | 616.6 |

## Analysis
- **Reliability**: **0.00% error rate** across all 1,731 requests including the 100-VU stress test; zero server crashes or PostgreSQL connection pool exhaustion.
- **Search API Performance**: Search p95 was **31.1 ms** (1 VU), **125.1 ms** (20 VUs), **170.9 ms** (50 VUs), and **616.6 ms** (100 VUs), meeting the `< 1000 ms` target across all four profiles.
- **Overall p95 Note**: Profiles 2–4 overall `p95`/`p99` latency was dominated by `GET /` running against the single-process `next dev` Turbopack dev server; production deployments should always run compiled `next start` behind a CDN/reverse proxy.
