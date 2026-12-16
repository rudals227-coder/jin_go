# 마주 보고 두기 + 가족 전적 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 마주 앉아 두는 대국 화면(위 칸 뒤집기, 무르기·기권 없음, 결과 카드 두 장)과 홈 "우리 집 순위" → 맞대결 표.

**Architecture:** 전적은 `games` 표에서 그때그때 센다(`familyRecords`). 순위 매기기는 순수 함수. 대국 화면은 CSS 회전 클래스로 방향만 바꾼다. 스키마 변경 없음.

**Tech Stack:** React 19, TypeScript, Dexie, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-face-to-face-records-design.md`

## Global Constraints

- 주석 영어, 커밋 한국어 + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 스키마(`db.ts`) 변경 금지.
- 전적에서 빼는 판: `reason === 'resign'`, 흑 = 백. 핸디캡 판·모든 판 크기는 센다.
- 문구: `🏆 우리 집 순위`, `N승 M패`, `가족 전적`, `왼쪽 사람이 위쪽 사람을 상대로`, `아직 끝난 대국이 없어요`, `← 홈`.
- 버튼 높이 최소 48px. 각 Task 끝에 `npm test` 통과.

## Review Focus

- 예전 기권 판·혼자 판이 섞인 DB → 순위·표·결과 점수 모두 그 판을 빼야 함 → Task 1 테스트.
- 기록은 있는데 그 사람이 지워진 경우(이론상 `deleteProfile`이 지움) → 순위에 없는 사람 이름이 뜨면 안 됨 → Task 1 `rankProfiles`는 넘겨받은 프로필만 씀.
- 프로필 5명 + 폰 높이 → 홈에서 대국하기 버튼이 화면 밖으로 밀리지 않아야 함 → Task 5 스크린샷.
- 예전에 저장된 진행 중 대국이 `allowUndo: true`여도 무르기 버튼이 없어야 함 → Task 2 테스트.
- 결과 카드 두 장에서 `한 판 더`는 한 번만 눌려야 함(기존 이중 탭 보호 유지) → Task 2 기존 테스트 유지.

---

### Task 1: 전적 계산

**Files:** Modify `src/lib/storage/repo.ts`, `src/lib/storage/repo.test.ts`; Create `src/lib/records.ts`, `src/lib/records.test.ts`

**Interfaces — Produces:**
```ts
// repo.ts
export interface Tally { wins: number; losses: number }
export interface FamilyRecords { totals: Record<string, Tally>; vs: Record<string, Record<string, Tally>> } // vs[a][b] = a의 b 상대 성적
export async function familyRecords(): Promise<FamilyRecords>
// headToHead(a, b) 시그니처 그대로, 기권·혼자 판 제외
// records.ts
export interface Ranked { profile: Profile; tally: Tally; rank: number }
export function rankProfiles(profiles: Profile[], totals: Record<string, Tally>): Ranked[]
```

- [ ] **Step 1: Failing tests**
  - repo `head-to-head skips resignations and self-play`: a·b capture 판 1개(a 승) + resign 판 1개(b 승) + a 대 a 판 1개 → `headToHead(a,b)` = `{aWins:1,bWins:0}`.
  - repo `familyRecords counts wins and losses per person and per pair`: (a 흑 승 vs b), (b 흑 승 vs a), (a 백 승 vs c), resign 판(c 승 vs a) → `totals[a]={wins:2,losses:1}`, `totals[b]={wins:1,losses:1}`, `totals[c]={wins:0,losses:1}`, `vs[a][b]={wins:1,losses:1}`, `vs[b][a]={wins:1,losses:1}`, `vs[a][c]={wins:1,losses:0}`, `vs[c][a]={wins:0,losses:1}`.
  - repo `familyRecords counts handicap games`: targets `{1:1,2:8}` capture 판 → 셈.
  - records `ranks by wins, then fewer losses, then creation order`: 3명 성적 (5,2),(5,1),(1,0) → 순서 2번째·1번째·3번째, rank 1,2,3.
  - records `ties share a rank and skip the next`: (3,1),(3,1),(0,0) → rank 1,1,3; 동점은 `createdAt` 순.
  - records `profiles with no games show 0승 0패 at the bottom`: totals에 없는 프로필 → tally `{0,0}`.
- [ ] **Step 2:** `npx vitest run src/lib` → FAIL.
- [ ] **Step 3: Implement.** `counted(g)` = `g.reason !== 'resign' && black !== white`; `headToHead`와 `familyRecords`가 같이 씀.
- [ ] **Step 4:** `npm test` → PASS. (`useGameSession.test.ts`의 resign 테스트가 `headToHead`로 기권 판을 확인하면 Task 2에서 지워지므로 여기서는 그 줄만 `db.games` 개수 확인으로 바꾼다.)
- [ ] **Step 5: Commit** `feat(records): 기권·혼자 판을 뺀 가족 전적 계산과 순위`

---

### Task 2: 대국 화면 — 마주 보기, 무르기·기권 삭제

**Files:** Modify `src/screens/GamePlay.tsx`, `src/screens/GamePlay.test.tsx`, `src/game/useGameSession.ts`, `src/game/useGameSession.test.ts`, `src/styles.css`

**Interfaces:** `GameSession`에서 `undo`, `resign` 삭제. `endReason`은 남김(예전 기권 판 결과 문구용 아님 — 진행 중 대국은 기권이 없으므로 `'capture' | null`로 좁혀도 됨; 좁히면 `finish`의 `reason` 인자도 정리).

- [ ] **Step 1: Failing tests** (`GamePlay.test.tsx`)
  - 삭제: `resign asks for confirmation…`, `hides undo when the game does not allow it`.
  - `has no undo or resign buttons`: `allowUndo: true`로 시작 → `무르기`, `기권` 버튼 없음.
  - `the top player panel faces the top player`: `player-white`에 클래스 `flipped`, `player-black`에는 없음.
  - `illegal message faces whoever is to play`: 백 차례에 자충수 수순으로 안내 → `role=status` 요소에 `flipped`; 흑 차례 안내 → 없음.
  - `shows a result card for each player`: 따내서 끝남 → `getAllByRole('dialog')`가 아니라 `getAllByTestId('result-card')` 2개, 첫째(위)에 `flipped`, 두 카드 모두 `아이 승리!`, `한 판 더` 버튼은 1개(아래 카드 안).
  - 기존 `shows the winner and head-to-head record after a capture`, `a double tap on 한 판 더…`는 그대로 통과해야 함(필요하면 `getAllByText` 등으로 조정).
  - `useGameSession.test.ts`: resign·undo 테스트 삭제.
- [ ] **Step 2:** `npx vitest run src/screens/GamePlay.test.tsx src/game` → FAIL.
- [ ] **Step 3: Implement.** `.flipped { transform: rotate(180deg); }`. 오버레이는 세로로 두 칸(위 카드 `flipped`, 아래 카드에 버튼), 폰 높이에서 겹치지 않게. `actions` 줄과 관련 CSS 삭제.
- [ ] **Step 4:** `npm test`, `npx tsc -b` → PASS.
- [ ] **Step 5: Commit** `feat(game): 마주 앉아 두기 — 위 칸 뒤집기, 결과 카드 두 장, 무르기·기권 삭제`

---

### Task 3: 대국 준비에서 무르기 옵션 삭제

**Files:** Modify `src/screens/GameSetup.tsx`, `src/screens/GameSetup.test.tsx`

- [ ] **Step 1: Failing tests:** `has no undo option`: `무르기` 버튼 없음. `starts only after two players are picked`에 `allowUndo: false` 기대 추가. `defaults to the last game setup`의 무르기 확인 줄 삭제.
- [ ] **Step 2:** FAIL 확인. **Step 3:** Pill과 `Form.allowUndo` 삭제, 저장 시 `allowUndo: false`. **Step 4:** `npm test` PASS.
- [ ] **Step 5: Commit** `feat(setup): 무르기 옵션 삭제`

---

### Task 4: 홈 순위 카드 + 가족 전적 화면

**Files:** Modify `src/screens/Home.tsx`, `src/screens/Home.test.tsx`, `src/App.tsx`, `src/styles.css`; Create `src/screens/Records.tsx`, `src/screens/Records.test.tsx`

**Interfaces — Consumes:** Task 1 `familyRecords`, `rankProfiles`, `Tally`.

**홈 카드:** "바둑 두자!" 아래, 메뉴 위. `<button aria-label="우리 집 순위 보기">` 안에 제목 `🏆 우리 집 순위`와 줄 `순위 · 동물 · 이름 · N승 M패`. 센 판(합계 wins) 0이면 카드 없음. 누르면 `/records`.

**전적 화면 `/records`:** 헤더 `← 홈`(Link `/home`), `가족 전적`. 표: `<table>`, 첫 줄 빈 칸 + 열 머리(동물, `aria-label`=이름), 각 줄 머리(동물, `aria-label`=이름), 칸 `data-testid="cell-<rowId>-<colId>"` 텍스트 `W:L`, 큰 쪽 `.win` 작은 쪽 `.loss`, 같으면 클래스 없음, 자기 칸 `—`. 아래 "전체" 목록(홈 카드와 같은 줄). 판이 없으면 `아직 끝난 대국이 없어요`만.

- [ ] **Step 1: Failing tests**
  - Home `shows the family ranking and opens records`: 기록 2판(아빠 2승) → `1`, `아빠`, `2승 0패` 텍스트, 카드 누르면 `RECORDS`.
  - Home `hides the ranking with no counted games`: resign 판만 → `우리 집 순위` 없음.
  - Records `shows the head-to-head table from the row player's side`: 아빠가 아이에게 2승 1패 → `cell-dad-kid` `2:1`, `.win`이 `2`; `cell-kid-dad` `1:2`; `cell-kid-kid` `—`.
  - Records `a tie has no colour`: 1:1 칸에 `.win`, `.loss` 없음.
  - Records `empty state`: 기록 없음 → `아직 끝난 대국이 없어요`.
- [ ] **Step 2:** FAIL. **Step 3:** 구현, `App.tsx`에 `/records`. **Step 4:** `npm test`, `npx tsc -b` PASS.
- [ ] **Step 5: Commit** `feat(home): 우리 집 순위와 가족 전적 화면`

---

### Task 5: e2e와 화면 확인

**Files:** Modify `e2e/capture-game.spec.ts`

- [ ] **Step 1:** 첫 e2e(대국 끝까지) 뒤에 홈으로 가서 `🏆 우리 집 순위`에 `아이`와 `1승 0패` 확인, 눌러서 `가족 전적` 확인. 결과 화면 확인을 카드 두 장에 맞게(`getByText(...).first()` 등) 조정.
- [ ] **Step 2:** `npx playwright test` → 7 passed.
- [ ] **Step 3:** 폰(390×844)·iPad 스크린샷: 대국 중(위 칸 뒤집힘), 결과 화면, 홈(프로필 5명 + 순위), 가족 전적. 홈에서 대국하기 버튼이 화면 안에 있는지 확인.
- [ ] **Step 4: Commit** `test(e2e): 순위와 결과 카드 흐름`
