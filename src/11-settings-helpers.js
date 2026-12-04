/* ================= settings & helpers ================= */
const settings = { time: 'maghrib', quality: isTouch ? 'low' : 'ultra', sound: true, best: 0, q2: 1 };
try { const s = JSON.parse(localStorage.getItem('lrr-settings') || 'null'); if (s) { Object.assign(settings, s); if (!s.q2 && !isTouch && s.quality === 'high') settings.quality = 'ultra'; settings.q2 = 1; } } catch (e) {}
function saveSettings() { try { localStorage.setItem('lrr-settings', JSON.stringify(settings)); } catch (e) {} }
let seed = 20261130;
function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rr = (a, b) => a + rnd() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1)), pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;
const mr = (a, b) => a + Math.random() * (b - a), mpick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
function hash(a, b = 0) { let h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
const HIGH = () => settings.quality === 'high' || settings.quality === 'ultra';
const ULTRA = () => settings.quality === 'ultra';

