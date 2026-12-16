# 대국 중심 화면 흐름 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱을 열면 홈 → 대국하기 → 한 화면에서 2명·판·옵션·핸디캡을 정해 바로 시작하는 흐름으로 바꾼다.

**Architecture:** 고르기 규칙(흑/백 배정, 바꾸기, 핸디캡 값)은 순수 함수 모듈 `src/game/setupRules.ts`로 빼서 단위 테스트하고, `GameSetup` 화면은 그 함수를 호출만 한다. "현재 프로필" 개념을 `ProfileContext`에서 없애고, 기존 `ProfilePicker`는 `/profiles`의 프로필 관리 화면으로 바뀐다. DB 스키마는 바꾸지 않는다.

**Tech Stack:** React 19, TypeScript, react-router-dom 7 (HashRouter), Dexie(IndexedDB), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-game-setup-flow-design.md`

## Global Constraints

- 코드 주석은 기존 파일처럼 영어, 커밋 메시지는 한국어 + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- DB 스키마(`src/lib/storage/db.ts`) 변경 금지. `AppSettings.lastProfileId`는 남기되 쓰지 않는다.
- 판 기본 목표: 5줄 1개, 7줄 2개, 9줄 3개. 핸디캡 범위 1~10.
- 따낼 돌 수는 사람을 따라간다(바꾸기 시 `targets`도 맞바꿈). 새로 들어온 자리·다시 고른 자리는 판 기본값.
- 혼자 두기 없음: 흑과 백은 서로 다른 프로필.
- 버튼 높이 최소 48px(기존 규칙). 드롭다운(`<select>`) 금지.
- 화면 문구는 스펙 그대로: `대국하기`, `이어 두기`, `바둑 두자!`, `대국 준비`, `누가 둘까요? 2명을 눌러요`, `＋ 새 프로필`, `⇄ 바꾸기`, `⚖ 핸디캡`, `2명을 골라 주세요`, `시작`, `프로필 관리`, `← 돌아가기`.
- 각 Task 끝에 `npm test` 전체 통과.

## Review Focus

- 프로필 관리에서 지난 대국의 한 사람을 지운 뒤 대국 준비를 열면: 아무도 안 골라져 있고 오류 없이 열려야 함 → Task 1 `initialPicks` 테스트, Task 3 화면 테스트.
- 진행 중인 대국의 프로필이 지워진 상태로 홈을 열면: 이어 두기 줄에 `?`가 나오고 화면이 깨지지 않아야 함 → Task 5 테스트.
- 예전 저장 설정(`lastGameSetup`)이 혼자 두기이거나 목표가 0·11 같은 범위 밖 값이면: 아무도 안 고르고 목표는 1~10 안으로 → Task 1 테스트.
- 2명이 이미 골라진 상태에서 새 프로필을 만들면: 자동으로 들어가지 않고 그대로 → Task 1 `fillEmpty` 테스트.
- 예전 주소(`/#/`, `/#/?edit=1`)로 열면: 홈으로 가야 함 → Task 5 App 경로 테스트, Task 7 e2e.

---

### Task 1: 고르기 규칙 모듈

**Files:**
- Create: `src/game/setupRules.ts`
- Test: `src/game/setupRules.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type BoardSize = 5 | 7 | 9
  export const HANDICAP_MIN = 1, HANDICAP_MAX = 10
  export interface Picks { black: string | null; white: string | null; targets: Record<Color, number> }
  export function defaultTarget(size: BoardSize): number          // 1 | 2 | 3
  export function defaultTargets(size: BoardSize): Record<Color, number>
  export function isHandicap(size: BoardSize, targets: Record<Color, number>): boolean // 둘 중 하나라도 기본값과 다르면 true
  export function tapPlayer(p: Picks, id: string, size: BoardSize): Picks
  export function swapPicks(p: Picks): Picks
  export function fillEmpty(p: Picks, id: string, size: BoardSize): Picks
  export function stepTarget(p: Picks, c: Color, delta: 1 | -1): Picks // 1~10에서 멈춤
  export function initialPicks(last: GameSetup | null, profileIds: string[]): { size: BoardSize; picks: Picks }
  ```
  `Color`은 `@engine`, `GameSetup`은 `../lib/storage/db`에서 가져온다.

