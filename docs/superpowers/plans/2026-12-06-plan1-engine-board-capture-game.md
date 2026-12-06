# 계획 1: 엔진 + 바둑판 + 프로필 + 따내기 대국 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 아이패드·휴대폰 세로 화면에서 홈 화면에 설치해, 프로필(최대 5개)을 고르고 한 기기로 서로 따내기 바둑(5×5/7×7/9×9)을 둘 수 있는 PWA를 만든다.

**Architecture:** UI와 분리된 순수 TS 바둑 엔진(`packages/go-engine`)을 테스트 우선으로 만들고, Vite + React 앱이 이를 경로 별칭 `@engine`으로 가져다 쓴다. 대국 상태는 "착수 목록"을 원본으로 두고 엔진으로 재생해 복원·무르기를 처리하며, 모든 기록은 Dexie(IndexedDB)에 저장한다.

**Tech Stack:** Vite, React 19, TypeScript, react-router-dom(HashRouter), Dexie, vite-plugin-pwa, Vitest(+ jsdom, @testing-library/react, fake-indexeddb), Playwright(webkit).

**Spec:** `docs/superpowers/specs/2026-12-06-baduk-learning-game-design.md` (원 사양서: `docs/baduk-game-spec.md`)

**이 계획의 범위:** 설계 문서 12장의 1단계(엔진, 계가 포함)와 2단계(바둑판·프로필·따내기 대국·PWA). 연습 퍼즐, 9×9 일반 대국 화면, 사석 표시 화면은 이후 계획(2: 연습 1~2단계, 3: 연습 3~4단계, 4: 9×9 대국 + 5단계)에서 다룬다.

## Global Constraints

- 화면은 휴대폰·아이패드 모두 **세로 기준** 단일 레이아웃.
- 용어는 표준 바둑 용어(활로, 단수, 자충수, 패, 따내기, 계가). 유아화하지 않는다.
- 착수금지 문구 그대로: 자충수 → `자충수라 둘 수 없어요`, 패 → `패: 한 수 쉬고 따낼 수 있어요`. 이미 돌이 있는 자리는 문구 없이 무시.
- 프로필 최대 **5개**.
- 따내기 바둑: 판 5×5 / 7×7 / 9×9, 흑·백 **각각** 목표 따낸 돌 수 N=1~5를 따로 설정, 흑이 먼저 둔다.
- 무르기: 마지막 한 수 되돌리기, 대국마다 허용 여부 설정(기본 허용).
- 판 표시: 단수 경고(활로 1개 그룹에 빨간 테두리 깜빡임), 활로 표시(돌 **탭** 시 그 그룹 활로 점), 착수금지 X + 이유 한 줄, 마지막 수 표시. 따내기 대국 기본값: 단수 경고 켬, 활로 표시 끔, 마지막 수 켬. 대국 설정 화면에서 판마다 정한다.
- 계가는 **한국식**: 집 + 대국 중 따낸 돌 + 상대 사석 (+ 백 덤). 양쪽 돌에 모두 닿은 빈칸은 누구의 집도 아님.
- 진행 중 대국 1판 자동 저장, 앱 재실행 시 이어 두기.
- 바둑판 영역은 핀치·더블탭 확대, 텍스트 선택, 길게 누르기 메뉴, 스크롤 바운스를 막는다.
- 효과음은 첫 터치 후 활성화, 설정에서 끔 가능. "두 번 탭 확정" 설정 기본 끔.
- 첫 실행에서 홈 화면 설치 안내(다시 보지 않기), 시작 시 `navigator.storage.persist()` 요청.
- 서버·로그인·AI 없음. 기록은 기기별 로컬.
- 좌표 표기: 열 문자 `a`부터(i 건너뛰지 않음), 행 숫자 `1`은 **맨 아래**. `a1` = 왼쪽 아래.

**개발 측 판단(설계 문서에 없던 것):** 효과음·진동 설정과 두 번 탭 설정은 기기 단위 앱 설정으로 둔다(설계 9장의 settings는 프로필별 판 표시 설정만 담당). 효과음은 파일 없이 WebAudio로 합성한다. Framer Motion은 이 계획에서 쓰지 않고 CSS 전환으로 처리한다(오답 재생이 생기는 계획 2에서 판단).

## Review Focus

1. **앱이 중간에 새로고침되거나 종료된 뒤 이어 두기** — 판, 차례, 따낸 돌 수, 무르기까지 그대로여야 한다. → Task 7 테스트 `restores from saved moves`.
2. **착수금지 수(자충수·패·이미 돌 있음)를 둔 뒤** 차례·따낸 돌 수·착수 목록이 변하지 않아야 한다. 무르기로 따낸 돌이 복원되어야 한다. → Task 7 테스트 `illegal move changes nothing`, `undo restores captured stones`.
3. **승패가 난 뒤의 탭** — 판이 잠기고 더 두거나 무를 수 없다. → Task 7 테스트 `locks after win`.
4. **진행 중 대국의 대국자 프로필을 지울 때, 6번째 프로필 생성, 빈 이름** — 진행 중 대국은 지워지고, 6번째와 빈 이름(공백만 포함)은 거절된다. → Task 5 테스트.
5. **작은 9×9 판에서 교차점 사이나 판 가장자리 밖을 탭할 때** — 가장 가까운 교차점으로, 판 밖 반 칸을 넘으면 무시. → Task 6 geometry 테스트.

