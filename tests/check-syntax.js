// 모든 스크립트가 오래된 브라우저(크롬 79·스탠바이미 수준, ES2019)에서도 읽히는지 검사
// 사용: npm install --prefix tests acorn@8.11.3 && node tests/check-syntax.js
const path = require('path'), fs = require('fs');
const acorn = require(path.join(__dirname, 'node_modules', 'acorn'));
const root = path.join(__dirname, '..');
const files = ['assets/common.js', ...fs.readdirSync(root).filter(f => f.endsWith('.html'))];
let bad = 0;
for (const f of files) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  const chunks = f.endsWith('.js') ? [src] : [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  chunks.forEach((c, i) => {
    try { acorn.parse(c, { ecmaVersion: 2019, sourceType: 'script' }); }
    catch (e) { bad++; console.log(`${f} [script ${i}] ${e.message}`); }
  });
}
console.log(bad ? `FAIL ${bad}` : `ES2019 OK (${files.length} files)`);
process.exit(bad ? 1 : 0);