- [ ] **Step 1: Write the failing tests** (`src/game/setupRules.test.ts`)

  `const empty = (size: BoardSize = 5): Picks => ({ black: null, white: null, targets: defaultTargets(size) })`

  - `defaults per board`: `defaultTarget(5)===1`, `(7)===2`, `(9)===3`.
  - `isHandicap`: `isHandicap(7,{1:2,2:2})===false`, `isHandicap(7,{1:1,2:2})===true`.
  - `first tap is black, second is white`: `tapPlayer(tapPlayer(empty(),'a',5),'b',5)` → `{black:'a', white:'b'}`.
  - `tapping a picked player un-picks only them`: from `{black:'a',white:'b'}` tap `'a'` → `{black:null, white:'b'}`; then tap `'c'` → `{black:'c', white:'b'}`.
  - `a third player replaces white`: from `{black:'a',white:'b'}` tap `'c'` → `{black:'a', white:'c'}`.
  - `new or re-picked seat starts at the board default`: picks `{black:'a', white:'b', targets:{1:1, 2:8}}` size 5; tap `'c'` → `targets` `{1:1, 2:1}`. From `{black:'a', white:'b', targets:{1:4, 2:8}}` tap `'a'` (un-pick, `targets[1]` → 1) then tap `'a'` again (re-pick into the empty black seat) → `{black:'a', white:'b', targets:{1:1, 2:8}}`.
  - `swap moves targets with the people`: `swapPicks({black:'a', white:'b', targets:{1:1, 2:8}})` → `{black:'b', white:'a', targets:{1:8, 2:1}}`.
  - `fillEmpty fills black first, then white, never replaces`: `fillEmpty(empty(),'n',5).black==='n'`; from `{black:'a', white:null}` → `white==='n'`; from `{black:'a', white:'b'}` → unchanged (same object values).
  - `stepTarget stays within 1..10`: from targets `{1:1}` step `-1` → 1; from `{1:10}` step `+1` → 10; from `{2:3}` step `+1` → 4.
  - `initialPicks keeps the last two players`: last setup black `'a'`, white `'b'`, size 9, targets `{1:1, 2:5}`, ids `['a','b','c']` → `{size:9, picks:{black:'a', white:'b', targets:{1:1, 2:5}}}`.
  - `initialPicks picks nobody when a player is gone, the game was solo, or there is no last setup`: ids `['a']` → both null; last with black=white=`'a'` → both null; `last=null`, ids `['a','b']` → both null and `size===5`, targets `{1:1, 2:1}`.
  - `initialPicks clamps old targets`: last targets `{1:0, 2:11}` size 7 → `{1:2, 2:2}` (범위 밖 값은 그 판 기본값).

- [ ] **Step 2: Run to verify failure**

  Run: `npx vitest run src/game/setupRules.test.ts`
  Expected: FAIL (module not found)

- [ ] **Step 3: Implement `src/game/setupRules.ts`** with the signatures above. All functions return new objects; un-pick sets that colour's target to the board default; the `size` field of `initialPicks` falls back to 5 when `last` is null.

