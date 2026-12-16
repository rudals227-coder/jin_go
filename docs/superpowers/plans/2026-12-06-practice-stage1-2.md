# 연습 1~2단계 Implementation Plan

> **2026-12-16 변경:** 연습(문제 풀이) 기능은 삭제됨. 앱은 대국에 집중함. 이 문서의 연습 관련 내용은 기록으로만 남김.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈의 '연습'을 살려 1단계(단수) 15문제·2단계(연결과 끊기) 12문제를 풀고, 프로필별 진행·판 표시 설정·어른용 문제 확인 화면을 갖춘다. 첫 작업으로 손상된 '이어 두기'를 고친다.

**Architecture:** 퍼즐 판정은 엔진 패키지(`packages/go-engine/src/puzzle.ts`)의 순수 함수로, 둔 수를 실제로 두고 목표 달성으로 판정한다. 퍼즐 데이터는 `data/puzzles/*.json`이고, Vitest 검증이 모든 빈칸을 둬 보아 엔진이 받아들이는 자리 집합이 `answers`와 같은지 확인한다. 화면은 기존 HashRouter에 연습 경로 3개와 `/review`를 더하고, 진행은 기존 Dexie 테이블 `progress`/`attempts`를 채운다(새 인덱스 없음 → 스키마 버전 그대로).

**Tech Stack:** Vite + React 19 + TS, react-router-dom(HashRouter), Dexie, Vitest + Testing Library(jest-dom 없음), Playwright WebKit(iPad).

**Spec:** `docs/superpowers/specs/2026-12-06-practice-stage1-2-design.md` (상위: `docs/superpowers/specs/2026-12-06-baduk-learning-game-design.md`)

## Global Constraints

- 드롭다운(`<select>`)·스크롤 선택창 금지. 고르는 것은 모두 누르는 버튼(`role="radio"`/`aria-pressed`).
- 누르는 영역 최소 48px.
- 표준 바둑 용어(단수, 활로, 호구 …). 문구는 짧게, 유아화하지 않는다.
- 새 라이브러리 금지(애니메이션 포함).
- 좌표 표기 `a1` = 왼쪽 아래(`parsePoint`/`pointToLabel`).
- 오답 재생: 수 사이 600ms, 마지막 수 뒤 2000ms 후 되돌림. 응수 없는 오답: 1200ms 후 되돌림.
- 정답 효과음 `win`, 오답 효과음 `illegal`(`playSound`), 설정의 효과음 끄기를 따른다.
- 문제 확인 화면은 `progress`/`attempts`에 아무것도 쓰지 않는다.
- 기존 테스트 119개와 E2E 6개는 계속 통과해야 한다.

## Review Focus

1. 오답 재생·되돌림 중이나 정답 창이 열린 뒤 판을 또 누름 → 아무 수도 놓이지 않고 기록도 바뀌지 않는다. (Task 6 테스트)
2. 재생 도중 ←/▦로 화면을 떠남 → 타이머가 정리되어 경고·상태 변경이 없다. (Task 6 테스트)
3. 존재하지 않는 경로(`/practice/9`, `/practice/1/99`, `/practice/3`) → `/practice`로 돌아간다. (Task 5 테스트)
4. 퍼즐 JSON에서 사라진 id의 `progress` 줄 → 진행률·다음 문제 계산에서 무시된다. (Task 3 테스트)
5. 프로필을 고르지 않은 상태로 연습·문제 확인 경로에 직접 들어옴 → `/`(프로필 선택)으로 간다. (Task 5 테스트)

---

### Task 1: 손상된 '이어 두기' 복구

**Files:**
- Modify: `src/lib/storage/repo.ts`, `src/screens/Home.tsx`, `src/screens/GamePlay.tsx`, `src/styles.css`
- Test: `src/lib/storage/repo.test.ts`, `src/screens/Home.test.tsx`, `src/screens/GamePlay.test.tsx`

**Interfaces:**
- Produces: `loadResumableGame(): Promise<{ game: CurrentGame | null; dropped: boolean }>` — `loadCurrentGame()` 후 `replay(game.setup.size, game.moves)`가 throw하면(좌표 오류·불법 수·크기 불일치) `clearCurrentGame()` 하고 `{ game: null, dropped: true }`.

