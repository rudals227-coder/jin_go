# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트

가족이 iPad 한 대를 가운데 두고 마주 앉아 두는 따내기 바둑(먼저 목표 개수만큼 돌을 따내면 승리) PWA. 서버 없이 모든 데이터를 기기의 IndexedDB에 저장한다. React 19 + Vite + TypeScript + Dexie.

## 명령어

```powershell
npm run dev                                       # 개발 서버
npm run build                                     # 타입 검사(tsc -b) + 빌드
npm test                                          # 단위 테스트 전체 (vitest)
npx vitest run src/screens/Home.test.tsx          # 파일 하나
npx vitest run src/screens/Home.test.tsx -t "이름" # 테스트 하나
npm run e2e                                       # Playwright (iPad WebKit)
npx playwright test -g "이름"                      # e2e 하나
npx tsc -b                                        # 타입 검사만
```

- 린터는 없다. 정적 검사는 `tsc -b`뿐이며 `e2e/`와 `playwright.config.ts`는 검사 대상이 아니다.
- e2e는 빌드 결과를 4173 포트의 preview 서버로 띄워 확인한다. 이미 떠 있는 서버가 있으면 재사용하므로, 옛 빌드가 떠 있지 않은지 주의한다.
- `main`에 푸시하면 `npm test` → 빌드 → GitHub Pages 배포가 자동으로 돈다. e2e는 CI에서 돌지 않으므로 푸시 전에 직접 돌린다.

## 구조

**엔진 (`packages/go-engine`)**: UI와 분리된 순수 함수. 별도 npm 패키지가 아니라 `@engine` 별칭으로 가져오며, 별칭은 `vite.config.ts`와 `tsconfig.app.json` 두 곳에 있다. 색은 `1` 흑, `2` 백. 판은 `board[y][x]`이고 y는 위에서 아래로 가지만, 좌표 이름(`a1`)의 행 번호는 아래에서 위로 센다. 좌표 이름은 13줄(`m13`)까지만 지원하며, 바둑책과 달리 `i`를 건너뛰지 않는다. 계가(`scoring.ts`)와 `pass`는 있지만 아직 화면에서 쓰지 않는다.

**대국 흐름**: 화면 사이에 대국을 넘기는 통로는 라우터 state가 아니라 DB다.
1. `GameSetup`이 `lastGameSetup`과 빈 `currentGame`을 저장하고 `/game/play`로 이동한다. 선수·핸디캡 규칙은 `src/game/setupRules.ts`의 순수 함수에 있다.
2. `GamePlay`가 `currentGame`을 읽어 이어 둔다. 저장되는 것은 판 모양이 아니라 수순(`moves`)이고, 판은 항상 `replay()`로 다시 만든다. 다시 만들 수 없는 대국은 지우고 홈에 알린다.
3. `useGameSession`이 매 수를 저장하고, 승부가 나면 `games`에 기록을 넣은 뒤 `currentGame`을 지운다.

`useGameSession`의 저장은 한 줄로 순서대로 실행된다. 대국 화면을 떠나거나 새 판을 시작하는 버튼은 `whenSaved()`를 기다려야 한다. 그렇지 않으면 늦게 끝난 지우기가 다음 대국을 지운다.

**저장소 (`src/lib/storage`)**: `db.ts`는 스키마, `repo.ts`는 모든 읽기·쓰기 함수. 화면은 `db`를 직접 쓰지 않고 `repo.ts`를 거친다.
- 이미 배포되어 사용자 기기에 데이터가 있다. 삭제된 기능의 흔적(`profileSettings`·`progress`·`attempts` 표, `allowUndo`, `reason: 'resign'`)은 기존 데이터를 마이그레이션 없이 열기 위해 일부러 남긴 것이다.
- 전적은 따로 저장하지 않고 `games`에서 매번 센다. 기권 판과 흑백이 같은 사람인 판은 빼고, 핸디캡 판과 모든 판 크기는 똑같이 센다.
- 프로필을 지우면 그 사람이 낀 대국 기록과 진행 중인 대국도 함께 지운다.

**바둑판 입력 (`src/components/board`)**: 화면 좌표 계산은 `geometry.ts`, 탭·두 번 탭 상태는 `interaction.ts`(순수 함수), 여러 손가락 처리는 `Board.tsx`. e2e의 `tap()`이 `geometry.ts`의 계산식을 그대로 복사해 쓰므로 식을 바꾸면 함께 고친다.

**라우팅·경로**: GitHub Pages의 `/jin_go/`와 로컬 `/`에서 같은 빌드가 돌도록 `HashRouter`와 상대 경로 `base: './'`를 쓴다. 절대 경로(`/icons/...`)로 자산을 참조하면 배포본에서 깨진다.

## 화면을 고칠 때 지킬 점

- 위쪽(백) 선수는 맞은편에 앉는다. 백 쪽 칸, 백 차례의 안내 문구, 위쪽 결과 카드는 `flipped` 클래스로 180° 돌린다. 버튼은 아래쪽에만 둔다.
- 앱 전체가 항상 세로다(`src/lib/portrait.ts`, `components/Portrait.tsx`). iPad 웹앱은 회전 잠금을 쓸 수 없고 manifest의 `orientation`도 무시되므로, 페이지가 가로가 되면 앱을 반대로 돌린다. 돌린 동안 `getBoundingClientRect`는 페이지 기준 값이라 바둑판 좌표는 `unturnPixel`로 되돌리고, 앱의 높이는 `100dvh` 대신 `--app-height`를 쓴다. 실제 iPad는 자신을 Mac으로 소개하고 `window.orientation`이 없으므로 e2e의 `likeRealIpad`로도 확인한다.
- 아이들이 버튼을 두 번 누르므로, 저장이나 화면 이동을 하는 버튼은 두 번째 탭을 막는다(`starting`, `leaving` 상태 참고).
- VoiceOver를 고려한다. 결과 카드가 두 장이지만 위쪽은 `aria-hidden`이라 한 번만 읽힌다. 테스트도 접근성 이름으로 요소를 찾는다.
- 화면 문구는 한국어이고, 이름 뒤 조사는 `src/lib/korean.ts`의 `josa()`로 붙인다.

## 코드 관례

- 세미콜론 사용이 폴더마다 다르다. 엔진, `src/lib/storage`, `useGameSession.ts`는 쓰고 화면·컴포넌트 등 나머지는 대체로 쓰지 않는다. 고치는 파일의 방식을 따른다.
- 코드 주석은 대부분 영어다. 커밋 메시지는 `feat(home): 한국어 설명` 형식.

## 문서

`docs/superpowers/specs`(설계)와 `plans`(구현 계획)에 기능별 결정과 이유가 있다. 현재 앱의 기준은 2026-12-16 문서들이다. 그 전 문서와 `docs/baduk-game-spec.md`에는 삭제된 연습(퍼즐) 기능이나 만들지 않은 AI 대국이 들어 있으므로 현재 동작으로 여기지 않는다.
