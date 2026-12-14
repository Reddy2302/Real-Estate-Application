import { performance } from "node:perf_hooks";

const API_URL = (process.env.QA_API_URL ?? "http://127.0.0.1:4100").replace(/\/$/, "");
const WEB_URL = (process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100").replace(/\/$/, "");

type Profile = {
  name: string;
  vus: number;
  durationMs: number;
};

const PROFILES: Profile[] = [
  { name: "Profile 1: Baseline (1 VU)", vus: 1, durationMs: 10_000 },
  { name: "Profile 2: Normal Load (20 VUs)", vus: 20, durationMs: 15_000 },
  { name: "Profile 3: Moderate Load (50 VUs)", vus: 50, durationMs: 15_000 },
  { name: "Profile 4: Stress Test (100 VUs)", vus: 100, durationMs: 15_000 },
];

const TARGETS = [
  { name: "GET / (Frontend)", url: `${WEB_URL}/`, kind: "standard" },
  { name: "GET /api/developers", url: `${API_URL}/api/developers?featured=true&limit=5`, kind: "standard" },
  { name: "GET /api/developers/:slug", url: `${API_URL}/api/developers/godrej-properties`, kind: "standard" },
  { name: "GET /api/properties/search", url: `${API_URL}/api/properties/search?city=Bengaluru&bhk=3`, kind: "search" },
  { name: "GET /api/projects", url: `${API_URL}/api/projects?limit=12`, kind: "standard" },
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runProfile(profile: Profile) {
  const latencies: number[] = [];
  const searchLatencies: number[] = [];
  let total = 0;
  let errors = 0;
  const endAt = Date.now() + profile.durationMs;

  async function worker(workerId: number) {
    let i = workerId;
    while (Date.now() < endAt) {
      const target = TARGETS[i % TARGETS.length];
      i += 1;
      const start = performance.now();
      try {
        const res = await fetch(target.url);
        await res.arrayBuffer();
        const elapsed = performance.now() - start;
        total += 1;
        latencies.push(elapsed);
        if (target.kind === "search") searchLatencies.push(elapsed);
        if (!res.ok) errors += 1;
      } catch {
        total += 1;
        errors += 1;
      }
    }
  }

  const startedAt = performance.now();
  await Promise.all(Array.from({ length: profile.vus }, (_, idx) => worker(idx)));
  const totalSec = (performance.now() - startedAt) / 1000;

  latencies.sort((a, b) => a - b);
  searchLatencies.sort((a, b) => a - b);
  const avg = latencies.reduce((s, v) => s + v, 0) / Math.max(1, latencies.length);
  const errorRate = (errors / Math.max(1, total)) * 100;

  return {
    profile: profile.name,
    totalRequests: total,
    rps: Number((total / totalSec).toFixed(1)),
    errorRatePct: Number(errorRate.toFixed(2)),
    avgMs: Number(avg.toFixed(1)),
    p50Ms: Number(percentile(latencies, 50).toFixed(1)),
    p90Ms: Number(percentile(latencies, 90).toFixed(1)),
    p95Ms: Number(percentile(latencies, 95).toFixed(1)),
    p99Ms: Number(percentile(latencies, 99).toFixed(1)),
    searchP95Ms: Number(percentile(searchLatencies, 95).toFixed(1)),
  };
}

async function main() {
  const results = [];
  for (const profile of PROFILES) {
    const summary = await runProfile(profile);
    results.push(summary);
    console.log(JSON.stringify(summary));
  }
}

void main();
