import { expect, test, type Page } from '@playwright/test'

async function tap(page: Page, label: string, size = 5) {
  const box = (await page.getByTestId('board').boundingBox())!
  const cell = box.width / (size + 0.2)
  const offset = cell * 0.6
  const x = 'abcdefghijklm'.indexOf(label[0])
  const y = size - Number(label.slice(1))
  await page.mouse.click(box.x + offset + x * cell, box.y + offset + y * cell)
}

async function addProfile(page: Page, name: string, seat: '흑' | '백') {
  await page.getByRole('button', { name: /새 프로필/ }).click()
  await page.getByLabel('이름', { exact: true }).fill(name)
  await page.getByRole('button', { name: '저장' }).click()
  await expect(page.getByRole('button', { name: `${name} ${seat}`, exact: true })).toBeVisible()
}

async function openSetupWithTwo(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '대국하기' }).click()
  await addProfile(page, '아이', '흑')
  await addProfile(page, '아빠', '백')
}

async function startGame(page: Page) {
  await openSetupWithTwo(page)
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByTestId('board')).toBeVisible()
}

async function playMoves(page: Page, moves: string[]) {
  for (const [i, m] of moves.entries()) {
    await tap(page, m)
    await expect(page.getByTestId(i % 2 === 0 ? 'stone-b' : 'stone-w')).toHaveCount(Math.floor(i / 2) + 1)
  }
}

test('two profiles play a 5x5 capture game to the end and see the result', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['a2', 'a1'])
  await tap(page, 'b1')
  await expect(page.getByText('아이 승리!')).toHaveCount(2)
  await expect(page.getByText('돌 1개를 따냈어요')).toHaveCount(2)
  await expect(page.getByTestId('scoreboard')).toContainText('아이 1 : 0 아빠')
  await page.getByRole('button', { name: '홈으로' }).click()
  const ranking = page.getByRole('link', { name: /우리 집 순위/ })
  await expect(ranking).toContainText('아이')
  await expect(ranking).toContainText('1승 0패')
  await ranking.click()
  await expect(page.getByRole('heading', { name: '가족 전적' })).toBeVisible()
})

test('resumes an unfinished game after reload', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['c3', 'c2'])
  // Saves are async IndexedDB writes; reload only once both moves are stored.
  await expect.poll(() => page.evaluate(() => new Promise<number>(resolve => {
    const open = indexedDB.open('baduk')
    open.onsuccess = () => {
      const get = open.result.transaction('currentGame').objectStore('currentGame').get('current')
      get.onsuccess = () => { resolve(get.result?.moves.length ?? -1); open.result.close() }
    }
  }))).toBe(2)
  await page.reload()
  await page.goto('/#/home')
  await page.getByRole('button', { name: /이어 두기/ }).click()
  await expect(page.getByTestId('stone-b')).toHaveCount(1)
  await expect(page.getByTestId('stone-w')).toHaveCount(1)
})

test('suicide shows the reason and does not change turn', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['c3', 'a2', 'c4', 'b1'])
  await tap(page, 'a1')
  await expect(page.getByText('자충수라 둘 수 없어요')).toBeVisible()
  await expect(page.getByTestId('player-black')).toHaveAttribute('aria-current', 'true')
  await expect(page.getByTestId('stone-b')).toHaveCount(2)
})

test('shows the install guide in the browser and hides it for good', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/홈 화면에 추가/)).toBeVisible()
  await page.getByRole('button', { name: '다시 보지 않기' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '대국하기' })).toBeVisible()
  await expect(page.getByText(/홈 화면에 추가/)).toHaveCount(0)
})

test('settings during a game returns to the same board', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['c3', 'c2'])
  await page.getByRole('link', { name: '설정' }).click()
  await page.getByRole('button', { name: /효과음/ }).click()
  await page.getByRole('button', { name: /돌아가기/ }).click()
  await expect(page.getByTestId('stone-b')).toHaveCount(1)
  await expect(page.getByTestId('stone-w')).toHaveCount(1)
  await expect(page.getByTestId('player-black')).toHaveAttribute('aria-current', 'true')
})

