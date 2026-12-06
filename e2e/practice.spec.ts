import { expect, test, type Page } from '@playwright/test'

async function tap(page: Page, label: string, size = 5) {
  const box = (await page.getByTestId('board').boundingBox())!
  const cell = box.width / (size + 0.2)
  const offset = cell * 0.6
  const x = 'abcdefghi'.indexOf(label[0])
  const y = size - Number(label.slice(1))
  await page.mouse.click(box.x + offset + x * cell, box.y + offset + y * cell)
}

async function kidAtHome(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /추가/ }).click()
  await page.getByLabel('이름', { exact: true }).fill('아이')
  await page.getByRole('button', { name: '저장' }).click()
  await page.getByRole('button', { name: '아이', exact: true }).click()
  await expect(page.getByRole('button', { name: /^연습/ })).toBeVisible()
}

test('practice: stage 1 from home to the second puzzle', async ({ page }) => {
  await kidAtHome(page)
  await page.getByRole('button', { name: /^연습/ }).click()
  await page.getByRole('button', { name: /^1단계/ }).click()
  await expect(page.getByText('1단계 · 1/15')).toBeVisible()

  // s1-01: b2 is refuted by white c2; the board then resets.
  await tap(page, 'b2')
  await expect(page.getByText('백이 활로를 늘렸어요')).toBeVisible()
  await expect(page.getByTestId('move-number')).toHaveCount(0, { timeout: 5000 })
  await expect(page.getByTestId('stone-b')).toHaveCount(3)

  await page.getByRole('button', { name: '💡 힌트' }).click()
  await expect(page.getByTestId('focus-ring')).toHaveCount(1)

  await tap(page, 'c2')
  await expect(page.getByRole('heading', { name: '정답!' })).toBeVisible()
  await page.getByRole('button', { name: '다음 문제 →' }).click()
  await expect(page.getByText('1단계 · 2/15')).toBeVisible()

  await page.reload()
  await expect(page.getByText('1단계 · 2/15')).toBeVisible()
  await page.getByRole('link', { name: '연습 목록' }).click()
  await expect(page.getByText('2번부터 · 1/15')).toBeVisible()
})

test('practice: review screen shows answers without recording', async ({ page }) => {
  await kidAtHome(page)
  await page.getByRole('link', { name: '설정' }).click()
  await page.getByRole('link', { name: /문제 확인/ }).click()
  await expect(page.getByText('1 / 15')).toBeVisible()
  await expect(page.getByTestId('mark-ok')).toHaveCount(1)
  await page.getByRole('button', { name: '다음 →' }).click()
  await expect(page.getByText('2 / 15')).toBeVisible()
  await page.goto('/#/practice')
  await expect(page.getByText('처음부터 · 0/15')).toBeVisible()
})
