# english-booth
영어부스 운영에 필요한 앱을 만드는 공간

## 🏰 Welcome to Hogwarts (마법학교 영어 체험 부스)

「2026 도전! 영어인증 한마당」 초등 체험 부스용 웹앱입니다.
설치 없이 브라우저(크롬 권장)에서 바로 실행됩니다.

| 단계 | 앱 | 하는 일 |
|---|---|---|
| 2 | 🎩 `sorting.html` Sorting Ceremony | 영어 질문 4개 → 모자가 기숙사 추천 → 학생이 최종 선택(Your Choice) |
| 3 | 🪄 `spell.html` Spell Challenge | 그림 보고 영어 단어 말하기 (음성 인식, Beginner/Advanced) |
| 4 | 🗝️ `forbidden.html` Forbidden Room | 단서 듣고 물건 찾기 ("Don't touch the ...!") → 위치를 문장으로 말하기 |
| 5 | 🥤 `final.html` Final Spell | 컵스택 영어 지시문 보여주기·읽어주기 (원어민 부재 시 대체) |
| 6 | 🎡 `roulette.html` Magic Prize Wheel | 상품 룰렛 (드래곤 알 Common·Rare·Legendary · 마법 물약 · 복불복 젤리 · 초대장). 남은 개수만큼 칸이 넓어지고 당첨되면 1씩 줄어듦 |

첫 화면 `index.html`의 **선생님 메뉴**에서 참여 현황(기숙사별 인원 등), 읽어주기 속도, 소리·마이크 점검을 할 수 있습니다.

### 접속 주소
- **GitHub Pages (부스 운영용, 음성 인식 작동)**: https://taehha-netizen.github.io/english-booth/
  - 처음 한 번만 설정: 저장소 Settings → Pages → Source: *Deploy from a branch* → 브랜치 `claude/optimistic-hypatia-4bsbqx`, 폴더 `/ (root)` → Save
- **claude.ai 미리보기 (공유용, 마이크 미작동)**: https://claude.ai/artifact/KLkX4SKcbesoQgatHV1xek

### 사용 방법
1. 태블릿에서 **크롬**으로 접속 (음성 인식은 크롬 + 인터넷 연결 필요)
2. 처음 🎤를 누르면 마이크 권한 **허용**
3. 마이크가 안 될 때는 선생님이 **✔ 통과** 버튼으로 진행

### 상품 이미지 넣기
`assets/prizes/` 폴더에 `dragon-egg-small.webp`(Common), `dragon-egg-medium.webp`(Rare), `dragon-egg-large.webp`(Legendary), `magic-potion.webp`, `invitation-card.webp`, `random-flavor-jelly.webp`(Strange-Flavored Jelly Beans) 이름으로 넣으면 룰렛과 당첨 화면에 자동으로 나옵니다. (png 대신 jpg를 쓰려면 `roulette.html` 위쪽 `PRIZES`의 `img` 경로만 바꾸세요.)

### 단어·질문 바꾸기
각 HTML 파일 위쪽의 목록(`WORDS`, `QUESTIONS`, `SPOTS`, `ITEMS`, `SETS`)만 고치면 됩니다.

### 로컬 실행
```bash
python3 -m http.server 8000   # → http://localhost:8000
```

### 점검 스크립트 (`tests/`)
```bash
npm install --prefix tests acorn@8.11.3 --no-save
node tests/check-syntax.js                 # 오래된 브라우저(스탠바이미, 크롬 79) 문법 검사
python3 -m http.server 8765 &
NODE_PATH=$(npm root -g) node tests/iphone-tap-test.js   # 아이폰 탭 → 읽어주기 시작 시간
```
