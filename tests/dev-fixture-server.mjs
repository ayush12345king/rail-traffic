// Local UI check ONLY: runs the real server with RailRadar replaced by synthetic fixtures.
// Usage: node tests/dev-fixture-server.mjs   (never deploy this file's behaviour)
import { fixtureResponder } from './fixtures.js';
process.env.RAILRADAR_API_KEY = 'fixture-not-a-real-key';
const respond = fixtureResponder({ now: Date.now() });
const real = globalThis.fetch;
globalThis.fetch = (url, opts) => String(url).startsWith('https://api.railradar.in/') ? Promise.resolve(respond(url, opts)) : real(url, opts);
await import('../server.mjs');
