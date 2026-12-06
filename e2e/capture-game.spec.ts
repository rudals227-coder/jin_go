import { expect, test, type Page } from '@playwright/test'

async function tap(page: Page, label: string, size = 5) {
  const box = (await page.getByTestId('board').boundingBox())!
  const cell = box.width / (size + 0.2)
  const offset = cell * 0.6
  const x = 'abcdefghi'.indexOf(label[0])
  const y = size - Number(label.slice(1))
  await page.mouse.click(box.x + offset + x * cell, box.y + offset + y * cell)
}

async function startGame(page: Page) {
  await page.goto('/')
  for (const name of ['아이', '아빠']) {
    await page.getByText('+ 프로필 추가').click()
    await page.getByLabel('이름', { exact: true }).fill(name)
    await page.getByRole('button', { name: '만들기' }).click()
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: '아이', exact: true }).click()
  await page.getByRole('button', { name: '대국' }).click()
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
  await expect(page.getByText('아이 승리!')).toBeVisible()
  await expect(page.getByText('아이 1승 0패')).toBeVisible()
})

test('resumes an unfinished game after reload', async ({ page }) => {
  await startGame(page)
  await playMoves(page, ['c3', 'c2'])
  await page.reload()
  await page.goto('/#/home')
  await page.getByRole('button', { name: '이어 두기' }).click()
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
  await page.getByText('+ 프로필 추가').click()
  await page.getByLabel('이름', { exact: true }).fill('아이')
  await page.getByRole('button', { name: '만들기' }).click()
  await page.getByRole('button', { name: '아이', exact: true }).click()
  await expect(page.getByText(/홈 화면에 추가/)).toBeVisible()
  await page.getByRole('button', { name: '다시 보지 않기' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '대국' })).toBeVisible()
  await expect(page.getByText(/홈 화면에 추가/)).toHaveCount(0)
})