- [ ] **Step 1: 실패하는 테스트**
  - repo: `it('drops a saved game whose moves cannot be replayed')` — `saveCurrentGame(setup5, ['c3', 'c3'])` 후 `loadResumableGame()` → `{ game: null, dropped: true }`, `loadCurrentGame()` → `undefined`. 정상 수순은 `{ game: <그 대국>, dropped: false }`.
  - Home: `it('tells once that the saved game could not be loaded')` — 손상된 대국 저장 후 Home 렌더 → `screen.findByRole('status')` 텍스트 `이어 둘 대국을 불러오지 못했어요`, `/이어 두기/` 버튼 없음.
  - GamePlay: `it('goes home when the saved game is broken')` — 손상 대국으로 `/game/play` 렌더 → `/home` 경로로 이동(테스트 라우터의 home 자리 텍스트 확인), 화면이 비지 않는다.
- [ ] **Step 2:** `npx vitest run src/lib/storage src/screens/Home src/screens/GamePlay` → 3개 FAIL.
- [ ] **Step 3: 구현** — Home은 `loadResumableGame`을 쓰고 `dropped` 또는 `location.state?.resumeFailed`면 `<p role="status" className="notice">` 표시. GamePlay는 `dropped`면 `navigate('/home', { replace: true, state: { resumeFailed: true } })`.
- [ ] **Step 4:** 같은 명령 PASS, `npm test` 전체 PASS.
- [ ] **Step 5: Commit** — `fix(game): drop an unreadable saved game and say so on home`

---

### Task 2: 엔진 퍼즐 판정기

**Files:**
- Create: `packages/go-engine/src/puzzle.ts`; Modify: `packages/go-engine/src/index.ts` (export)
- Test: `packages/go-engine/test/puzzle.test.ts`

**Interfaces:**
- Produces (모두 `@engine`에서 export):
  ```ts
  type PuzzleColor = 'black' | 'white'
  interface PuzzleBase { id: string; size: 5 | 7; toPlay: PuzzleColor; setup: { black: string[]; white: string[] }; mission: string; hint: { focus: string[] } }
  type Goal =
    | { kind: 'capture'; stones: string[] }
    | { kind: 'escape'; stones: string[]; minLiberties: number }
    | { kind: 'connect'; stones: string[] }
    | { kind: 'cut'; stones: string[] }
  interface GoalPuzzle extends PuzzleBase { type: 'goal'; goal: Goal; answers: string[]; success: string; refutations?: Record<string, { moves: string[]; say: string }> }
  interface ChoicePuzzle extends PuzzleBase { type: 'choice'; options: string[]; answer: number; verify?: { kind: 'liberties'; stone: string } }
  type Puzzle = GoalPuzzle | ChoicePuzzle
  function puzzleStart(p: Puzzle): GameState
  type MoveJudgement = { kind: 'illegal'; reason: IllegalReason } | { kind: 'correct'; state: GameState } | { kind: 'wrong'; state: GameState }
  function judgeMove(p: GoalPuzzle, label: string): MoveJudgement
  function correctPoints(p: GoalPuzzle): string[]          // 모든 빈칸 중 judgeMove가 correct인 자리, 라벨 정렬
  function isConnected(state: GameState, stones: string[]): boolean // stones 색 = 방어자, state.toPlay = 공격자
  function isCut(state: GameState, stones: string[], cutter: Point): boolean // state.toPlay = 끊긴 쪽
  function libertyCount(state: GameState, label: string): number
  ```
- 판정 규칙(스펙 5장): capture = 지정 돌 중 하나라도 판에서 사라짐. escape = 지정 돌 그룹 활로 ≥ minLiberties. connect = `isConnected`(이미 한 그룹, 또는 공격자의 모든 합법 수 A에 대해 방어자의 한 수 D로 지정 돌이 한 그룹이 되거나 A의 돌이 따내짐). cut = `isCut`(상대의 모든 합법 수 O 뒤에도 지정 돌이 한 그룹이 아니고 `cutter` 자리에 내 돌이 남아 있음). 공격자/상대의 "수 없음"(패스)도 한 경우로 친다.

