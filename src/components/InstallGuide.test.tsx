import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../lib/storage/db'
import { getAppSettings, updateAppSettings } from '../lib/storage/repo'
import InstallGuide from './InstallGuide'

beforeEach(() => db.delete().then(() => db.open()))
afterEach(() => { delete (navigator as Navigator & { standalone?: boolean }).standalone })

const TEXT = "공유 버튼 → '홈 화면에 추가'로 설치하면 기록이 안전하게 보관돼요"

it('shows the banner in a browser tab and closes it for now', async () => {
  const user = userEvent.setup()
  render(<InstallGuide />)
  expect(await screen.findByText(TEXT)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: '닫기' }))
  expect(screen.queryByText(TEXT)).toBeNull()
  expect((await getAppSettings()).installGuideDismissed).toBe(false)
})
it('never shows again after dismissing for good', async () => {
  const user = userEvent.setup()
  render(<InstallGuide />)
  await user.click(await screen.findByRole('button', { name: '다시 보지 않기' }))
  expect(screen.queryByText(TEXT)).toBeNull()
  await vi.waitFor(async () => expect((await getAppSettings()).installGuideDismissed).toBe(true))
})
it('is hidden when already dismissed', async () => {
  await updateAppSettings({ installGuideDismissed: true })
  render(<InstallGuide />)
  await new Promise(r => setTimeout(r, 50))
  expect(screen.queryByText(TEXT)).toBeNull()
})
it('is hidden when installed', async () => {
  ;(navigator as Navigator & { standalone?: boolean }).standalone = true
  render(<InstallGuide />)
  await new Promise(r => setTimeout(r, 50))
  expect(screen.queryByText(TEXT)).toBeNull()
})