test('game setup has no dropdowns and board tiles set the goal', async ({ page }) => {
  await openSetupWithTwo(page)
  await expect(page.locator('select')).toHaveCount(0)
  await page.getByRole('button', { name: '7줄' }).click()
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByText('7줄 · 2개 따내면 승리')).toBeVisible()
})

test('plays on a 13-line board from corner to corner', async ({ page }) => {
  await openSetupWithTwo(page)
  await page.getByRole('button', { name: '13줄' }).click()
  await page.getByRole('button', { name: '시작' }).click()
  await expect(page.getByText('13줄 · 5개 따내면 승리')).toBeVisible()
  await tap(page, 'a2', 13)
  await tap(page, 'a1', 13)
  await expect(page.getByTestId('stone-w')).toHaveCount(1)
  await tap(page, 'b1', 13)
  await expect(page.getByTestId('stone-w')).toHaveCount(0)
  await expect(page.getByRole('img', { name: '따낸 돌 1 / 5' })).toBeVisible()
  await tap(page, 'm13', 13)
  await tap(page, 'm1', 13)
  await expect(page.getByTestId('stone-w')).toHaveCount(1)
  await expect(page.getByTestId('stone-b')).toHaveCount(3)
})

test('old start address opens home', async ({ page }) => {
  await page.goto('/#/?edit=1')
  await expect(page.getByRole('button', { name: '대국하기' })).toBeVisible()
})

// 600px ≈ an iPhone home-screen app after notch and home-bar insets.
test('on a phone the main button stays on screen with five players, a ranking and a game to resume', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await page.goto('/')
  await page.getByRole('button', { name: '다시 보지 않기' }).click()
  await page.getByRole('button', { name: '대국하기' }).click()
  await addProfile(page, '아이', '흑')
  await addProfile(page, '아빠', '백')
  for (const name of ['엄마', '누나', '형']) {
    await page.getByRole('button', { name: /새 프로필/ }).click()
    await page.getByLabel('이름', { exact: true }).fill(name)
    await page.getByRole('button', { name: '저장' }).click()
    await expect(page.getByRole('button', { name: name, exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: '시작' }).click()
  await playMoves(page, ['a2', 'a1'])
  await tap(page, 'b1')
  await page.getByRole('button', { name: '한 판 더' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('stone-b')).toHaveCount(0)
  await playMoves(page, ['c3'])
  await page.getByRole('link', { name: '홈' }).click()
  await expect(page.getByRole('button', { name: /이어 두기/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /우리 집 순위/ })).toBeVisible()
  const box = (await page.getByRole('button', { name: '대국하기' }).boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(600)
})

// The two result cards are taller than a Split View pane; the overlay must scroll, not clip the top card.
test('on a short screen (Split View) the top result card can be read in full', async ({ page }) => {
  await startGame(page)
  await page.setViewportSize({ width: 470, height: 480 })
  await playMoves(page, ['a2', 'a1'])
  await tap(page, 'b1')
  const top = page.getByTestId('result-card').first()
  await expect(top).toBeAttached()
  await page.getByRole('dialog').evaluate(el => { el.scrollTop = 0 })
  expect((await top.boundingBox())!.y).toBeGreaterThanOrEqual(0)
})

for (const [name, path] of [['home', '/#/home'], ['game', null]] as const) {
  test(`iPad landscape ${name} screen has no vertical scroll`, async ({ page }) => {
    if (path) await page.goto(path)
    else await startGame(page)
    await page.setViewportSize({ width: 1080, height: 810 })
    await page.waitForTimeout(200)
    const [sh, ih] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight])
    expect(sh).toBeLessThanOrEqual(ih)
  })
}

/** Taps the point (x, y) of a 5x5 board shown turned clockwise, and checks the stone appears under the finger. */
async function tapTurned(page: Page, x: number, y: number, turn: number, stone: 'stone-b' | 'stone-w') {
  const box = (await page.getByTestId('board').boundingBox())!
  const cell = box.width / 5.2
  const dx = (x - 2) * cell
  const dy = (y - 2) * cell
  const rad = turn * Math.PI / 180
  const px = box.x + box.width / 2 + dx * Math.cos(rad) - dy * Math.sin(rad)
  const py = box.y + box.height / 2 + dx * Math.sin(rad) + dy * Math.cos(rad)
  await page.mouse.click(px, py)
  const seen = (await page.getByTestId(stone).last().boundingBox())!
  expect(Math.abs(seen.x + seen.width / 2 - px)).toBeLessThan(3)
  expect(Math.abs(seen.y + seen.height / 2 - py)).toBeLessThan(3)
}

test('the game can be turned a quarter at a time and still plays under the finger', async ({ page }) => {
  await startGame(page)
  const turned = page.getByTestId('turn')
  for (const [i, turn] of [90, 180, 270].entries()) {
    await page.getByRole('button', { name: '화면 돌리기' }).click()
    await expect(turned).toHaveAttribute('data-turn', String(turn))
    // Everything stays on screen: nothing to scroll, both players visible.
    // The board takes its new size a frame after the turn, hence the retry.
    await expect(async () => {
      for (const id of ['player-black', 'player-white', 'board']) {
        const b = (await page.getByTestId(id).boundingBox())!
        expect(b.x).toBeGreaterThanOrEqual(0)
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.x + b.width).toBeLessThanOrEqual(810)
        expect(b.y + b.height).toBeLessThanOrEqual(1080)
      }
    }).toPass({ timeout: 3000 })
    await tapTurned(page, i + 1, 0, turn, i % 2 ? 'stone-w' : 'stone-b')
  }
})

