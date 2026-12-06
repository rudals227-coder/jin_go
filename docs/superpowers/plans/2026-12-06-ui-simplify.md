# 화면 단순화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 계획 1의 화면 5개를 드롭다운 없는 큰 버튼 중심 UI로 바꾼다(목업 대로).

**Architecture:** 기존 React 화면과 `styles.css`를 고쳐 쓴다. 공통 선택 부품(얼굴 버튼 줄, 동그라미 1~5, 알약 토글)은 `src/components/pickers.tsx` 한 파일. 세션 훅·저장소·바둑판은 건드리지 않는다.

**Tech Stack:** React 19, react-router-dom (HashRouter), Vitest + Testing Library, Playwright WebKit

**Spec:** `docs/superpowers/specs/2026-12-06-ui-simplify-design.md`

## Global Constraints

- `<select>` 금지. 모든 선택은 화면에 보이는 버튼을 누른다.
- 눌리는 것 최소 48px, 주요 버튼 56px 이상.
- 색: 판 #dcb35c, 강조 #b45309, 바탕 #faf7f0.
- 판 타일 문구: `5줄 · 1개`, `7줄 · 2개`, `9줄 · 3개`; 판을 누르면 targets = {1:n, 2:n} (n = 1/2/3).
- 삭제 확인 문구: `"<이름>" 프로필과 기록을 지울까요?`
- 결과 이유: 따내기 `돌 N개를 따냈어요` (N = 이긴 쪽 captures), 기권 `<진 사람 이름>이(가) 기권했어요`.
- 점수판: `<흑 이름> a : b <백 이름>` (a = 흑 프로필 승수), 같은 프로필이면 숨김.
- 기권은 둘 차례인 사람(현행 유지). 착수금지 문구·용어 유지.

## Review Focus

1. 프로필 5개일 때 대국 설정 얼굴 버튼 줄이 넘치지 않고 모두 눌린다 → Task 1 테스트 `five profiles are all selectable`.
2. 편집 모드에서 카드를 눌러도 프로필이 선택되어 홈으로 가지 않는다 → Task 2 `edit mode does not select`.
3. 판 타일을 누른 뒤 '자세히'에서 목표를 바꾸면 그 값이 저장된다(타일이 덮어쓰지 않음) → Task 1 `custom targets survive`.
4. 대국 중 ⚙ → 설정 → 뒤로 가면 같은 판으로 돌아온다 → Task 4 e2e 단계.
5. 이어 두기 카드의 상대 이름: 현재 프로필이 백일 때도 상대(흑)가 나온다 → Task 3 `resume card names the opponent`.

---

### Task 1: 선택 부품 + 대국 설정 (목업 B)

**Files:**
- Create: `src/components/pickers.tsx`
- Modify: `src/screens/GameSetup.tsx`, `src/styles.css`
- Test: `src/screens/GameSetup.test.tsx` (기존 테스트를 새 이름표로 교체)

**Interfaces:**
- Produces (`pickers.tsx`):
  - `FacePicker({ label, profiles, value, onChange }: { label: string; profiles: Profile[]; value: string; onChange(id: string): void })` — `role="radiogroup" aria-label={label}`, 각 버튼 `role="radio" aria-checked` 접근성 이름 = 프로필 이름.
  - `DotPicker({ label, value, onChange, max = 5 })` — radiogroup, 버튼 이름 `"1"`…`"5"`.
  - `Pill({ on, onToggle, children })` — `<button aria-pressed>`.

- [ ] **Step 1: 테스트 교체** — `GameSetup.test.tsx`:
  - `starts a game with chosen size and per-color targets`: `7줄 · 2개` 클릭 → `자세히` 클릭 → 흑 목표 그룹(`getByRole('radiogroup', {name:'흑 목표'})`)에서 `3` → 시작 → setup `{size:7, targets:{1:3,2:2}}`, moves `[]`, lastGameSetup.size 7.
  - `board tile sets both targets`: `9줄 · 3개` → 시작 → targets `{1:3,2:3}`.
  - `custom targets survive`: 타일 `7줄` → 자세히 → 백 `5` → 시작 → `{1:2,2:5}`.
  - `defaults to the last game setup`: lastGameSetup size 9, targets {1:2,2:4} → `9줄 · 3개` aria-pressed true; 자세히 열면 흑 `2`, 백 `4`가 aria-checked.
  - `swap exchanges black and white`: ⇅ 클릭 → 흑 그룹에서 '아빠' checked.
  - `five profiles are all selectable`: 프로필 5개 → 백 그룹에서 다섯째 이름 클릭 → 시작 → whiteProfileId = 다섯째.
  - `lets one profile play both colours` (유지), `no select elements`: `container.querySelector('select')` null.
  - `toggles live under 자세히`: 처음엔 `무르기` 버튼 없음; 자세히 후 `무르기` aria-pressed true → 클릭 → 시작 → allowUndo false.