- [ ] **Step 4: Run to verify pass**

  Run: `npx vitest run src/game/setupRules.test.ts`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add src/game/setupRules.ts src/game/setupRules.test.ts
  git commit -m "feat(setup): 2명 고르기와 핸디캡 규칙을 순수 함수로"
  ```

---

### Task 2: 프로필 만들기 창을 공용 컴포넌트로 분리

**Files:**
- Create: `src/components/ProfileEditor.tsx`
- Modify: `src/screens/ProfilePicker.tsx` (`ProfileEditor`, `AVATARS`, `errorText`, `Editor` 타입을 옮기고 import)
- Test: 기존 `src/screens/ProfilePicker.test.tsx` 그대로 통과

**Interfaces:**
- Produces:
  ```ts
  export const AVATARS: string[]
  export type Editor = { kind: 'add' } | { kind: 'edit'; profile: Profile }
  export function ProfileEditor(props: {
    editor: Editor; used: string[]; onClose(): void; onSaved(created: Profile | null): Promise<void>
  }): JSX.Element
  ```
  `onSaved`에 새로 만든 프로필(만들기일 때) 또는 `null`(고치기일 때)을 넘긴다. `createProfile`이 반환하는 `Profile`을 그대로 전달.

- [ ] **Step 1: Move the code** — 동작 변경 없이 옮기고, `onSaved` 인자만 추가. `ProfilePicker`는 `onSaved={async () => { ... }}` 그대로 써도 됨(인자 무시).
- [ ] **Step 2: Run** `npx vitest run src/screens/ProfilePicker.test.tsx` → PASS, `npx tsc -b` → 오류 없음.
- [ ] **Step 3: Commit**
  ```bash
  git add src/components/ProfileEditor.tsx src/screens/ProfilePicker.tsx
  git commit -m "refactor: 프로필 만들기 창을 공용 컴포넌트로 분리"
  ```

---

### Task 3: 대국 준비 화면

**Files:**
- Modify: `src/screens/GameSetup.tsx` (전체 다시 배치)
- Modify: `src/components/pickers.tsx` (`FacePicker`, `DotPicker` 삭제, `Pill`만 남김)
- Modify: `src/styles.css` (`.face-row/.face-btn`, `.dot-row/.dot`, `.more`, `.more-panel`, `.target-row` 삭제; 새 클래스 추가)
- Test: `src/screens/GameSetup.test.tsx` (다시 작성)

**Interfaces:**
- Consumes: Task 1 전부, Task 2 `ProfileEditor`/`Editor`, `useCurrentProfile().profiles`/`refresh`, `MAX_PROFILES`, `josa`.
- Produces: 없음(화면).

**화면 구조** (스펙 "대국 준비" 절, 위에서 아래로):
- 헤더: `<Link to="/home">← 홈</Link>`, `<h1>대국 준비</h1>`.
- `<h2>누가 둘까요? 2명을 눌러요</h2>` + 3열 격자. 각 얼굴은 `<button aria-pressed>`; 접근 이름은 고르지 않았으면 `아이`, 흑이면 `아이 흑`, 백이면 `아이 백`(배지 글자가 버튼 안에 있음, 동물 이모지는 `aria-hidden`). 끝에 `＋ 새 프로필` 버튼(프로필 < `MAX_PROFILES`일 때만).
- 2명이 골라졌을 때만: `⚫ 🐯 아이 vs ⚪ 🐻 아빠` 줄과 `⇄ 바꾸기` 버튼.
- `<h2>판</h2>` + 타일 3개, 접근 이름 `5줄`/`7줄`/`9줄`, `aria-pressed={size === n}`. 누르면 `size` 바꾸고 `targets = defaultTargets(n)`.
- `<h2>옵션</h2>` + `Pill` 5개: `↩ 무르기`, `⚠ 단수 경고`, `• 활로 표시`, `◎ 마지막 수`, `⚖ 핸디캡`.
  - 핸디캡 켜짐 여부는 컴포넌트 상태 `handicap`; 처음 값은 `isHandicap(size, picks.targets)`. 끄면 `targets = defaultTargets(size)`.
- `handicap`이 켜졌을 때만 두 줄: `role="group"`, `aria-label`은 `흑 따낼 돌`/`백 따낼 돌`. 글자는 `⚫ 🐯 ${josa('아이','이','가')} 따낼 돌`(안 골랐으면 `⚫ 흑이 따낼 돌`). 버튼 `−`(aria-label `줄이기`)·숫자·`+`(aria-label `늘리기`); 1에서 `−`, 10에서 `+`는 `disabled`.
- 2명이 안 골라졌으면 `<p className="hint">2명을 골라 주세요</p>`, `시작` 버튼 `disabled`.
- `시작`: 지금처럼 `updateAppSettings({ lastGameSetup })` → `clearCurrentGame()` → `saveCurrentGame(setup, [])` → `/game/play`. setup은 `{ kind:'capture', size, blackProfileId, whiteProfileId, targets, allowUndo, display }`.
- `＋ 새 프로필` → `ProfileEditor`(`kind:'add'`, `used`=현재 동물들). `onSaved(created)`에서 `refresh()` 후 `fillEmpty(picks, created.id, size)`.
- 첫 값: `getAppSettings()` 후 `initialPicks(s.lastGameSetup, profiles.map(p => p.id))`; `allowUndo`/`display`는 지난 설정, 없으면 `true` / `{ atari:true, liberties:false, lastMove:true }`.
- `profile`(현재 프로필)과 `/`로 돌려보내는 코드는 쓰지 않는다.

- [ ] **Step 1: Write the failing tests** (`GameSetup.test.tsx`, 기존 `renderSetup`/`startAndLoad` 도우미 유지, `twoProfiles`는 `lastProfileId` 설정 제거)
  - `starts only after two players are picked`: 프로필 2개, 처음엔 `시작` disabled, `2명을 골라 주세요` 보임. `/^아이/` → `/^아빠/` 누르고 시작 → 저장된 게임 `blackProfileId===a.id`, `whiteProfileId===b.id`, `targets {1:1,2:1}`, `size 5`.
  - `badges show who is black and white`: 둘을 누른 뒤 `getByRole('button',{name:'아이 흑'})`, `{name:'아빠 백'}` 존재, `aria-pressed="true"`.
  - `swap exchanges players and their handicap`: 고르고 `⚖ 핸디캡` 켬, 흑 `늘리기` 0번·백 `늘리기` 7번(백=8) → `⇄ 바꾸기` → 시작 → `black=b.id, white=a.id, targets {1:8, 2:1}`.
  - `board tile resets targets`: 핸디캡 켜고 흑 `늘리기` 2번 → `9줄` 누름 → 시작 → `size 9, targets {1:3,2:3}`.
  - `handicap off restores defaults`: 핸디캡 켜고 흑 늘림 → 핸디캡 끔 → 핸디캡 줄 없음, 시작 → `targets {1:1,2:1}`.
  - `handicap buttons stop at 1 and 10`: 핸디캡 켬 → 흑 `줄이기` disabled; `늘리기` 9번 → 숫자 `10`, `늘리기` disabled.
  - `defaults to the last game setup`: `lastGameSetup` = black b, white a, size 7, targets `{1:2,2:5}`, `allowUndo:false` → `아빠 흑`, `아이 백`, `7줄` pressed, 핸디캡 줄이 보이고 백 숫자 5, `↩ 무르기` pressed false.
  - `opens with nobody picked when a last player was deleted`: `lastGameSetup`의 white가 없는 id → 둘 다 `aria-pressed="false"`, 시작 disabled.
  - `a new profile fills the empty seat`: 프로필 1개(아이) 골라 흑 → `＋ 새 프로필` → 이름 `엄마` 저장 → `엄마 백` 버튼 존재.
  - `hides the add button at five profiles`: 프로필 5개 → `＋ 새 프로필` 없음.
  - `has no dropdowns`: `container.querySelector('select')===null`.

- [ ] **Step 2: Run** `npx vitest run src/screens/GameSetup.test.tsx` → FAIL.
- [ ] **Step 3: Implement** 위 구조. CSS: 얼굴 격자 3열(`.player-grid`), 배지(`.seat-badge.b/.w`, 목업 `game-flow-v3.html` 색), 핸디캡 칸(`.handicap`, `.stepper`, 버튼 48px).
- [ ] **Step 4: Run** `npm test` → PASS, `npx tsc -b` → 오류 없음.
- [ ] **Step 5: Commit**
  ```bash
  git add src/screens/GameSetup.tsx src/screens/GameSetup.test.tsx src/components/pickers.tsx src/styles.css
  git commit -m "feat(setup): 한 화면에서 2명·판·옵션·핸디캡을 고르는 대국 준비"
  ```

---

### Task 4: 프로필 관리 화면 (`/profiles`)

**Files:**
- Rename: `src/screens/ProfilePicker.tsx` → `src/screens/ProfileManager.tsx` (default export `ProfileManager`)
- Rename: `src/screens/ProfilePicker.test.tsx` → `src/screens/ProfileManager.test.tsx`
- Modify: `src/App.tsx` (`/profiles` 경로 추가; `/`는 이 Task에서는 아직 그대로 `ProfileManager`를 가리켜도 됨 — Task 5에서 바꿈)
- Modify: `src/screens/Settings.tsx` (링크 `to="/profiles"`), `src/screens/Settings.test.tsx`

**Interfaces:**
- Consumes: Task 2 `ProfileEditor`, `useCurrentProfile().profiles`/`refresh`.
- Produces: `ProfileManager` (경로 `/profiles`).

**동작:** 항상 편집 모드. 제목 `프로필 관리`, 헤더에 `← 돌아가기`(Settings와 같은 규칙: `location.key === 'default'`면 `/home`, 아니면 `navigate(-1)`). 카드마다 `✎`(aria-label `아이 바꾸기`)·`✕`(`아이 지우기`); 카드를 눌러도 편집 창. 프로필 < 5면 `＋ 추가` 카드. 지우기 확인 문구와 `deleteProfile`은 그대로. `✎ 편집`/`완료` 토글, `?edit=1`, `select` 호출, `누가 할까요?`, `눌러서 시작`은 없앤다.

- [ ] **Step 1: Write/adjust tests** (`ProfileManager.test.tsx`)
  - 유지: `hides the add card at 5 profiles`, `deletes a profile after confirmation`, `renames via edit`, `a new profile starts with an animal nobody uses yet`, 두 backdrop 테스트.
  - 바꿈: `creates a profile` — `＋ 추가` → 이름 저장 → 카드 보임, 화면 이동 없음.
  - 새: `back goes home when opened directly` — `/profiles`만 있는 기록에서 `← 돌아가기` → `AT /home`.
  - 새: `back returns to settings` — 기록 `['/settings','/profiles']` → `AT /settings`.
  - 삭제: `edit mode does not select`, `edit button hidden with no profiles`, `opens in edit mode from ?edit=1`.
  - `Settings.test.tsx`: `profile management opens the picker in edit mode` → `profile management opens /profiles`, 기대 `AT /profiles`.
- [ ] **Step 2: Run** `npx vitest run src/screens/ProfileManager.test.tsx src/screens/Settings.test.tsx` → FAIL.
- [ ] **Step 3: Implement** 위 동작. `.picker-top .corner` CSS는 삭제.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add -A src/screens src/App.tsx src/styles.css
  git commit -m "feat(profiles): 설정에서 여는 프로필 관리 화면, 돌아가기 버튼"
  ```