---

## 파일 구조

```
package.json, vite.config.ts, tsconfig.json, playwright.config.ts, index.html
packages/go-engine/src/
  types.ts        Color, Cell, Point, GameState, Group, IllegalReason, MoveResult
  coords.ts       parsePoint, pointToLabel, samePoint
  board.ts        createGame, boardKey, getGroup, getAllGroups
  rules.ts        playMove, pass, replay
  scoring.ts      territoryMap, scoreKorean
  capture.ts      captureWinner
  index.ts        public exports
packages/go-engine/test/*.test.ts
src/
  main.tsx, App.tsx (HashRouter, 라우트)
  lib/storage/db.ts        Dexie 스키마와 타입
  lib/storage/repo.ts      프로필·설정·대국 저장 함수
  lib/messages.ts          illegalMessage
  lib/sound.ts             unlockAudio, playSound
  lib/pwa.ts               isStandalone, requestPersist
  components/board/geometry.ts     boardGeometry, pointFromPixel
  components/board/interaction.ts  포인터 상호작용 순수 리듀서
  components/board/Board.tsx       SVG 바둑판
  game/useGameSession.ts   대국 세션 훅(착수 목록 원본)
  screens/ProfilePicker.tsx, Home.tsx, GameSetup.tsx, GamePlay.tsx, Settings.tsx
  state/ProfileContext.tsx 현재 프로필
  styles.css
e2e/capture-game.spec.ts
```

---

### Task 1: 프로젝트 뼈대

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `packages/go-engine/src/index.ts`, `packages/go-engine/test/smoke.test.ts`, `.gitignore`

**Interfaces:**
- Produces: 경로 별칭 `@engine` → `packages/go-engine/src/index.ts` (tsconfig `paths`와 vite `resolve.alias` 둘 다). npm 스크립트 `dev`, `build`, `test`(vitest run), `e2e`(playwright test).

- [ ] **Step 1:** `git init`, 브랜치 `main`. `npm create vite@latest . -- --template react-ts`로 뼈대 생성 후, `npm i react-router-dom dexie` 와 `npm i -D vitest jsdom @testing-library/react @testing-library/user-event fake-indexeddb vite-plugin-pwa @playwright/test` 설치. `.gitignore`에 `node_modules`, `dist`, `test-results`, `playwright-report`.
- [ ] **Step 2:** vite.config.ts에 alias와 Vitest 설정: `test.environment = 'jsdom'`, `test.include = ['packages/**/test/**/*.test.ts', 'src/**/*.test.{ts,tsx}']`, `test.setupFiles = ['src/test-setup.ts']`(내용: `import 'fake-indexeddb/auto'`).
- [ ] **Step 3: 스모크 테스트 작성**

```ts
// packages/go-engine/test/smoke.test.ts
import { ENGINE_VERSION } from '@engine';
it('engine is importable', () => { expect(ENGINE_VERSION).toBe(1); });
```

- [ ] **Step 4:** `index.ts`에 `export const ENGINE_VERSION = 1;` 후 `npm test` → PASS. `npm run build` → 성공.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "chore: scaffold vite react ts app with engine alias"`

---

### Task 2: 엔진 — 타입, 좌표, 그룹·활로

**Files:**
- Create: `packages/go-engine/src/types.ts`, `coords.ts`, `board.ts`
- Modify: `packages/go-engine/src/index.ts` (전부 re-export)
- Test: `packages/go-engine/test/coords.test.ts`, `board.test.ts`

**Interfaces:**
- Produces:

```ts
export type Color = 1 | 2;              // 1 흑, 2 백
export type Cell = 0 | Color;
export interface Point { x: number; y: number }   // x: 왼→오 0..size-1, y: 위→아래 0..size-1
export interface GameState {
  size: number;
  board: Cell[][];                       // board[y][x]
  toPlay: Color;
  captures: Record<Color, number>;       // 그 색이 따낸 돌 수
  prevBoardKey: string | null;           // 직전 수 이전의 판 키(단순 패 판정)
  lastMove: Point | 'pass' | null;
  consecutivePasses: number;
}
export interface Group { color: Color; stones: Point[]; liberties: Point[] }
export const opponent: (c: Color) => Color;
export function parsePoint(label: string, size: number): Point;   // 'a1' → {x:0,y:size-1}
export function pointToLabel(p: Point, size: number): string;
export function samePoint(a: Point, b: Point): boolean;
export function createGame(opts: { size: number; black?: string[]; white?: string[]; toPlay?: Color }): GameState;
export function boardKey(board: Cell[][]): string;
export function getGroup(board: Cell[][], p: Point): Group | null;   // 빈칸이면 null
export function getAllGroups(board: Cell[][]): Group[];
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// coords.test.ts
it('parses labels with a1 at bottom-left', () => {
  expect(parsePoint('a1', 5)).toEqual({ x: 0, y: 4 });
  expect(parsePoint('e5', 5)).toEqual({ x: 4, y: 0 });
  expect(parsePoint('b2', 5)).toEqual({ x: 1, y: 3 });
  expect(parsePoint('i9', 9)).toEqual({ x: 8, y: 0 });
});
it('round-trips labels', () => { expect(pointToLabel({ x: 2, y: 1 }, 7)).toBe('c6'); });
it('rejects out-of-range labels', () => { expect(() => parsePoint('f1', 5)).toThrow(); });