- [ ] **Step 1: 실패하는 테스트** (`packages/go-engine/test/puzzle.test.ts`, 5×5, 흑 차례)
  - capture: 백 c3, 흑 b3 c4 d3 → `judgeMove(c2).kind === 'correct'`, `judgeMove(e5).kind === 'wrong'`, `correctPoints` = `['c2']`; 이미 돌이 있는 `b3` → `'illegal'`.
  - escape: 흑 c3, 백 b3 d3 c4, goal escape [c3] min 3 → `correctPoints` = `['c2']`.
  - connect 실선: 흑 b3 d3, 백 c4 c2, goal connect [b3, d3] → `['c3']`.
  - `isConnected` 호구: 흑 b2 c3 d2, 백 차례, [b2, d2] → `true`; 흑 b2 d2만 → `false`.
  - cut: 백 b3 c4, 흑 b4, goal cut [b3, c4] → `correctPoints` = `['c3']`.
  - cut 실패(끊은 돌이 잡힘): 백 b3 c4 d3, 흑 b4 → `judgeMove(c3).kind === 'wrong'`.
  - `libertyCount(puzzleStart(백 c3 / 흑 b3), 'c3') === 3`.
- [ ] **Step 2:** `npx vitest run packages/go-engine/test/puzzle.test.ts` → FAIL (모듈 없음).
- [ ] **Step 3:** 구현. 읽기는 `playMove`로 실제로 두고 `getGroup`으로 그룹 비교. 판 복사는 `playMove`가 새 상태를 돌려주므로 따로 하지 않는다.
- [ ] **Step 4:** 같은 명령 PASS, `npm test` PASS.
- [ ] **Step 5: Commit** — `feat(engine): one-move puzzle judge with connect and cut reading`

---

### Task 3: 퍼즐 27개와 검증

**Files:**
- Create: `data/puzzles/stage1.json`, `data/puzzles/stage2.json`, `src/practice/puzzles.ts`
- Modify: `tsconfig.app.json` (`"resolveJsonModule": true`, include에 `"data"`)
- Test: `src/practice/puzzles.test.ts`

**Interfaces:**
- Produces (`src/practice/puzzles.ts`):
  ```ts
  interface StageInfo { stage: 1 | 2 | 3 | 4 | 5; name: string; blurb: string; puzzles: Puzzle[] }
  const STAGES: StageInfo[]   // 1 단수 "한 수로 잡기 · 도망치기", 2 연결과 끊기 "잇기 · 끊기", 3 축과 장문, 4 사활, 5 9줄 실전 (3~5는 puzzles: [])
  function stageOf(n: number): StageInfo | undefined
  function stageProgress(stage: StageInfo, done: Set<string>): { solved: number; total: number; next: number | null } // next = 안 푼 첫 문제 번호(1부터), 없으면 null; done에 있어도 이 단계에 없는 id는 무시
  ```
- 문제 구성(스펙 5장): 1단계 = capture 7, escape 4(minLiberties 2~3), choice(활로 세기, verify 포함) 4. 2단계 = cut 6, connect 6(호구·빵때림 정답 포함, 5×5~7×7). id `s1-01`…`s1-15`, `s2-01`…`s2-12`. goal 문제는 대표 오답 `refutations` 1~2개씩(전체의 절반 이상 문제에). `mission`은 "흑 차례 · 백 돌을 잡으세요"처럼 무엇을 해야 하는지만.

- [ ] **Step 1: 검증 테스트 먼저** (`src/practice/puzzles.test.ts`, 퍼즐마다 `describe(p.id)`)
  - 1단계 15개, 2단계 12개, id 중복 없음, 3~5단계 0개.
  - 좌표가 판 안, 흑백 겹침 없음, 처음 배치에 활로 0 그룹 없음, `hint.focus` 자리에 돌이 있음.
  - goal: `correctPoints(p)`를 정렬한 값 `toEqual` `answers` 정렬한 값, `answers.length > 0`.
  - refutations: 키 자리는 `judgeMove`가 `'wrong'`, 이어지는 `moves`를 차례로 `playMove`하면 모두 ok.
  - choice: `0 <= answer < options.length <= 4`, `verify`면 `options[answer] === String(libertyCount(puzzleStart(p), verify.stone))`.
  - `stageProgress`: done에 없는 id `'s1-99'`가 있어도 solved가 늘지 않음; s1-01~05 풀었으면 `{ solved: 5, total: 15, next: 6 }`; 전부면 `next: null`.
- [ ] **Step 2:** `npx vitest run src/practice` → FAIL.
- [ ] **Step 3:** JSON 작성 + `puzzles.ts`. 검증이 실패하는 문제는 배치를 고친다(테스트를 고치지 않는다).
- [ ] **Step 4:** `npx vitest run src/practice` PASS, `npm run build` PASS(JSON 타입).
- [ ] **Step 5: Commit** — `feat(practice): stage 1-2 puzzles with exhaustive answer validation`

---

### Task 4: 진행 기록과 프로필별 판 표시