- [ ] **Step 2:** `npx vitest run src/screens/GameSetup` → FAIL.
- [ ] **Step 3:** `pickers.tsx` + GameSetup 재작성. 타일 클릭은 size와 targets를 함께 설정, DotPicker는 targets만.
- [ ] **Step 4:** 같은 명령 PASS, `npm test` 전체 PASS.
- [ ] **Step 5: Commit** — `feat(ui): tap-only game setup with face pickers and board tiles`

### Task 2: 프로필 선택 (목업 A, 편집 모드)

**Files:** Modify `src/screens/ProfilePicker.tsx`, `src/styles.css`; Test `src/screens/ProfilePicker.test.tsx`

**Interfaces:** Consumes `useCurrentProfile`, repo 함수(그대로). 편집 패널 입력 `aria-label="이름"`, 동물 radiogroup `aria-label="동물"`, 저장 버튼 `저장`, 취소 `취소`. URL 쿼리 `?edit=1`(`#/?edit=1`)이면 편집 모드로 연다(Task 4 설정 화면이 사용).

- [ ] **Step 1: 테스트** — 기존 3개를 새 흐름으로: `+ 추가` → 이름 '아이' → `저장` → 카드 '아이' 클릭 → HOME, lastProfileId 저장. `hides add at 5`(문구 `추가` 카드 없음). 삭제: `편집` → `아빠 지우기` → confirm 문구 → 0개. 새로: `edit mode does not select`(편집 중 카드 클릭 → HOME 안 감), `renames via edit`(편집 → `아이 바꾸기` → 이름 '준호' → 저장 → 카드 '준호'), `edit button hidden with no profiles`, `opens in edit mode from ?edit=1`.
- [ ] **Step 2:** FAIL 확인. **Step 3:** 구현. **Step 4:** PASS + `npm test`.
- [ ] **Step 5: Commit** — `feat(ui): face-card profile picker with edit mode`

### Task 3: 홈

**Files:** Modify `src/screens/Home.tsx`, `src/styles.css`; Test: Create `src/screens/Home.test.tsx`

**Interfaces:** 이어 두기 버튼 접근성 이름은 `이어 두기`로 시작(e2e 유지). 부제 `<상대>와 <n>줄 · <moves+1>수째`. 상대 = 현재 프로필이 아닌 쪽, 같은 프로필이면 `혼자`→ 부제 `혼자 <n>줄 · …`.

- [ ] **Step 1: 테스트** — `shows resume only with a current game`, `resume card names the opponent`(현재=백 → 흑 이름), `gear opens settings`(`설정` 링크 → SETTINGS), `profile chip goes to picker`.
- [ ] **Step 2–4:** FAIL → 구현 → PASS + `npm test`.
- [ ] **Step 5: Commit** — `feat(ui): big-button home with resume summary`

### Task 4: 대국 화면 + 결과 창 + 설정

**Files:** Modify `src/screens/GamePlay.tsx`, `src/screens/Settings.tsx`, `src/styles.css`, `e2e/capture-game.spec.ts`; Test `src/screens/GamePlay.test.tsx`, Create `src/screens/Settings.test.tsx`

**Interfaces:** player 패널 `data-testid="player-black"/"player-white"` + `aria-current` 유지. 따낸 돌 동그라미 `data-testid="cap-dot"` 채움 `data-filled="true"`. 상단 `⌂`(이름 `홈`), `⚙`(이름 `설정`). 설정 화면의 `← 돌아가기`는 `navigate(-1)`, 히스토리 없으면 `/home`.

- [ ] **Step 1: 테스트** — GamePlay: `shows captures as dots`(targets 3/2 → 흑 패널 cap-dot 3개, 백 2개; 따낸 뒤 흑 filled 1), `win shows reason and scoreboard`(a2,a1,b1 → `아이 승리!`, `돌 1개를 따냈어요`, `아이 1 : 0 아빠`), `resign reason`(→ `아이이(가) 기권했어요` … 정확히는 `<이름>이(가) 기권했어요`), 기존 suicide/한 판 더/no-game/self-play 유지(self-play는 점수판 없음). Settings: `toggles sound and double tap`(aria-pressed 바뀌고 저장), `profile management opens edit mode`(`/?edit=1`로 이동 → 피커가 편집 모드로 열림; Task 2에 쿼리 처리 추가).
  e2e: 기대 문구를 `아이 1 : 0 아빠`로, 프로필 생성 흐름을 Task 2 이름표로, 새 단계 — 대국 중 `설정` → `← 돌아가기` → 같은 돌 수.
- [ ] **Step 2–4:** FAIL → 구현 → `npm test` PASS, `npm run e2e` PASS.
- [ ] **Step 5:** 화면 확인 — 프리뷰 빌드를 WebKit 820×1180, 390×844로 각 화면 캡처해 목업과 비교(스크래치패드).
- [ ] **Step 6: Commit** — `feat(ui): game screen with capture dots, result scoreboard and simple settings`
