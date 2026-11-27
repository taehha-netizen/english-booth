// 룰렛 점검: 멈춘 칸 = 발표한 상품인지, 확률 비율·남은 수량이 지켜지는지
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
  if (SHOTS) await p.screenshot({ path: SHOTS + '/wheel.png' });

  // 1) 바늘 아래 칸과 당첨 상품이 같은지 (실제로 4번 돌림)
  for (let k = 0; k < 4; k++) {
    await p.click('#spinBtn');
    if (k === 0 && SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: SHOTS + '/spinning.png' }); }
    await p.waitForSelector('#result:not([hidden])', { timeout: 9000 });
    const r = await p.evaluate(() => {
      const a = ((-angle % 360) + 360) % 360;
      const seg = Math.round(a / STEP) % SEGS.length;
      return { under: PRIZES[SEGS[seg]].en, shown: document.getElementById('prizeName').textContent };
    });
    ok(`돌리기 ${k + 1}: 바늘 아래 칸 = 당첨 상품`, r.under === r.shown, `${r.under} / ${r.shown}`);
    if (k === 0 && SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: SHOTS + '/result.png' }); }
    await p.click('#nextBtn');
  }

  // 2) 확률 비율 (1000번 뽑기만 해 봄)
  const dist = await p.evaluate(() => {
    conf.weight = { egg: 1, potion: 3, jelly: 6 }; conf.stock = { egg: '', potion: '', jelly: '' };
    const c = [0, 0, 0]; for (let i = 0; i < 3000; i++) c[pickPrize()]++; return c.map(x => Math.round(x / 30));
  });
  ok('확률 비율 1:3:6 → 약 10%·30%·60%', Math.abs(dist[0] - 10) <= 4 && Math.abs(dist[1] - 30) <= 5 && Math.abs(dist[2] - 60) <= 5, dist.join('% · ') + '%');
  const zero = await p.evaluate(() => { conf.weight = { egg: 0, potion: 1, jelly: 1 }; let n = 0; for (let i = 0; i < 2000; i++) if (pickPrize() === 0) n++; return n; });
  ok('확률 0인 상품은 안 나옴', zero === 0, `드래곤 알 ${zero}번`);

  // 3) 남은 수량: 드래곤 알 1개만 남기고 확률을 몰아주면 1번 나온 뒤 더 안 나옴
  await p.evaluate(() => { conf.weight = { egg: 100, potion: 1, jelly: 1 }; conf.stock = { egg: 1, potion: '', jelly: '' }; saveConf(); renderTable(); });
  await p.click('#spinBtn'); await p.waitForSelector('#result:not([hidden])', { timeout: 9000 });
  const first = await p.textContent('#prizeName'); await p.click('#nextBtn');
  const left = await p.evaluate(() => conf.stock.egg);
  const after = await p.evaluate(() => { let n = 0; for (let i = 0; i < 1000; i++) if (pickPrize() === 0) n++; return n; });
  ok('남은 수량 1 → 한 번 나오고 0이 됨', first === 'Dragon Egg' && left === 0, `${first}, 남은 수량 ${left}`);
  ok('수량 0이 되면 더 안 나옴', after === 0, `드래곤 알 ${after}번`);
  const none = await p.evaluate(() => { conf.stock = { egg: 0, potion: 0, jelly: 0 }; return pickPrize(); });
  ok('상품이 모두 떨어지면 돌리지 않음', none === -1);

  // 4) 지급 현황 표 & 폰 화면
  await p.click('summary');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/teacher.png', fullPage: true });
  const given = await p.evaluate(() => PRIZES.map(x => Magic.readStats()['prize_' + x.id] || 0).reduce((a, c) => a + c, 0));
  ok('지급 현황 기록', given === 5, `총 ${given}개 지급`);

  const m = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  m.on('pageerror', e => errs.push(e.message));
  await m.goto(BASE + 'roulette.html');
  await m.tap('#hub'); await m.waitForSelector('#result:not([hidden])', { timeout: 9000 });
  if (SHOTS) await m.screenshot({ path: SHOTS + '/phone-result.png' });
  const sw = await m.evaluate(() => document.documentElement.scrollWidth);
  ok('아이폰: 가운데 SPIN 탭으로 돌리기, 가로 넘침 없음', sw <= 390, `폭 ${sw}px`);

  for (const r of rows) console.log(r.join(' | '));
  const pass = rows.filter(r => r[0] === 'PASS').length;
  console.log(`\n${pass}/${rows.length} PASS, page errors: ${errs.length ? errs.join('; ') : 'none'}`);
  await b.close();
  process.exit(pass === rows.length && !errs.length ? 0 : 1);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