test('the game stays portrait when the iPad turns, until it is unlocked', async ({ page }) => {
  await startGame(page)
  const turned = page.getByTestId('turn')
  await expect(page.getByRole('button', { name: '화면 고정' })).toHaveAttribute('aria-pressed', 'true')
  await expect(turned).toHaveAttribute('data-turn', '0')
  await page.setViewportSize({ width: 1080, height: 810 })
  await expect(turned).toHaveAttribute('data-turn', '270')
  await tapTurned(page, 3, 0, 270, 'stone-b')
  await page.getByRole('button', { name: '화면 고정' }).click()
  await page.setViewportSize({ width: 810, height: 1080 })
  await expect(turned).toHaveAttribute('data-turn', '270')
})

test('a game opened on a sideways iPad is portrait too, with the board at full size', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 810 })
  await startGame(page)
  await expect(page.getByTestId('turn')).toHaveAttribute('data-turn', '270')
  await expect.poll(async () => (await page.getByTestId('board').boundingBox())!.width).toBeGreaterThan(700)
  await tapTurned(page, 3, 0, 270, 'stone-b')
})

test('✕ on home ends the game in progress', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['c3'])
  await page.getByRole('link', { name: '홈' }).click()
  page.on('dialog', d => d.accept())
  await page.getByRole('button', { name: '대국 끝내기' }).click()
  await expect(page.getByRole('button', { name: /이어 두기/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: '대국하기' })).toBeVisible()
  await expect(page.getByRole('button', { name: /이어 두기/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /우리 집 순위/ })).toHaveCount(0)
})

// A real iPad asks for desktop sites: it calls itself a Mac and has no window.orientation, and its
// screen.orientation.angle is 0 in landscape and 90 in portrait.
test('stays portrait on an iPad that presents itself as a Mac', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'orientation', { value: undefined })
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
  })
  await startGame(page)
  const turned = page.getByTestId('turn')
  await expect(turned).toHaveAttribute('data-turn', '0')
  await page.setViewportSize({ width: 1080, height: 810 })
  await expect(turned).toHaveAttribute('data-turn', '270')
  await tapTurned(page, 3, 0, 270, 'stone-b')
  await page.setViewportSize({ width: 810, height: 1080 })
  await expect(turned).toHaveAttribute('data-turn', '0')
})
