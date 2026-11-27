// 아이폰처럼 탭했을 때 영어 읽어주기가 바로 시작되는지 확인 (손가락 뗀 순간 → 읽기 시작까지 걸린 시간)
// 사용: python3 -m http.server 8765 & NODE_PATH=$(npm root -g) node tests/iphone-tap-test.js
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765/';

// 실제 음성 대신 "언제 무엇을 읽으려 했는지"를 기록하는 가짜 읽기 장치
const SPY = `
  window.__log = [];
  document.addEventListener('touchend', () => __log.push({ type: 'touchend', t: performance.now() }), true);
  const fakeSynth = {
    speaking: false, pending: false, paused: false, _timer: null,
    getVoices() { return [{ name: 'Samantha', lang: 'en-US' }]; },
    speak(u) {
      __log.push({ type: 'speak', t: performance.now(), text: u.text, volume: u.volume });
      this.speaking = true;
      clearTimeout(this._timer);
      this._timer = setTimeout(() => { this.speaking = false; if (u.onend) u.onend(); }, u.text.trim() ? 600 : 20);
    },
    cancel() { __log.push({ type: 'cancel', t: performance.now() }); this.speaking = false; clearTimeout(this._timer); },
    resume() { this.paused = false; },
    pause() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: fakeSynth, configurable: true });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; this.volume = 1; };
`;

const rows = [];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  await p.addInitScript(SPY);
  p.on('pageerror', e => errs.push(e.message));

  // 탭(손가락 뗀 순간) 이후 첫 "실제 문장" 읽기까지의 시간
  async function tapAndMeasure(name, selector, wait = 700) {
    await p.evaluate(() => { window.__log.length = 0; });
    await p.tap(selector);
    await p.waitForTimeout(wait);
    const log = await p.evaluate(() => window.__log);
    const touch = log.find(e => e.type === 'touchend');
    const sp = log.find(e => e.type === 'speak' && e.text.trim());
    const ms = touch && sp ? Math.round(sp.t - touch.t) : null;
    const unlock = log.some(e => e.type === 'speak' && !e.text.trim() && e.volume === 0);
    rows.push([
      ms !== null && ms < 200 ? 'PASS' : 'FAIL', name,
      ms === null ? '읽기 없음' : ms + 'ms',
      sp ? '"' + sp.text.slice(0, 38) + '"' : '',
      unlock ? '(첫 탭에서 소리 잠금 해제)' : '',
    ]);
  }

  await p.goto(BASE + 'sorting.html'); await p.waitForTimeout(300);
  await tapAndMeasure('Sorting: 시작 버튼', '#go', 300);
  await tapAndMeasure('Sorting: 읽는 도중 🔊 다시 듣기', '#replay', 300);
  await tapAndMeasure('Sorting: 보기 고르기', '.opt[data-i="0"]', 300);

  await p.goto(BASE + 'spell.html'); await p.waitForTimeout(300);
  await tapAndMeasure('Spell: 단계 고르기', '.level[data-l="beginner"]');
  await tapAndMeasure('Spell: 🔊 발음 듣기', '#listen');
  await tapAndMeasure('Spell: ✔ 통과', '#pass');

  await p.goto(BASE + 'forbidden.html'); await p.waitForTimeout(300);
  await tapAndMeasure('Forbidden: 단계 고르기', '.level[data-l="beginner"]', 300);
  await tapAndMeasure('Forbidden: 읽는 도중 🔊 Listen again', '#again');

  await p.goto(BASE + 'final.html'); await p.waitForTimeout(300);
  await tapAndMeasure('Final: 단계 고르기', '.level[data-l="beginner"]', 300);
  await tapAndMeasure('Final: 읽는 도중 🔊 Again', '#again', 300);
  await tapAndMeasure('Final: Show the answer', '#showAns');
  await tapAndMeasure('Final: Next', '#next');

  await p.goto(BASE + 'index.html'); await p.waitForTimeout(300);
  await p.tap('summary');
  await tapAndMeasure('첫 화면: 🔊 소리 점검', '#ttsTest');

  for (const r of rows) console.log(r.join(' | '));
  const pass = rows.filter(r => r[0] === 'PASS').length;
  console.log('\n' + pass + '/' + rows.length + ' PASS, page errors: ' + (errs.length ? errs.join('; ') : 'none'));
  await b.close();
  process.exit(pass === rows.length && !errs.length ? 0 : 1);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
