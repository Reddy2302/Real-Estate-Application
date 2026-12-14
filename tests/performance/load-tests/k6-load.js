import http from "k6/http";
import { check, sleep } from "k6";

const API_URL = __ENV.QA_API_URL || "http://127.0.0.1:4100";
const WEB_URL = __ENV.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3100";

export const options = {
  stages: [
    { duration: "2m", target: 1 },   // Baseline
    { duration: "5m", target: 20 },  // Normal Load
    { duration: "5m", target: 50 },  // Moderate Load
    { duration: "2m", target: 100 }, // Stress Test
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:standard}": ["p(95)<500"],
    "http_req_duration{endpoint:search}": ["p(95)<1000"],
  },
};

export default function () {
  const home = http.get(`${WEB_URL}/`, { tags: { endpoint: "standard" } });
  check(home, { "home 200": (r) => r.status === 200 });

  const devs = http.get(`${API_URL}/api/developers?featured=true&limit=5`, { tags: { endpoint: "standard" } });
  check(devs, { "developers 200": (r) => r.status === 200 });

  const devDetail = http.get(`${API_URL}/api/developers/godrej-properties`, { tags: { endpoint: "standard" } });
  check(devDetail, { "developer detail 200": (r) => r.status === 200 });

  const search = http.get(`${API_URL}/api/properties/search?city=Bengaluru&bhk=3`, { tags: { endpoint: "search" } });
  check(search, { "search 200": (r) => r.status === 200 });

  sleep(0.5);
}