---

### Task 5: 홈과 앱 시작 경로, 현재 프로필 제거

**Files:**
- Modify: `src/App.tsx` (`/` → `<Navigate to="/home" replace />`; `*`도 `/home`)
- Modify: `src/state/ProfileContext.tsx` (`profile`, `select` 제거; `profiles`, `ready`, `refresh`만)
- Modify: `src/screens/Home.tsx`, `src/screens/Home.test.tsx`
- Modify: `src/styles.css` (`.home-top .who` 삭제, `.mbtn` 높이 96px → 56px 내외, 홈 그림 클래스 추가)
- Test: `src/App.test.tsx` (새로)

**Interfaces:**
- Consumes: `useCurrentProfile(): { profiles: Profile[]; ready: boolean; refresh(): Promise<void> }` (이 Task에서 이 모양으로 바뀜. `GamePlay`는 `profiles`만 쓰므로 영향 없음).

**홈 구조** (목업 A): 헤더 왼쪽 `바둑`, 오른쪽 `⚙`(aria-label `설정`, `/settings`). 가운데 작은 바둑판 그림(장식, `aria-hidden`)과 `바둑 두자!`. 아래 `이어 두기` 버튼(대국이 있을 때만) — 둘째 줄 `🐯 아이 vs 🐻 아빠 · 5줄 · 12수째`(같은 프로필이면 `🐯 혼자 · 5줄 · 12수째`, 없는 프로필은 동물 없이 `?`). 그 아래 `대국하기` 버튼 → `/game/new`. 프로필이 0개여도 홈이 보인다. 알림·InstallGuide 유지.