// board.test.ts
it('creates an empty board with black to play', () => {
  const g = createGame({ size: 5 });
  expect(g.board.flat().every(c => c === 0)).toBe(true);
  expect(g.toPlay).toBe(1);
  expect(g.captures).toEqual({ 1: 0, 2: 0 });
});
it('finds a connected group and its unique liberties', () => {
  const g = createGame({ size: 5, black: ['b2', 'c2'] });
  const grp = getGroup(g.board, parsePoint('b2', 5))!;
  expect(grp.stones).toHaveLength(2);
  expect(grp.liberties.map(p => pointToLabel(p, 5)).sort()).toEqual(['a2', 'b1', 'b3', 'c1', 'c3', 'd2']);
});
it('corner stone has two liberties', () => {
  const g = createGame({ size: 5, white: ['a1'] });
  expect(getGroup(g.board, parsePoint('a1', 5))!.liberties).toHaveLength(2);
});
it('returns null for empty point; lists all groups', () => {
  const g = createGame({ size: 5, black: ['a1', 'c3'], white: ['e5'] });
  expect(getGroup(g.board, parsePoint('b1', 5))).toBeNull();
  expect(getAllGroups(g.board)).toHaveLength(3);
});
```

- [ ] **Step 2:** `npm test` → FAIL(모듈 없음).
- [ ] **Step 3:** 구현. 열 문자는 `'abcdefghi'`(최대 9줄; 그보다 크면 throw). 그룹·활로는 BFS, 활로는 중복 제거.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(engine): coordinates, groups and liberties`

---

### Task 3: 엔진 — 착수, 따냄, 자충수, 패, 패스, 재생

**Files:**
- Create: `packages/go-engine/src/rules.ts`
- Test: `packages/go-engine/test/rules.test.ts`

**Interfaces:**
- Consumes: Task 2 전부.
- Produces:

```ts
export type IllegalReason = 'occupied' | 'suicide' | 'ko' | 'out-of-bounds';
export type MoveResult =
  | { ok: true; state: GameState; captured: Point[] }
  | { ok: false; reason: IllegalReason };
export function playMove(state: GameState, p: Point): MoveResult;   // 입력 state는 변경하지 않음
export function pass(state: GameState): GameState;
export function replay(size: number, moves: string[]): GameState;   // moves: 'a1' 또는 'pass'; 불법 수가 있으면 throw
export function illegalReason(state: GameState, p: Point): IllegalReason | null;
```

순서는 설계 8장 그대로: 빈칸 확인 → 놓기 → 활로 0인 인접 상대 그룹 제거 → 내 그룹 활로 0이면 `suicide` → 결과 판 키가 `prevBoardKey`와 같으면 `ko`. 성공 시 `prevBoardKey`는 **착수 전 판의 키**, `consecutivePasses`는 0, `captures[색]` 누적, 차례 교대. `pass`는 `consecutivePasses+1`, `lastMove='pass'`, `prevBoardKey`는 현재 판 키로.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const L = (s: GameState, pts: Point[]) => pts.map(p => pointToLabel(p, s.size)).sort();

