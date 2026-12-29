const axios = require('axios');

const API_URL = (process.env.API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
const API_KEY = process.env.API_KEY || 'demo_tenant_key_a_2026';
const TOTAL = parseInt(process.env.TOTAL_REQUESTS || '200', 10);
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '20', 10);

const percentile = (sorted, p) => {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
};

const run = async () => {
  const latencies = [];
  let ok = 0;
  let err = 0;

  const worker = async (count) => {
    for (let i = 0; i < count; i += 1) {
      const start = performance.now();
      try {
        await axios.get(`${API_URL}/health`, { timeout: 5000 });
        ok += 1;
      } catch (_e) {
        err += 1;
      }
      latencies.push(performance.now() - start);
    }
  };

  const perWorker = Math.ceil(TOTAL / CONCURRENCY);
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(perWorker)));
  latencies.sort((a, b) => a - b);

  console.log(`Completed: ok=${ok}, err=${err}`);
  console.log(`p50=${percentile(latencies, 50).toFixed(1)}ms | p95=${percentile(latencies, 95).toFixed(1)}ms | p99=${percentile(latencies, 99).toFixed(1)}ms`);

  const tests = [
    { name: 'Missing x-api-key', fn: () => axios.post(`${API_URL}/login`, { username: 'a', password: 'b' }) },
    { name: 'SQLi/WebShell probe', fn: () => axios.post(`${API_URL}/login`, { username: "admin' OR 1=1 --", password: 'x' }, { headers: { 'x-api-key': API_KEY } }) },
    { name: 'Unauth admin stats', fn: () => axios.get(`${API_URL}/admin/stats`, { headers: { 'x-api-key': API_KEY } }) },
  ];

  for (const t of tests) {
    try {
      const r = await t.fn();
      console.log(`[FAIL?] ${t.name} -> HTTP ${r.status}`);
    } catch (e) {
      console.log(`[OK] ${t.name} -> HTTP ${e.response ? e.response.status : 'ERR'}`);
    }
  }
};

run();