**Files:**
- Modify: `src/lib/storage/db.ts` (Progress/Attempt 모양), `src/lib/storage/repo.ts`
- Create: `src/practice/display.ts`
- Test: `src/lib/storage/repo.test.ts`, `src/practice/display.test.ts`

**Interfaces:**
- `Progress = { profileId; puzzleId; solved: boolean; firstTryCorrect: boolean; solvedAt: number | null }`
- `Attempt = { id?; profileId; puzzleId; correct: true; wrongTries: number; usedHint: boolean; timeMs: number; playedAt: number }`
- repo:
  ```ts
  listProgress(profileId: string): Promise<Progress[]>
  markTried(profileId: string, puzzleId: string): Promise<void>  // 줄이 없을 때만 { solved:false, firstTryCorrect:false, solvedAt:null }
  recordSolve(profileId: string, puzzleId: string, a: { wrongTries: number; usedHint: boolean; timeMs: number }): Promise<{ firstTryCorrect: boolean }>
      // 줄 없음 → firstTryCorrect = !usedHint && wrongTries === 0; 있으면 기존 값 유지. solved=true, solvedAt=now. attempts 한 줄 추가
  getProfileSettings(profileId: string): Promise<ProfileSettings>  // 없으면 { atari:'auto', liberties:'auto' }
  setProfileDisplay(profileId: string, key: 'atari' | 'liberties', mode: DisplayMode): Promise<void>
  ```
- `display.ts`: `resolveDisplay(s: ProfileSettings, stage: number): { atari: boolean; liberties: boolean }` — auto: atari = stage ≤ 3, liberties = stage ≤ 2.

- [ ] **Step 1: 실패하는 테스트**
  - `recordSolve` 첫 시도 무힌트 → `firstTryCorrect: true`, `listProgress`에 solved true.
  - `markTried` 후 `recordSolve`(wrongTries 0) → `firstTryCorrect: false`.
  - ★ 유지: 첫 풀이 true 뒤 두 번째 `recordSolve`(usedHint true) → 여전히 true. attempts 2줄.
  - `markTried`는 이미 풀린 줄을 덮지 않는다.
  - `getProfileSettings` 기본 auto, `setProfileDisplay` 후 반영.
  - 기존 `deleteProfile` 테스트에 progress/attempts 삭제 확인 추가.
  - `resolveDisplay`: auto/1 → 둘 다 true; auto/3 → atari true, liberties false; auto/4 → 둘 다 false; on/off가 단계보다 우선.
- [ ] **Step 2:** `npx vitest run src/lib/storage src/practice/display` → FAIL.
- [ ] **Step 3:** 구현(스키마 `version(1)` 그대로 — 인덱스 변경 없음).
- [ ] **Step 4:** PASS, `npm test` PASS.
- [ ] **Step 5: Commit** — `feat(storage): puzzle progress, first-try star and per-profile display modes`

---

### Task 5: 바둑판 표시 추가 + 연습 목록·번호판·홈 버튼

**Files:**
- Modify: `src/components/board/Board.tsx`, `src/App.tsx`, `src/screens/Home.tsx`, `src/styles.css`
- Create: `src/screens/PracticeHome.tsx`, `src/screens/PuzzleGrid.tsx`
- Test: `src/components/board/Board.test.tsx`, `src/screens/PracticeHome.test.tsx`, `src/screens/PuzzleGrid.test.tsx`, `src/screens/Home.test.tsx`

**Interfaces:**
- Board에 선택 props 추가(Task 6·7이 사용): `focusStones?: Point[]`(빨간 테두리, `data-testid="focus-ring"`), `ghost?: Point | null`(점선 돌, `data-testid="ghost"`), `marks?: { point: Point; kind: 'ok' | 'x' }[]`(`data-testid="mark-ok"`/`"mark-x"`), `numbers?: { point: Point; n: number }[]`(돌 위 숫자, `data-testid="move-number"`).
- 경로: `/practice` → `PracticeHome`, `/practice/:stage` → `PuzzleGrid`, `/practice/:stage/:n` → `PuzzleScreen`(Task 6), `/review` → `PuzzleReview`(Task 7).
- 홈 '연습' 버튼: 활성, 부제 "1~2단계", `navigate('/practice')`.