it('captures a stone with no liberties left', () => {
  const g = createGame({ size: 5, black: ['a2'], white: ['a1'] });
  const r = playMove(g, parsePoint('b1', 5));
  if (!r.ok) throw new Error(r.reason);
  expect(L(r.state, r.captured)).toEqual(['a1']);
  expect(r.state.captures[1]).toBe(1);
  expect(r.state.board[4][0]).toBe(0);
  expect(r.state.toPlay).toBe(2);
});
it('rejects suicide', () => {
  const g = createGame({ size: 5, white: ['a2', 'b1'] });
  expect(playMove(g, parsePoint('a1', 5))).toEqual({ ok: false, reason: 'suicide' });
});
it('allows a move with no liberties when it captures', () => {
  const g = createGame({ size: 5, black: ['a3', 'b2', 'c1'], white: ['a2', 'b1'] });
  const r = playMove(g, parsePoint('a1', 5));
  if (!r.ok) throw new Error(r.reason);
  expect(L(r.state, r.captured)).toEqual(['a2', 'b1']);
});
it('rejects occupied points', () => {
  const g = createGame({ size: 5, black: ['c3'] });
  expect(playMove(g, parsePoint('c3', 5))).toEqual({ ok: false, reason: 'occupied' });
});
it('forbids immediate ko recapture but allows it after a move elsewhere', () => {
  // 3: . B W .   2: B W . W   1: . B W .
  let g = createGame({ size: 5, black: ['b3', 'a2', 'b1'], white: ['c3', 'b2', 'd2', 'c1'] });
  const r1 = playMove(g, parsePoint('c2', 5)); if (!r1.ok) throw 0;
  expect(L(r1.state, r1.captured)).toEqual(['b2']);
  expect(playMove(r1.state, parsePoint('b2', 5))).toEqual({ ok: false, reason: 'ko' });
  const r2 = playMove(r1.state, parsePoint('e5', 5)); if (!r2.ok) throw 0;   // 백 팻감
  const r3 = playMove(r2.state, parsePoint('a5', 5)); if (!r3.ok) throw 0;   // 흑 다른 곳
  const r4 = playMove(r3.state, parsePoint('b2', 5));
  expect(r4.ok).toBe(true);
});
it('does not mutate the input state', () => {
  const g = createGame({ size: 5 });
  playMove(g, parsePoint('c3', 5));
  expect(g.board[2][2]).toBe(0);
});
it('replays a move list including passes', () => {
  const s = replay(5, ['c3', 'pass', 'd3']);
  expect(s.board[2][2]).toBe(1);
  expect(s.board[2][3]).toBe(1);
  expect(s.toPlay).toBe(2);
});
it('replay throws on an illegal move', () => { expect(() => replay(5, ['c3', 'c3'])).toThrow(); });
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `rules.ts` 구현.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(engine): moves, captures, suicide, simple ko, pass, replay`

---

### Task 4: 엔진 — 한국식 계가, 따내기 승리 판정

**Files:**
- Create: `packages/go-engine/src/scoring.ts`, `capture.ts`
- Test: `packages/go-engine/test/scoring.test.ts`, `capture.test.ts`

**Interfaces:**
- Consumes: Task 2~3.
- Produces:

```ts
export interface SideScore { territory: number; captures: number; dead: number; komi: number; total: number }
export interface ScoreResult { black: SideScore; white: SideScore; winner: Color | 0; margin: number }   // 0 = 무승부
export function territoryMap(board: Cell[][], dead: Point[]): (Color | 0)[][];   // 사석 제거 후 각 빈칸의 소유
export function scoreKorean(state: GameState, dead: Point[], komi: number): ScoreResult;
export function captureWinner(state: GameState, targets: Record<Color, number>): Color | null;
```

`scoreKorean`: 사석을 판에서 제거 → 빈칸 영역을 BFS로 묶고, 닿은 돌 색이 한 가지면 그 색 집 → `dead`는 상대 사석 개수(흑의 dead = 사석으로 표시된 백 돌 수) → `captures`는 `state.captures` → 백만 `komi` → total 합. 9×9 계가 화면(계획 4)과 집 세기 문제가 내역을 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const wall = (cols: string[]) => cols.flatMap(c => [1, 2, 3, 4, 5].map(r => c + r));

it('counts territory with komi', () => {
  const s = createGame({ size: 5, black: wall(['c']), white: wall(['d']) });
  const r = scoreKorean(s, [], 0.5);
  expect(r.black).toEqual({ territory: 10, captures: 0, dead: 0, komi: 0, total: 10 });
  expect(r.white).toEqual({ territory: 5, captures: 0, dead: 0, komi: 0.5, total: 5.5 });
  expect(r.winner).toBe(1);
  expect(r.margin).toBe(4.5);
});
it('removes dead stones, adds them as prisoners and their point as territory', () => {
  const s = createGame({ size: 5, black: wall(['c']), white: [...wall(['d']), 'a1'] });
  const r = scoreKorean(s, [parsePoint('a1', 5)], 0.5);
  expect(r.black.territory).toBe(10);
  expect(r.black.dead).toBe(1);
  expect(r.black.total).toBe(11);
});
it('adds captured stones from play', () => {
  const s = { ...createGame({ size: 5, black: wall(['c']), white: wall(['d']) }), captures: { 1: 2, 2: 1 } };
  const r = scoreKorean(s, [], 0.5);
  expect(r.black.total).toBe(12);
  expect(r.white.total).toBe(6.5);
});
it('neutral points touching both colors belong to nobody', () => {
  const s = createGame({ size: 5, black: wall(['c']), white: wall(['e']) });
  const r = scoreKorean(s, [], 0);
  expect(r.black.territory).toBe(10);
  expect(r.white.territory).toBe(0);
});
it('reports a draw with integer komi', () => {
  const s = createGame({ size: 5, black: wall(['b']), white: wall(['d']) });   // 흑 a열 5, 백 e열 5, c열 중립
  expect(scoreKorean(s, [], 0).winner).toBe(0);
});

// capture.test.ts
it('declares the side that reached its own target', () => {
  const s = { ...createGame({ size: 5 }), captures: { 1: 1, 2: 2 } };
  expect(captureWinner(s, { 1: 3, 2: 2 })).toBe(2);
  expect(captureWinner(s, { 1: 1, 2: 3 })).toBe(1);
  expect(captureWinner(s, { 1: 2, 2: 3 })).toBeNull();
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test` → PASS (엔진 전체).
- [ ] **Step 5: Commit** — `feat(engine): korean scoring and capture-game winner`

---

### Task 5: 저장소 — 프로필, 설정, 대국 기록

**Files:**
- Create: `src/lib/storage/db.ts`, `src/lib/storage/repo.ts`, `src/test-setup.ts`
- Test: `src/lib/storage/repo.test.ts`

**Interfaces:**
- Consumes: `Color` from `@engine`.
- Produces:

