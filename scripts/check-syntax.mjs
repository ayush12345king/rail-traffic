// Syntax-checks every JavaScript file in the project (frontend and backend).
import { readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const skip = new Set(['node_modules', '.git', 'vendor']);
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = d + '/' + f; if (skip.has(f)) continue; if (statSync(p).isDirectory()) walk(p); else if (/\.(m?js)$/.test(f)) files.push(p); } })('.');
let bad = 0;
for (const f of files) { try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { bad++; console.error('SYNTAX ERROR', f, String(e.stderr)); } }
console.log(`${files.length - bad}/${files.length} files passed syntax check`);
process.exit(bad ? 1 : 0);