- [ ] **Step 1: 실패하는 테스트**
  - Board: 네 prop 각각 해당 testid 개수 확인.
  - PracticeHome: 단계 카드 5개(버튼 이름에 단계 이름 포함). 진행 없음 → 1단계 카드 부제 `처음부터 · 0/15`; s1-01~05 풀림 → `6번부터 · 5/15`, 누르면 `/practice/1/6`; 15개 다 풀림 → `다 풀었어요 · 15/15`, 누르면 `/practice/1`. 3~5단계 버튼 `disabled`, 부제 `곧 나와요`. [문제 번호 보기] → 진행이 있는 가장 최근 `solvedAt`의 단계 번호판, 없으면 `/practice/1`.
  - PuzzleGrid: 번호 타일 15개, 풀림 타일에 ✓, ★ 타일에 ★, 다음 문제 타일 `aria-current="true"`, [▶ 이어서 풀기]가 다음 문제로, 다 풀었으면 숨김. [1단계][2단계] 전환.
  - 경로 방어: `/practice/9`, `/practice/3`, `/practice/1/99` → `/practice`. 프로필 없음 → `/`.
  - Home: 연습 버튼 활성, 누르면 `/practice`.
- [ ] **Step 2:** `npx vitest run src/components/board src/screens/Practice src/screens/PuzzleGrid src/screens/Home` → FAIL.
- [ ] **Step 3:** 구현(목업 `practice.html` ①B의 모양).
- [ ] **Step 4:** PASS, `npm test` PASS.
- [ ] **Step 5: Commit** — `feat(practice): stage list, puzzle grid and board overlays`

---

### Task 6: 문제 풀기 화면

**Files:**
- Create: `src/practice/usePuzzleSession.ts`, `src/screens/PuzzleScreen.tsx`
- Modify: `src/App.tsx`, `src/styles.css`
- Test: `src/practice/usePuzzleSession.test.ts`, `src/screens/PuzzleScreen.test.tsx`

**Interfaces:**
- Consumes: Task 2 `judgeMove`/`puzzleStart`/`libertyCount`, Task 3 `stageOf`, Task 4 `markTried`/`recordSolve`/`getProfileSettings`/`resolveDisplay`, Task 5 Board props.
- `usePuzzleSession(p: Puzzle, profileId: string)` → `{ state: GameState; phase: 'play' | 'replay' | 'solved'; message: string | null; hintLevel: 0 | 1 | 2; numbers; firstTryCorrect: boolean | null; play(label: string): void; choose(i: number): void; hint(): void; restart(): void }`. 타이머는 언마운트 때 정리.
- 문구: 응수 없는 오답 `아쉬워요, 다시 해 볼까요?`; 힌트 2 알약 — capture `여기에 두면 잡을 수 있어요`, escape `여기로 도망가요`, connect `여기를 이어요`, cut `여기를 끊어요`; 정답 창 제목 `정답!`(+ 첫 시도면 ` ★`), 단계 끝 `1단계 끝!`, 버튼 `다음 문제 →`, `한 번 더 풀기`, `2단계로 →`, `연습 목록으로`.
- 힌트 버튼 이름 `💡 힌트`, 쓰는 중 `💡 힌트 1/2`/`2/2`. [↺ 처음부터]는 판·힌트 표시만 처음으로(오답 횟수·힌트 사용 기록은 유지).

- [ ] **Step 1: 실패하는 테스트** (fake timers, Task 2의 capture 퍼즐 고정 데이터 사용)
  - 정답: `play('c2')` → phase `solved`, `recordSolve` 결과 ★ true, 화면에 `정답! ★`, [다음 문제 →]가 `/practice/1/7`.
  - 오답(응수 있음): `play('e5')` → phase `replay`, 600ms 뒤 응수 돌 + `move-number` 2개, 알약 `say`, 2600ms 뒤 처음 배치·phase `play`. 재생 중 판 탭 무시(Review Focus 1). 이후 정답 → `정답!`(★ 없음), progress `firstTryCorrect: false`.
  - 오답(응수 없음): 1200ms 뒤 되돌림, 알약 `아쉬워요, 다시 해 볼까요?`.
  - 착수금지: 오답 횟수 늘지 않음, `markTried` 호출 없음.
  - 힌트: 1번 → `focus-ring` 개수 = `hint.focus` 개수, `markTried` 호출; 2번 → `ghost` 1개 + 힌트 문구. 이후 정답 → ★ 없음.
  - choice: 보기 버튼 4개, 판 탭 무반응, 오답 보기 → 문구 + ★ 상실, 정답 보기 → `정답!`.
  - 정답 창이 열린 뒤 판 탭 무시(Review Focus 1). 재생 중 화면 이동 → 언마운트 후 경고 없음(Review Focus 2).
  - 마지막 문제(s1-15) 정답 → `1단계 끝!`, [2단계로 →] → `/practice/2/1`; s2-12 → [연습 목록으로].
  - 표시 알약 [단수 경고][활로 표시]: 프로필 설정 auto·1단계면 둘 다 `aria-pressed="true"`, 누르면 이 화면에서만 바뀌고 `profileSettings`는 그대로.