```ts
// db.ts
export type DisplayMode = 'auto' | 'on' | 'off';
export interface Profile { id: string; name: string; avatar: string; createdAt: number }
export interface ProfileSettings { profileId: string; atari: DisplayMode; liberties: DisplayMode }   // 연습용(계획 2에서 사용)
export interface AppSettings { id: 'app'; sound: boolean; doubleTap: boolean; installGuideDismissed: boolean;
  lastProfileId: string | null; lastGameSetup: GameSetup | null }
export interface GameSetup { kind: 'capture'; size: 5 | 7 | 9; blackProfileId: string; whiteProfileId: string;
  targets: Record<Color, number>; allowUndo: boolean; display: { atari: boolean; liberties: boolean; lastMove: boolean } }
export interface CurrentGame { id: 'current'; setup: GameSetup; moves: string[]; updatedAt: number }
export interface GameRecord { id?: number; setup: GameSetup; moves: string[]; winner: Color;
  reason: 'capture' | 'resign'; playedAt: number }
export const db: Dexie;   // 테이블: profiles(id), profileSettings(profileId), appSettings(id), currentGame(id),
                          // games(++id, playedAt, setup.blackProfileId, setup.whiteProfileId),
                          // progress([profileId+puzzleId], profileId), attempts(++id, profileId, puzzleId)  ← 계획 2용, 지금 선언만

// repo.ts
export const MAX_PROFILES = 5;
export class ProfileError extends Error { code: 'limit' | 'empty-name' }
export function listProfiles(): Promise<Profile[]>;                       // createdAt 오름차순
export function createProfile(name: string, avatar: string): Promise<Profile>;   // 이름 trim, 빈 이름·6번째는 ProfileError
export function renameProfile(id: string, name: string): Promise<void>;
export function deleteProfile(id: string): Promise<void>;   // 설정·progress·attempts·참여 games 삭제, currentGame에 참여 중이면 currentGame 삭제
export function getAppSettings(): Promise<AppSettings>;    // 없으면 기본값 {sound:true, doubleTap:false, installGuideDismissed:false, lastProfileId:null, lastGameSetup:null}
export function updateAppSettings(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings>;
export function saveCurrentGame(setup: GameSetup, moves: string[]): Promise<void>;
export function loadCurrentGame(): Promise<CurrentGame | undefined>;
export function clearCurrentGame(): Promise<void>;
export function addGameRecord(r: Omit<GameRecord, 'id'>): Promise<void>;
export function headToHead(a: string, b: string): Promise<{ aWins: number; bWins: number }>;   // a≠b인 판만
```

- [ ] **Step 1: 실패하는 테스트 작성** (`beforeEach(() => db.delete().then(() => db.open()))`)

```ts
it('creates up to 5 profiles and rejects the 6th', async () => {
  for (let i = 0; i < 5; i++) await createProfile(`p${i}`, '🐯');
  await expect(createProfile('p6', '🐯')).rejects.toMatchObject({ code: 'limit' });
  expect(await listProfiles()).toHaveLength(5);
});
it('rejects blank names and trims', async () => {
  await expect(createProfile('   ', '🐯')).rejects.toMatchObject({ code: 'empty-name' });
  expect((await createProfile('  준호 ', '🐯')).name).toBe('준호');
});
it('deleting a player of the current game clears it and their records', async () => {
  const a = await createProfile('아이', '🐯'); const b = await createProfile('아빠', '🐻');
  const setup = { kind: 'capture', size: 5, blackProfileId: a.id, whiteProfileId: b.id, targets: { 1: 1, 2: 1 },
    allowUndo: true, display: { atari: true, liberties: false, lastMove: true } } as const;
  await saveCurrentGame(setup, ['c3']);
  await addGameRecord({ setup, moves: ['c3'], winner: 1, reason: 'capture', playedAt: 1 });
  await deleteProfile(a.id);
  expect(await loadCurrentGame()).toBeUndefined();
  expect(await headToHead(a.id, b.id)).toEqual({ aWins: 0, bWins: 0 });
  expect(await listProfiles()).toHaveLength(1);
});
it('counts head-to-head wins regardless of color', async () => { /* a 흑승 1, a 백승 1, b 흑승 1 → {aWins:2,bWins:1} */ });
it('app settings default and patch', async () => {
  expect((await getAppSettings()).doubleTap).toBe(false);
  expect((await updateAppSettings({ sound: false })).sound).toBe(false);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현. 프로필 id는 `crypto.randomUUID()`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(storage): profiles, settings, current game and records in IndexedDB`

---

### Task 6: SVG 바둑판 컴포넌트와 터치 처리

**Files:**
- Create: `src/components/board/geometry.ts`, `interaction.ts`, `Board.tsx`, `src/lib/messages.ts`, `src/styles.css`
- Test: `src/components/board/geometry.test.ts`, `interaction.test.ts`, `Board.test.tsx`

**Interfaces:**
- Consumes: `Cell, Point, Color, IllegalReason` from `@engine`.
- Produces:

