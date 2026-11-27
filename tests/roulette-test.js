// 룰렛 점검: 칸 크기 = 남은 개수 비율, 멈춘 칸 = 발표한 상품, 당첨되면 개수 -1, 0개면 칸이 사라짐
// 사용: python3 -m http.server 8765 & NODE_PATH=$(npm root -g) node tests/roulette-test.js [스크린샷 폴더]
const { chromium, devices } = require('playwright');
const BASE = 'http://localhost:8765/';
const SHOTS = process.argv[2] || '';
const rows = [];
const ok = (name, cond, note) => rows.push([cond ? 'PASS' : 'FAIL', name, note || '']);

(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'roulette.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForTimeout(400);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/wheel.png' });

  // 1) 처음 개수와 칸 크기 비율
  const start = await p.evaluate(() => { layout(); return { left: Object.assign({}, left), total: totalLeft(), spans: slices.map(s => [PRIZES[s.pi].id, Math.round(s.span * 10) / 10]) }; });
  ok('상품 6가지 + 처음 개수', start.total === 8 + 48 + 8 + 40 + 8 + 5, JSON.stringify(start.left));
  const card = start.spans.find(s => s[0] === 'card'), jelly = start.spans.find(s => s[0] === 'jelly');
  ok('칸 크기 ∝ 개수 (초대장 40 : 젤리 5 = 8배)', Math.abs(card[1] / jelly[1] - 8) < 0.1, `초대장 ${card[1]}° · 젤리 ${jelly[1]}°`);

  // 2) 실제로 4번 돌려서: 바늘 아래 칸 = 당첨 상품, 개수 1 감소
  for (let k = 0; k < 4; k++) {
    const before = await p.evaluate(() => Object.assign({}, left));
    await p.click('#spinBtn');
    if (k === 0 && SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: SHOTS + '/spinning.png' }); }
    await p.waitForSelector('#result:not([hidden])', { timeout: 9000 });
    const r = await p.evaluate(() => ({ under: PRIZES[sliceAt(-angle).pi], shown: document.getElementById('prizeName').textContent, left: Object.assign({}, left) }));
    ok(`돌리기 ${k + 1}: 바늘 아래 칸 = 당첨 상품`, r.under.en === r.shown, r.shown);
    ok(`돌리기 ${k + 1}: ${r.under.ko} 개수 1 줄어듦`, r.left[r.under.id] === before[r.under.id] - 1, `${before[r.under.id]} → ${r.left[r.under.id]}`);
    if (k === 0 && SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: SHOTS + '/result.png' }); }
    await p.click('#nextBtn');
  }

  // 3) 많이 돌렸을 때 개수 비율대로 나오는지 (같은 규칙으로 3만 번 뽑기)
  const dist = await p.evaluate(() => {
    PRIZES.forEach(x => { left[x.id] = x.count; }); layout();
    const c = {}; for (let i = 0; i < 30000; i++) { const id = PRIZES[sliceAt(Math.random() * 360).pi].id; c[id] = (c[id] || 0) + 1; }
    return PRIZES.map(x => [x.ko, Math.round(c[x.id] / 300), Math.round(x.count / totalLeft() * 100)]);
  });
  ok('당첨 비율 = 개수 비율', dist.every(d => Math.abs(d[1] - d[2]) <= 2), dist.map(d => `${d[0]} ${d[1]}%(기대 ${d[2]}%)`).join(', '));

  // 4) 0개가 된 상품은 칸이 사라짐, 모두 0이면 안 돌아감
  await p.evaluate(() => { left['egg-l'] = 1; saveConf(); renderTable(); drawWheel(); });
  const one = await p.evaluate(() => { left.potion = 0; left.card = 0; left['egg-m'] = 0; left['egg-s'] = 0; left.jelly = 0; saveConf(); drawWheel(); return slices.length; });
  await p.click('#spinBtn'); await p.waitForSelector('#result:not([hidden])', { timeout: 9000 });
  const shown = await p.textContent('#prizeName'); await p.click('#nextBtn');
  const after = await p.evaluate(() => ({ n: slices.length, txt: document.getElementById('wheelSpin').textContent }));
  ok('남은 상품 1개뿐이면 그 상품이 나옴', one === 1 && shown === 'Legendary Dragon Egg', shown);
  ok('모두 0개 → 칸 없음 + "No prizes left"', after.n === 0 && after.txt.includes('No prizes left'));
  await p.click('#spinBtn'); await p.waitForTimeout(300);
  ok('모두 0개면 돌아가지 않고 안내', (await p.textContent('#heard')).includes('남은 상품이 없어요'));

  // 5) 선생님 메뉴에서 개수 바꾸면 판이 바로 바뀜
  await p.click('summary');
  await p.fill('#n-jelly', '10'); await p.press('#n-jelly', 'Tab');
  await p.fill('#n-card', '30'); await p.press('#n-card', 'Tab');
  const sp = await p.evaluate(() => slices.map(s => [PRIZES[s.pi].id, Math.round(s.span)]));
  ok('메뉴에서 개수 입력 → 판 즉시 반영 (젤리 10 : 초대장 30)', sp.length === 2 && sp.find(s => s[0] === 'jelly')[1] === 90, JSON.stringify(sp));
  await p.click('#resetCount'); await p.click('#resetCount');
  const reset = await p.evaluate(() => totalLeft());
  ok('처음 개수로 되돌리기', reset === 117, `합계 ${reset}개`);
  if (SHOTS) { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.screenshot({ path: SHOTS + '/teacher.png' }); }

  // 6) 아이폰
  const m = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  m.on('pageerror', e => errs.push(e.message));
  await m.goto(BASE + 'roulette.html');
  if (SHOTS) await m.screenshot({ path: SHOTS + '/phone-wheel.png' });
  await m.tap('#hub'); await m.waitForSelector('#result:not([hidden])', { timeout: 9000 });
  const sw = await m.evaluate(() => document.documentElement.scrollWidth);
  ok('아이폰: 가운데 SPIN 탭으로 돌리기, 가로 넘침 없음', sw <= 390, `폭 ${sw}px`);

  for (const r of rows) console.log(r.join(' | '));
  const pass = rows.filter(r => r[0] === 'PASS').length;
  console.log(`\n${pass}/${rows.length} PASS, page errors: ${errs.length ? errs.join('; ') : 'none'}`);
  await b.close();
  process.exit(pass === rows.length && !errs.length ? 0 : 1);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