- [ ] **Step 2:** `npx vitest run src/practice src/screens/PuzzleScreen` → FAIL.
- [ ] **Step 3:** 구현(목업 ② 모양, 정답 창은 아래에서 올라오는 시트).
- [ ] **Step 4:** PASS, `npm test` PASS.
- [ ] **Step 5: Commit** — `feat(practice): puzzle screen with hints, wrong-move replay and first-try star`

---

### Task 7: 설정의 판 표시 + 문제 확인 화면

**Files:**
- Modify: `src/screens/Settings.tsx`, `src/App.tsx`, `src/styles.css`
- Create: `src/screens/PuzzleReview.tsx`
- Test: `src/screens/Settings.test.tsx`, `src/screens/PuzzleReview.test.tsx`

**Interfaces:**
- Settings: 지금 프로필 이름이 든 제목 `<얼굴> <이름>의 연습 판 표시`, 줄마다 `role="radiogroup"` aria-label `단수 경고`/`활로 표시`, 라디오 `자동`/`켬`/`끔`. 설명 `자동: 단수 경고 1~3단계, 활로 표시 1~2단계에서 켜짐`. 맨 아래 링크 `🔍 문제 확인 (어른용)` → `/review`. 프로필이 없으면 판 표시 줄을 숨긴다.
- PuzzleReview: [1단계][2단계] 라디오, `n / total`, [← 이전][다음 →](끝에서 disabled), 판에 `answers` 전부 `mark-ok`, refutation 자리 `mark-x`, 카드 `○ 정답 <자리들> — <success>`, 오답마다 `× 오답 <자리> → <say>` + [▶ 재생](수순을 `numbers`로 두고 2000ms 뒤 되돌림). choice는 보기와 정답 표시.

- [ ] **Step 1: 실패하는 테스트**
  - Settings: 라디오 `켬` 누르면 `getProfileSettings(profile).atari === 'on'`; 문제 확인 링크가 `/review`.
  - Review: s1-01에서 `mark-ok` 개수 = answers 개수, `mark-x` 개수 = refutations 키 개수; [다음 →]로 2/15; [2단계] → `1 / 12`; [▶ 재생] 뒤 `move-number` 보이고 2000ms 뒤 사라짐; 화면을 다 돌아도 `listProgress` 빈 배열.
- [ ] **Step 2:** `npx vitest run src/screens/Settings src/screens/PuzzleReview` → FAIL.
- [ ] **Step 3:** 구현(목업 ③).
- [ ] **Step 4:** PASS, `npm test` PASS.
- [ ] **Step 5: Commit** — `feat(practice): per-profile display settings and adult puzzle review`

---

### Task 8: E2E·화면 확인

**Files:**
- Modify: `e2e/capture-game.spec.ts` 또는 Create: `e2e/practice.spec.ts`

- [ ] **Step 1: E2E 작성** (`e2e/practice.spec.ts`)
  - `practice: stage 1 from home to the second puzzle` — 프로필 생성 → 홈 [연습] → 1단계 카드 → `1단계 · 1/15` → 오답 한 수 → 되돌림 대기 → 정답 → `정답!` → [다음 문제 →] → `1단계 · 2/15`. 새로고침 후 `/practice`에서 `2번부터 · 1/15`.
  - `practice: review screen shows answers without recording` — 설정 → 문제 확인 → `mark-ok` 보임 → 연습 목록 진행 0.
- [ ] **Step 2:** `npm run e2e` → 새 테스트가 화면 단계에서 FAIL하는 것 확인(구현 전이면) 또는 PASS. 전체 `--repeat-each 3` PASS.
- [ ] **Step 3:** 390×844·820×1180 화면 캡처로 목업과 비교, 모든 화면 누르는 영역 ≥ 48px(기존 측정 스크립트 방식).
- [ ] **Step 4:** `npm test`, `npm run build` PASS.
- [ ] **Step 5: Commit** — `test(e2e): practice flow and review screen`