```ts
// geometry.ts — cell = width / (size + 0.2), 첫 교차점 offset = cell * 0.6
export function boardGeometry(size: number, width: number): { cell: number; offset: number };
export function pointFromPixel(px: number, py: number, size: number, width: number): Point | null;   // 반올림, 범위 밖 null, -0은 0으로

// interaction.ts — 순수 리듀서
export interface InteractionState { hover: Point | null; pending: Point | null }
export const initialInteraction: InteractionState;
export function onPointerMove(s: InteractionState, p: Point | null): InteractionState;
export function onPointerUp(s: InteractionState, p: Point | null, doubleTap: boolean): { state: InteractionState; commit: Point | null };
export function onPointerCancel(s: InteractionState): InteractionState;

// messages.ts
export function illegalMessage(r: IllegalReason): string | null;   // suicide·ko는 Global Constraints 문구, 나머지 null

// Board.tsx
export interface BoardProps {
  size: number; board: Cell[][]; toPlay: Color;
  lastMove?: Point | null;
  atariGroups?: Point[][];        // 빨간 깜빡임 테두리를 그릴 그룹들(호출 측이 표시 옵션에 따라 계산)
  libertyPoints?: Point[];        // 활로 점
  illegalAt?: Point | null;       // X 표시 위치
  doubleTap: boolean; disabled?: boolean;
  onPlay(p: Point): void;         // 빈칸에서 확정된 착수
  onStoneTap?(p: Point): void;    // 돌이 있는 자리를 탭
}
```

Board 동작: 정사각 SVG, `width`는 ResizeObserver로 컨테이너 너비를 측정. Pointer Events(손가락·펜 동일)로 pointerdown/move → `onPointerMove`(빈칸이면 반투명 미리보기 돌), pointerup → `onPointerUp`; `commit`이 빈칸이면 `onPlay`, 돌 자리면 `onStoneTap`. `doubleTap` 대기 중인 자리는 반투명 돌 유지. 9×9에는 화점(c3,g3,e5,c7,g7), 7×7에는 중앙 점. 바둑판 루트 요소에 `touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`. 단수 테두리는 CSS `@keyframes` 깜빡임.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// geometry.test.ts (size 5, width 520 → cell 100, offset 60)
it('maps pixels to nearest intersection', () => {
  expect(pointFromPixel(60, 60, 5, 520)).toEqual({ x: 0, y: 0 });
  expect(pointFromPixel(160, 260, 5, 520)).toEqual({ x: 1, y: 2 });
  expect(pointFromPixel(15, 15, 5, 520)).toEqual({ x: 0, y: 0 });
  expect(pointFromPixel(105, 60, 5, 520)).toEqual({ x: 0, y: 0 });     // 정확히 사이보다 왼쪽
});
it('ignores taps beyond half a cell outside the board', () => {
  expect(pointFromPixel(5, 5, 5, 520)).toBeNull();
  expect(pointFromPixel(515, 260, 5, 520)).toBeNull();
});

// interaction.test.ts
const P = { x: 1, y: 1 }, Q = { x: 2, y: 2 };
it('commits on release when double tap is off', () => {
  expect(onPointerUp(onPointerMove(initialInteraction, P), P, false).commit).toEqual(P);
});
it('needs two taps on the same point when double tap is on', () => {
  const a = onPointerUp(initialInteraction, P, true);
  expect(a.commit).toBeNull(); expect(a.state.pending).toEqual(P);
  const b = onPointerUp(a.state, Q, true);
  expect(b.commit).toBeNull(); expect(b.state.pending).toEqual(Q);
  expect(onPointerUp(b.state, Q, true).commit).toEqual(Q);
});
it('release off the board commits nothing and clears hover', () => {
  const r = onPointerUp(onPointerMove(initialInteraction, P), null, false);
  expect(r.commit).toBeNull(); expect(r.state.hover).toBeNull();
});