- [ ] **Step 1: Write/adjust tests**
  - `Home.test.tsx`: `family()`에서 `lastProfileId` 설정 제거. `profile chip goes to picker` 삭제.
  - `resume line names both players and the move`: 이어 두기 텍스트에 `🐯 아이 vs 🐻 아빠 · 5줄 · 2수째` 포함(수 1개 저장).
  - `self-play resume says 혼자`: `🐯 혼자 · 5줄 · 1수째`.
  - `resume line survives a deleted player`: 저장된 대국의 white id가 없는 id → 텍스트에 `vs ?` 포함.
  - `shows home with no profiles`: 프로필 없이 `대국하기` 버튼 보임, `대국하기` 누르면 `NEW`.
  - `App.test.tsx`: `<App />`을 `window.location.hash = '#/'`로 렌더 → `대국하기` 보임. `#/?edit=1`도 같음.
- [ ] **Step 2: Run** `npx vitest run src/screens/Home.test.tsx src/App.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** `ProfileContext.refresh`는 `listProfiles()`만 읽는다. `ProfileManager`·`GameSetup`에 `profile`/`select` 잔여 사용이 없게 한다(`npx tsc -b`로 확인).
- [ ] **Step 4: Run** `npm test` → PASS, `npx tsc -b` → 오류 없음.
- [ ] **Step 5: Commit**
  ```bash
  git add -A src
  git commit -m "feat(home): 앱을 열면 바로 홈, 현재 프로필 개념 제거"
  ```

---

### Task 6: 대국 화면 — 목표 6개 이상은 숫자로

**Files:**
- Modify: `src/screens/GamePlay.tsx:111-116` (`cap-dots` 부분)
- Modify: `src/styles.css` (`.cap-count`)
- Test: `src/screens/GamePlay.test.tsx`

- [ ] **Step 1: Write the failing test** `shows a number instead of dots for big targets`: targets `{1:1, 2:8}`로 시작 → 백 패널(`player-white`) 안에 `cap-count` 텍스트 `0 / 8`, `cap-dot` 없음; 흑 패널에는 `cap-dot` 1개. 두 패널 `aria-label` `따낸 돌 0 / 8`, `따낸 돌 0 / 1` 유지.
- [ ] **Step 2: Run** `npx vitest run src/screens/GamePlay.test.tsx` → FAIL.
- [ ] **Step 3: Implement:** `setup.targets[c] > 5`면 점 대신 `<span data-testid="cap-count">{captures} / {target}</span>`.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/screens/GamePlay.tsx src/screens/GamePlay.test.tsx src/styles.css
  git commit -m "feat(game): 목표가 6개 이상이면 따낸 돌을 숫자로 표시"
  ```