// Board.test.tsx — ResizeObserver를 width 520으로 스텁
it('calls onPlay for an empty point and onStoneTap for a stone', async () => {
  // board: c3 흑. (260,260) pointerdown+up → onStoneTap({x:2,y:2}); (60,60) → onPlay({x:0,y:0})
});
it('renders an X at illegalAt and a ring per atari group', () => {
  // getAllByTestId('atari-ring') 길이 = atariGroups 길이, getByTestId('illegal-x') 존재
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(board): svg board with touch interaction and learning overlays`

---

### Task 7: 대국 세션 훅

**Files:**
- Create: `src/game/useGameSession.ts`
- Test: `src/game/useGameSession.test.ts`

**Interfaces:**
- Consumes: `replay, playMove, illegalReason, captureWinner, getAllGroups, getGroup` (`@engine`), `GameSetup, saveCurrentGame, clearCurrentGame, addGameRecord` (Task 5).
- Produces:

```ts
export interface GameSession {
  state: GameState; moves: string[];
  winner: Color | null; endReason: 'capture' | 'resign' | null;
  lastIllegal: { point: Point; reason: IllegalReason } | null;
  lastCaptured: Point[];                      // 직전 수로 따낸 돌(효과음·연출용)
  atariGroups: Point[][];                     // setup.display.atari가 켜졌을 때만 채움
  play(p: Point): void;
  undo(): void;                               // allowUndo 꺼짐·수 없음·승패 결정 후에는 무시
  resign(loser: Color): void;
}
export function useGameSession(setup: GameSetup, initialMoves?: string[]): GameSession;
```

착수 목록 `moves`가 원본: `state = replay(setup.size, moves)`. 성공한 착수마다 `saveCurrentGame`. 승패 결정 시 `addGameRecord` 후 `clearCurrentGame`, 이후 `play`/`undo`는 무시. 불법 수는 `lastIllegal`만 설정하고 `moves`·저장 불변(1.5초 뒤 자동 해제는 화면 쪽 처리).

- [ ] **Step 1: 실패하는 테스트 작성** (`renderHook` + fake-indexeddb, `act`)

```ts
const setup: GameSetup = { kind: 'capture', size: 5, blackProfileId: 'a', whiteProfileId: 'b',
  targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } };

it('illegal move changes nothing', () => {
  // initialMoves ['a2','e5','b1'] → 백 차례에 a1(자충수) 시도: lastIllegal.reason==='suicide', moves 길이 3 유지, toPlay 2 유지, captures 불변
});
it('declares capture winner and locks', async () => {
  // 흑 목표 1: moves로 a1 백을 따내는 수순 진행 → winner 1, endReason 'capture'
  // 이후 play·undo 해도 moves 불변; loadCurrentGame() undefined; headToHead('a','b') → {aWins:1,bWins:0}
});
it('undo restores captured stones', () => {
  // 목표 2로 두어 승패 없이 따낸 뒤 undo → 따낸 돌 다시 판 위, captures[1]===0, toPlay 원래대로
});
it('undo is ignored when allowUndo is false', () => { /* moves 길이 불변 */ });
it('restores from saved moves', () => {
  // initialMoves ['c3','c2','b2'] → state.board, toPlay(2), captures가 replay 결과와 같고 undo 후 길이 2
});
it('fills atariGroups only when display.atari is on', () => { /* 단수 그룹 1개 → 길이 1; atari:false → [] */ });
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(game): capture-game session with autosave, undo and records`

---

### Task 8: 화면 — 프로필, 홈, 대국 설정, 대국, 설정

**Files:**
- Create: `src/state/ProfileContext.tsx`, `src/screens/ProfilePicker.tsx`, `Home.tsx`, `GameSetup.tsx`, `GamePlay.tsx`, `Settings.tsx`, `src/lib/sound.ts`
- Modify: `src/App.tsx`, `src/main.tsx`, `src/styles.css`
- Test: `src/screens/GameSetup.test.tsx`, `src/screens/ProfilePicker.test.tsx`

**Interfaces:**
- Consumes: Task 5 repo 함수, Task 6 `Board`·`illegalMessage`, Task 7 `useGameSession`.
- Produces: HashRouter 라우트 `#/`(프로필 선택), `#/home`, `#/game/new`, `#/game/play`, `#/settings`.

```ts
// ProfileContext
export function useCurrentProfile(): { profile: Profile | null; select(id: string): Promise<void> };   // select가 lastProfileId 저장
// sound.ts
export function unlockAudio(): void;     // 첫 pointerdown에서 AudioContext 생성/resume (main.tsx에서 1회 리스너 등록)
export function playSound(kind: 'place' | 'capture' | 'illegal' | 'win', enabled: boolean): void;   // WebAudio 합성
```

화면 요구사항:
- **ProfilePicker:** 프로필 카드(아바타 이모지 + 이름), "+ 프로필 추가"(5개면 숨김), 이름 변경·삭제(삭제는 확인 대화상자 `"<이름>" 프로필과 기록을 지울까요?`). 아바타는 이모지 8종에서 고름. 선택하면 `#/home`. `lastProfileId`가 있으면 그 카드를 강조.
- **Home:** 현재 프로필 표시(탭하면 프로필 선택으로), 버튼: **대국**, **이어 두기**(currentGame 있을 때만), **연습**(비활성, "준비 중"), **설정**.
- **GameSetup:** 판 크기 5/7/9 세그먼트, 흑·백 대국자(프로필 목록에서 선택, 기본 흑=현재 프로필·백=다른 첫 프로필), 흑 목표·백 목표 각각 1~5 스테퍼, 무르기 허용, 판 표시(단수 경고/활로 표시/마지막 수) 토글. 기본값은 `lastGameSetup`, 없으면 5×5·목표 1/1·무르기 켬·단수 켬·활로 끔·마지막 수 켬. 시작 시 `lastGameSetup` 저장 후 기존 currentGame을 지우고 `#/game/play`.
- **GamePlay:** 세로 배치: 상단 백 대국자(이름, 따낸 돌 수 `n / 목표`), 중앙 Board, 하단 흑 대국자 + [무르기] [기권]. 차례인 쪽 패널 강조. 불법 수 시 `illegalMessage`를 판 위 한 줄로 1.5초 표시 + `illegalAt`. 판 표시의 활로 옵션이 켜졌으면 돌 탭 시 그 그룹 활로 점 표시(다시 탭하면 끔). 효과음: 착수 `place`, 따냄 `capture`, 불법 `illegal`, 승리 `win`. 승리 시 결과 오버레이: `"<이름> 승리!"`, 사유(따내기/기권), 두 사람 전적 `"<a> n승 m패"`, 버튼 [한 판 더](같은 설정) [홈]. 기권은 확인 대화상자, 누른 쪽이 패. 진입 시 currentGame이 없으면 `#/home`으로.
- **Settings:** 효과음 on/off, 두 번 탭 확정 on/off, 프로필 관리로 가기.
- 공통: 버튼 최소 높이 48px, `body`에 `overscroll-behavior: none`, 세로 최대 폭 600px 가운데 정렬(아이패드).

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// ProfilePicker.test.tsx
it('hides add button at 5 profiles', async () => { /* 5개 생성 후 렌더 → queryByText('+ 프로필 추가') null */ });
// GameSetup.test.tsx
it('starts a game with chosen size and per-color targets', async () => {
  // 프로필 2개, 7 선택, 흑 목표 3, 백 목표 1 → 시작 → loadCurrentGame().setup 에 size 7, targets {1:3,2:1}, moves []
});
it('defaults to the last game setup', async () => { /* lastGameSetup size 9 저장 후 렌더 → 9 선택 상태 */ });
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test` → PASS. `npm run dev`로 띄워 데스크톱 브라우저 세로 창(예: 820×1180)에서 5×5 한 판을 끝까지 두고, 새로고침 후 이어 두기가 되는지 직접 확인.
- [ ] **Step 5: Commit** — `feat(ui): profile, home, game setup, capture game and settings screens`

---

### Task 9: PWA·아이패드 마감과 E2E

**Files:**
- Create: `src/lib/pwa.ts`, `src/components/InstallGuide.tsx`, `public/icons/icon-192.png`, `icon-512.png`, `icon-180.png`(apple-touch-icon), `playwright.config.ts`, `e2e/capture-game.spec.ts`
- Modify: `vite.config.ts`(VitePWA), `index.html`, `src/App.tsx`, `src/main.tsx`
- Test: `src/lib/pwa.test.ts`, `e2e/capture-game.spec.ts`

**Interfaces:**
- Produces:

```ts
export function isStandalone(): boolean;   // matchMedia('(display-mode: standalone)') || navigator.standalone === true
export function requestPersist(): Promise<boolean>;   // navigator.storage?.persist 없으면 false
```

- VitePWA: `registerType: 'autoUpdate'`, manifest `{ name: '바둑 연습', short_name: '바둑', display: 'standalone', orientation: 'portrait', lang: 'ko', start_url: '.', background_color, theme_color, icons }`, workbox가 빌드 산출물 전부 precache.
- index.html: `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">`, `apple-mobile-web-app-capable`, `apple-touch-icon`, `lang="ko"`. 안전 영역 `env(safe-area-inset-*)` 패딩.
- InstallGuide: `!isStandalone() && !installGuideDismissed`일 때 홈 상단 배너 `"공유 버튼 → '홈 화면에 추가'로 설치하면 기록이 안전하게 보관돼요"` + [닫기] [다시 보지 않기]. `main.tsx`에서 시작 시 `requestPersist()` 1회.
- 아이콘은 바둑돌 모양 단순 PNG(생성 스크립트나 수작업, 개발 측 판단).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// pwa.test.ts
it('detects standalone via navigator.standalone', () => { /* (navigator as any).standalone = true → true */ });
it('requestPersist returns false when unsupported', async () => { /* storage 없음 → false */ });
```

```ts
// e2e/capture-game.spec.ts — playwright.config: webServer `npm run build && npm run preview`, projects: devices['iPad (gen 7)'] (webkit, 세로)
test('two profiles play a 5x5 capture game to the end and see the result', async ({ page }) => {
  // 프로필 '아이','아빠' 생성 → '아이' 선택 → 대국 → 시작
  // 흑 a2, 백 a1, 흑 b1 순서로 교차점 탭(보드 boundingBox로 좌표 계산) → '아이 승리!' 표시, 전적 '아이 1승 0패'
});
test('resumes an unfinished game after reload', async ({ page }) => {
  // 두 수 둔 뒤 page.reload() → 홈의 '이어 두기' → 두 돌이 그대로(data-testid="stone-b" 1개, "stone-w" 1개)
});
test('suicide shows the reason and does not change turn', async ({ page }) => {
  // 흑 c3, 백 a2, 흑 c4, 백 b1 후 흑 a1 탭 → '자충수라 둘 수 없어요' 보임, 차례 표시 흑 유지
});
```

- [ ] **Step 2:** `npm test` / `npx playwright install webkit && npm run e2e` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test` PASS, `npm run e2e` PASS, `npm run build` 후 `dist/manifest.webmanifest`와 `dist/sw.js` 존재 확인.
- [ ] **Step 5: Commit** — `feat(pwa): installable portrait PWA, install guide, persistent storage, e2e`

---

## 이 계획 이후

- 계획 2: 퍼즐 형식·판정기(goal/choice), 연습 화면, 오답 재생, 힌트, 프로필별 판 표시 설정, 1~2단계 퍼즐 + 검증 테스트
- 계획 3: 응수 트리 퍼즐, 3~4단계 퍼즐
- 계획 4: 9×9 일반 대국(덤·치석·패스·사석 표시·계가 화면), point/count 형식, 5단계 퍼즐
- 실기기 확인: 각 계획 끝에 정적 호스팅에 올려 아이패드 Safari에서 설치 후 확인