---

### Task 7: e2e를 새 흐름으로, 화면 확인

**Files:**
- Modify: `e2e/capture-game.spec.ts`

- [ ] **Step 1: Update helpers**
  - `startGame`: `page.goto('/')` → `대국하기` → `＋ 새 프로필`로 `아이`, `아빠` 만들기(만들면 흑·백에 자동으로 들어감) → `시작`. `addProfile`은 `＋ 새 프로필` 버튼과 `아이 흑`/`아빠 백` 버튼이 보이는지로 확인.
  - `shows the install guide…`: `page.goto('/')` 직후 홈에서 안내 확인(프로필 만들기 불필요).
  - `game setup has no dropdowns…`: `7줄` 누르고 시작 → `7줄 · 2개 따내면 승리`.
  - 새: `old start address opens home`: `page.goto('/#/?edit=1')` → `대국하기` 보임.
- [ ] **Step 2: Run** `npm run build; npx playwright test` → 7 passed.
- [ ] **Step 3: Screen check:** Playwright로 390×844와 iPad(설정의 기본 프로젝트) 크기에서 홈과 대국 준비(핸디캡 켠 상태) 스크린샷을 scratchpad에 저장해 사용자에게 보여준다. 대국 준비가 스크롤 1번 안쪽(화면 높이의 2배 이하)에 들어오는지 확인.
- [ ] **Step 4: Commit**
  ```bash
  git add e2e/capture-game.spec.ts
  git commit -m "test(e2e): 홈 → 대국하기 → 2명 고르기 흐름"
  ```
