// Every page except the Generator.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright'
import components from '../../src/data/components.json' with { type: 'json' }
import { ADDRESS, archive, goOffline, ready, test, visit } from './harness.ts'

const PAGES = ['', 'components/', 'components/pricing/', 'component/holo-card/', 'templates/', 'template/saas-landing/', 'themes/', 'icons/', 'badges/', 'bookmarks/', 'profile/', 'docs/', 'privacy/', 'terms/', 'licenses/', 'login/', 'register/', 'forgot-password/', 'reset-password/', 'verify-email/', 'account/action/']
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())
const theme = (page: Page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--c-bg') || document.documentElement.getAttribute('style'))
const said = (page: Page, text: string | RegExp) => page.locator('#toast.visible', { hasText: text }).waitFor()
const total = async (page: Page) => Number((await page.textContent('#total'))!.match(/\d+/)![0])
const reaches = (page: Page, n: number) => page.waitForFunction((n) => document.querySelector('#total')!.textContent!.startsWith(n + ' /'), n)

test('every page opens with its own title and one heading', async (open) => {
  const page = await open({ accounts: false })
  const titles = new Set<string>()
  for (const address of PAGES) {
    await page.goto(ADDRESS + address)
    // The designs in the cards have headings of their own, which stay inside them.
    assert.equal(await page.evaluate(() => document.querySelectorAll('main h1').length), 1, address)
    titles.add(await page.title())
    assert(await page.getAttribute('meta[name=description]', 'content'), address)
    assert.equal(await page.getAttribute('link[rel=canonical]', 'href'), 'https://khoskill.pages.dev/' + address)
  }
  assert.equal(titles.size, PAGES.length)
})

test('links of the old site still work', async (open) => {
  const page = await open({ accounts: false })
  for (const [old, now] of [['#/components', 'components/'], ['#/component/holo-card', 'component/holo-card/'], ['#/components?q=nut', 'components/?q=nut'], ['#/generator?framework=html', 'generator/#framework=html'], ['#/settings', 'profile/'], ['settings/#data', 'profile/#data'], ['account/', 'profile/']]) {
    await page.goto('about:blank')
    await page.goto(ADDRESS + old)
    await page.waitForURL(ADDRESS + now)
  }
  assert.equal((await page.request.get(ADDRESS + 'PRIVACY.md')).status(), 200)
})

test('components: search, category, address, and back to the start of the list', async (open) => {
  const page = await open({}, 'components/')
  assert.equal(await total(page), 150)
  await page.fill('#filters [name=q]', 'card')
  await page.waitForURL(/\?q=card$/)
  await page.waitForFunction(() => !document.querySelector('#total')!.textContent!.startsWith('150'))
  const found = await total(page)
  assert(found > 0 && found < 150)
  await page.fill('#filters [name=q]', '')
  await page.selectOption('#filters [name=category]', 'Pricing')
  await page.waitForURL(/components\/pricing\/$/)
  await reaches(page, components.filter((v) => v.category === 'Pricing').length)
  await page.selectOption('#filters [name=sort]', 'name')
  await page.waitForURL(/pricing\/\?sort=name$/)
  await page.reload()
  await page.waitForFunction(() => document.querySelector<HTMLSelectElement>('#filters [name=sort]')!.value === 'name')
  await visit(page, 'components/?page=2')
  const card = page.locator('.tile a.truncate').nth(10)
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(700)
  // The click itself can scroll the card into view.
  await page.evaluate(() => addEventListener('click', () => sessionStorage.setItem('place', String(scrollY)), { capture: true, once: true }))
  const name = await card.textContent()
  await card.click()
  await page.waitForFunction((text) => document.querySelector('main h1')?.textContent === text, name)
  assert.equal(await page.evaluate(() => scrollY), 0)
  const before = await page.evaluate(() => Number(sessionStorage.getItem('place')))
  assert(before > 300)
  await page.click('[data-do=back]')
  await page.waitForURL(ADDRESS + 'components/?page=2')
  await page.waitForFunction((text) => document.querySelector('main h1')?.textContent !== text, name)
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => scrollY), 0)
})
test('scrolling: every page opens at its start, and the wheel works there at once', async (open) => {
  const page = await open({}, 'icons/')
  await page.mouse.move(700, 500)
  const turn = async () => {
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(150)
  }
  const starts = async (path: string) => {
    await page.waitForURL(ADDRESS + path)
    await page.waitForFunction(() => scrollY === 0)
    // The wheel starts here and not where the last page was.
    await turn()
    const y = await page.evaluate(() => scrollY)
    assert(y > 0 && y <= 300, `${path} is at ${y} after the wheel`)
  }
  for (const path of ['badges/', 'templates/', 'icons/']) {
    // Leaves while the page still glides.
    for (let i = 0; i < 5; i++) await turn()
    await page.evaluate((path) => document.querySelector<HTMLElement>(`nav.wide a[href$="/${path}"]`)!.click(), path)
    await starts(path)
  }
  await page.goBack()
  await starts('templates/')
  await page.goForward()
  await starts('icons/')
  // Reloading keeps the place.
  for (let i = 0; i < 3; i++) await turn()
  await page.waitForTimeout(1200)
  const before = await page.evaluate(() => scrollY)
  await page.reload()
  await page.waitForFunction((y) => Math.abs(scrollY - y) < 5, before)
})

test('cards: pictures until someone points at one or taps it', async (open) => {
  for (const path of ['components/', 'templates/']) {
    const page = await open({}, path)
    const seen = page.locator('.stage .picture-dark')
    await seen.first().waitFor()
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.picture-dark')].slice(0, 4).every((e) => e.naturalWidth === 640))
    // The pictures of the other theme stay where they are, and no design runs.
    assert.equal(await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.picture-light')].filter((e) => e.currentSrc && e.naturalWidth).length), 0)
    assert.equal(await page.locator('.mini').count(), 0)
    // A pointer that passes by starts nothing.
    const stage = page.locator('.stage').first()
    await stage.locator('.picture-dark').evaluate((picture) => {
      const move = (type: string, to: Element | null) => picture.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true, relatedTarget: to }))
      move('pointerover', document.body)
      move('pointerout', document.body)
    })
    await page.waitForTimeout(400)
    assert.equal(await page.locator('.mini').count(), 0)
    await stage.hover()
    await stage.locator('kf-body').waitFor()
    await stage.locator('.picture-dark').waitFor({ state: 'hidden' })
    // The design covers the same place as its picture.
    const [card, design] = [(await stage.boundingBox())!, (await stage.locator('.mini').boundingBox())!]
    assert.ok(Math.abs(card.width - design.width) < 4 && Math.abs(card.height - design.height) < 4, JSON.stringify([card, design]))
    assert.equal(await page.locator('.mini').count(), 1)
  }
  const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'components/')
  await phone.locator('.stage').first().tap()
  await phone.locator('.stage').first().locator('kf-body').waitFor()
  // Without its picture, a card shows the design as it did before.
  const bare = await open()
  await goOffline(bare)
  await bare.context().setOffline(false)
  await bare.route('**/previews/*.webp', (route) => route.abort())
  await visit(bare, 'components/')
  await bare.locator('.stage').first().locator('kf-body').waitFor()
})
test('cards: designs run in the page and keep to themselves', async (open) => {
  const page = await open({}, 'components/')
  const card = async (id: string) => {
    // The list is long, so the search brings the card to the first page.
    await page.fill('#filters [name=q]', components.find((v) => v.id === id)!.name)
    const stage = page.locator(`[data-preview=${id}]`)
    await stage.scrollIntoViewIfNeeded()
    await stage.hover()
    await stage.locator('kf-body').waitFor()
    return stage
  }
  assert.equal(await page.locator('.stage iframe').count(), 0)

  // The card is smaller than the page inside it, and the pointer still lands where it should.
  const slider = await card('elastic-slider')
  const track = (await slider.locator('svg').boundingBox())!
  await page.mouse.move(track.x + track.width / 2, track.y + track.height / 2)
  await page.mouse.down()
  await page.mouse.move(track.x + track.width * 0.75, track.y + track.height / 2, { steps: 4 })
  await page.mouse.up()
  const value = Number(await slider.locator('kf-body').evaluate((body) => /\d+/.exec((body as HTMLElement).innerText)![0]))
  assert.ok(value > 65 && value < 90, `slider at ${value}`)

  // A dialog covers its card, not the site, and Escape closes it.
  const dialog = await card('archive-dialog')
  await dialog.locator('#show').click()
  await dialog.locator('dialog[open]').waitFor()
  const [outer, inner] = [(await dialog.boundingBox())!, (await dialog.locator('dialog').boundingBox())!]
  assert.ok(inner.x >= outer.x && inner.x + inner.width <= outer.x + outer.width + 1)
  await page.keyboard.press('Escape')
  await dialog.locator('dialog[open]').waitFor({ state: 'detached' })

  // Keys, links and forms of a design do nothing to the site.
  const form = await card('email-sign-in')
  await form.locator('input').fill('a@example.com')
  await form.locator('input').press('/')
  const before = page.url()
  await form.locator('input').press('Enter')
  assert.equal(page.url(), before)
  const footer = await card('skyline-footer')
  const address = page.url()
  await footer.locator('a').first().click()
  assert.equal(page.url(), address)
  assert.equal(await page.locator('#modal[open]').count(), 0)

  // A new theme reaches the cards without starting them again.
  await footer.locator('kf-page').evaluate((root) => (root.dataset.mark = '1'))
  await page.focus('#pull')
  await page.keyboard.press('Enter')
  await page.locator('[data-preview=skyline-footer] kf-page[data-mark][data-theme=light]').waitFor()
})
test('a design: preview, theme, size, code and copy', async (open) => {
  const page = await open({}, 'component/holo-card/')
  const frame = page.frameLocator('.canvas iframe')
  await frame.locator('html[data-theme=dark]').waitFor()
  await page.click('[data-do=mode]')
  await frame.locator('html[data-theme=light]').waitFor()
  await page.click('[data-do=size-mobile]')
  assert.equal(await page.getAttribute('.canvas', 'data-size'), 'mobile')
  await page.click('[data-do=tab-CSS]')
  assert((await page.textContent('pre code'))!.includes('--accent'))
  await page.click('[data-do=copy-full]')
  assert.match(await clipboard(page), /^<!doctype html>[\s\S]*data-theme="light"/)
  await page.click('[data-do=expand]')
  await page.frameLocator('#modal iframe').locator('body').waitFor()
  await page.keyboard.press('Escape')
  await page.waitForSelector('#modal', { state: 'hidden' })
  assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.do), 'expand')
  await page.click('[data-do=reset]')
  await frame.locator('html[data-theme=dark]').waitFor()
  assert.equal(await page.getAttribute('.canvas iframe', 'sandbox'), 'allow-scripts allow-forms')
})

test('the interface is there before scripts and before the next page', async (open) => {
  const page = await open({}, 'components/')
  // The next page does not arrive until it is let through.
  let arrive = () => {}
  const wait = new Promise<void>((done) => (arrive = done))
  await page.route(/\/component\/holo-card\/.*\.txt/, async (route) => {
    await wait
    await route.continue()
  })
  await page.click('.tile a[href$="/component/holo-card/"]')
  await page.locator('.page-loading .screen').waitFor()
  arrive()
  await page.waitForURL(/component\/holo-card\/$/)
  await page.locator('.page-loading').waitFor({ state: 'detached' })
  await page.locator('.canvas .screen[data-loaded]').waitFor()
  // Without any script, the first screen is visible, with the pictures of its designs.
  await page.route(/_next\/.*\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(ADDRESS + 'templates/')
  const seen = await page.evaluate(() =>
    ['main h1', '.tile', '.tile .picture-dark'].map((part) => document.querySelector(part)!.checkVisibility({ opacityProperty: true })),
  )
  assert.deepEqual(seen, [true, true, true])
})

test('scrolling: the lamp swings on a canvas, the pointer waits, and everything is back after it', async (open) => {
  const page = await open({}, 'icons/')
  await page.waitForTimeout(1500)
  await page.mouse.move(700, 600)
  await page.evaluate(() => {
    const seen = { swinging: false, shield: false }
    Object.assign(window, { seen })
    const look = () => {
      seen.swinging ||= document.querySelector('#lamp')!.classList.contains('swinging')
      seen.shield ||= document.querySelector('.scroll-shield')!.hasAttribute('data-on')
      requestAnimationFrame(look)
    }
    look()
  })
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 300)
  await page.waitForFunction(() => scrollY > 900)
  await page.waitForFunction(() => !document.querySelector('.scroll-shield')!.hasAttribute('data-on') && !document.querySelector('#lamp')!.classList.contains('swinging'))
  assert.deepEqual(await page.evaluate(() => (window as unknown as { seen: object }).seen), { swinging: true, shield: true })
  // Every icon on the screen has appeared, and none keeps an animation.
  await page.waitForFunction(() => {
    const shown = [...document.querySelectorAll('#symbols article')].filter((e) => e.getBoundingClientRect().bottom > 0 && e.getBoundingClientRect().top < innerHeight - 20)
    return shown.length > 10 && shown.every((e) => getComputedStyle(e).opacity === '1' && !e.getAnimations().length)
  })
})

test('search with the keyboard', async (open) => {
  const page = await open()
  await page.keyboard.press('Control+k')
  await page.waitForSelector('#modal[open] input')
  await page.keyboard.type('holographic card')
  await page.locator('#matches .result').first().waitFor()
  await page.keyboard.press('Enter')
  await page.waitForURL(/component\/holo-card\/$/)
  await page.waitForSelector('#modal', { state: 'hidden' })
  await page.click('[data-do=search]')
  await page.locator('#history .chip', { hasText: 'holographic card' }).waitFor()
  await page.keyboard.type('khong-co-gi-ca')
  await page.getByText('Không tìm thấy kết quả.').first().waitFor()
  // The first Escape clears the field.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#modal', { state: 'hidden' })
})

test('likes, bookmarks, backup and restore', async (open) => {
  const page = await open({ accounts: false }, 'component/holo-card/')
  await page.click('main [data-do=like] >> nth=0')
  await page.click('main [data-do=save] >> nth=0')
  await page.waitForFunction(() => localStorage.getItem('khoaforge:saves') === '["holo-card"]')
  await visit(page, 'bookmarks/')
  await page.waitForFunction(() => document.querySelector('#total')?.textContent === '1 / 1 mẫu')
  await visit(page, 'profile/')
  await page.fill('main [name=name]', 'Lan Anh')
  await page.locator('main [name=name]').blur()
  await said(page, 'Đã lưu')
  const file = await archive(page, '[data-do=backup]')
  const backup = JSON.parse(readFileSync(file.path, 'utf8'))
  assert.deepEqual([backup.saves, backup.likes, backup.prefs.name], [['holo-card'], ['holo-card'], 'Lan Anh'])

  // Another browser, and a backup with a design that was made in an earlier version.
  const design = { ...components[0], id: 'local-test', slug: 'local-test', name: 'Mẫu cũ của tôi', published: true }
  writeFileSync(file.path, JSON.stringify({ ...backup, items: [design, { id: 'local-bad' }] }))
  const other = await open({ accounts: false }, 'profile/')
  await other.setInputFiles('#backup-file', file.path)
  await other.locator('#ask-title', { hasText: 'thêm 1 mẫu' }).waitFor()
  await other.click('#ask [value=yes]')
  await other.waitForFunction(() => document.querySelector('#who')!.textContent === 'Lan Anh')
  await other.goto(ADDRESS + 'components/?q=' + encodeURIComponent('Mẫu cũ'))
  // Anyone could have written it, so it does not run in the page like the library does.
  assert.equal(await other.getAttribute('.stage iframe', 'sandbox'), 'allow-scripts allow-forms')
  await other.click('.tile a.truncate')
  await other.waitForURL(/local\/\?id=local-test$/)
  await other.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Mẫu cũ của tôi')
  await other.reload()
  await other.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Mẫu cũ của tôi')
  await visit(other, 'profile/')
  writeFileSync(file.path, '{"type":"other"}')
  await other.setInputFiles('#backup-file', file.path)
  await said(other, 'không phải bản sao lưu')
})

test('guests: pages and buttons that need an account lead to signing in', async (open) => {
  const page = await open({}, 'components/')
  const back = () => page.evaluate(() => sessionStorage.getItem('khoaforge-return'))
  await page.click('nav.wide >> text=Generator')
  await page.waitForURL(ADDRESS + 'login/')
  assert.equal(await back(), '/generator/')
  // Opened directly, nothing of the page shows on the way.
  await page.addInitScript(() => {
    const look = () => {
      const seen = document.querySelector<HTMLElement>('main .intro, main .g-main, main .settings')
      if (!location.pathname.includes('/login/') && seen?.offsetHeight) sessionStorage.setItem('seen', location.pathname)
      requestAnimationFrame(look)
    }
    look()
  })
  for (const path of ['generator/#framework=vue-vite&name=mine', 'profile/#look', 'bookmarks/']) {
    await page.goto('about:blank')
    await page.goto(ADDRESS + path)
    await page.waitForURL(ADDRESS + 'login/')
    await page.waitForSelector('#login')
    assert.equal(await back(), '/' + path)
  }
  assert.equal(await page.evaluate(() => sessionStorage.getItem('seen')), null)
  for (const what of ['like', 'save']) {
    await visit(page, 'components/?q=holo')
    await page.locator(`main [data-do=${what}]`).first().click()
    await page.waitForURL(ADDRESS + 'login/')
    assert.equal(await back(), '/components/?q=holo')
  }
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('khoaforge:likes'), localStorage.getItem('khoaforge:saves')]), [null, null])
})

test('themes: choose, keep without a flash, and the lamp', async (open) => {
  const page = await open({}, 'themes/')
  const dark = await theme(page)
  await page.click('[data-do=theme-ocean]')
  await page.waitForFunction((old) => document.documentElement.getAttribute('style') !== old, await page.evaluate(() => document.documentElement.getAttribute('style'))).catch(() => {})
  await page.waitForTimeout(900)
  const ocean = await theme(page)
  assert.notEqual(ocean, dark)
  // The first painted frame of the next page already has the theme.
  await page.addInitScript(() => requestAnimationFrame(() => ((window as { first?: string }).first = getComputedStyle(document.documentElement).backgroundColor)))
  await visit(page, 'icons/')
  await page.waitForTimeout(300)
  const [first, now] = await page.evaluate(() => [(window as { first?: string }).first, getComputedStyle(document.documentElement).backgroundColor])
  assert.equal(first, now)
  assert.equal(await theme(page), ocean)
  await page.focus('#pull')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  // The cord does nothing while the last change still spreads.
  await page.waitForFunction(() => !document.documentElement.dataset.vt)
  await page.waitForTimeout(900)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
})

test('profile: theme, motion, reset and history', async (open) => {
  const page = await open({ accounts: false }, 'profile/')
  await page.locator('#look [name=theme][value=light]').check({ force: true })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  await page.locator('[name=reduce]').check({ force: true })
  await page.waitForFunction(() => document.documentElement.classList.contains('reduce'))
  await page.reload()
  await ready(page)
  assert(await page.isChecked('#look [name=theme][value=light]'))
  assert(await page.isChecked('[name=reduce]'))
  await page.click('[data-do=restore]')
  await page.click('#ask [value=yes]')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && !document.documentElement.classList.contains('reduce'))
  await page.click('[data-do=bell]')
  await page.waitForSelector('#modal[open]')
  await page.mouse.click(4, 4)
  await page.waitForSelector('#modal', { state: 'hidden' })
})

test('icons: search, format, copy and animation', async (open) => {
  const page = await open({}, 'icons/')
  assert.equal(await page.textContent('#icon-count'), '500 icon')
  assert.equal(await page.locator('[data-symbol]').count(), 60)
  await page.fill('main input[type=search]', 'home')
  await page.waitForFunction(() => document.querySelectorAll('[data-symbol]').length < 20)
  await page.click('[data-symbol=home]')
  await said(page, 'Đã sao chép icon home')
  assert.match(await clipboard(page), /^<svg xmlns=.*<\/svg>$/s)
  await page.selectOption('#copy-kind', 'html')
  await page.click('[data-symbol=home]')
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).startsWith('<span role="img" aria-label="home">'))
  await page.selectOption('main select >> nth=0', { index: 2 })
  await page.fill('main input[type=search]', '')
  await page.waitForFunction(() => document.querySelectorAll('[data-symbol]').length > 5)
})

test('pages: every long list keeps its page in the address', async (open) => {
  const page = await open()
  const pager = page.locator('[data-pager]')
  const shows = (text: string) => pager.first().getByText(text, { exact: true }).waitFor()
  for (const [path, part, size, all] of [['components/', 'article.tile.min-w-0', 12, 150], ['templates/', 'article.tile.min-w-0', 12, 80], ['themes/', '.palette', 12, 30], ['icons/', '#symbols article', 60, 500]] as const) {
    const pages = Math.ceil(all / size)
    await visit(page, path)
    await shows(`1 / ${pages}`)
    assert.equal(await page.locator(part).count(), size, path)
    const first = await page.locator(part).first().innerText()
    assert(await pager.first().getByRole('button', { name: 'Trước' }).isDisabled())
    // The lower one leads to the start of the next page.
    await pager.last().getByRole('button', { name: 'Sau' }).click()
    await page.waitForURL(ADDRESS + path + '?page=2')
    await shows(`2 / ${pages}`)
    assert(await pager.first().evaluate((e) => e.getBoundingClientRect().top >= 60 && e.getBoundingClientRect().bottom < innerHeight), path)
    await page.reload()
    await shows(`2 / ${pages}`)
    assert.notEqual(await page.locator(part).first().innerText(), first)
    // A page that does not exist is the last one.
    await visit(page, path + '?page=999')
    await shows(`${pages} / ${pages}`)
    assert.equal(await page.locator(part).count(), all - (pages - 1) * size, path)
    await visit(page, path + '?page=2')
    await shows(`2 / ${pages}`)
    await pager.first().getByRole('button', { name: 'Trước' }).click()
    await page.waitForURL(ADDRESS + path)
  }
  // Another filter starts at the first page.
  await visit(page, 'components/?page=3')
  await shows('3 / 13')
  await page.selectOption('#filters [name=sort]', 'name')
  await page.waitForURL(ADDRESS + 'components/?sort=name')
  await visit(page, 'icons/?page=4')
  await shows('4 / 9')
  await page.selectOption('main select >> nth=0', { index: 2 })
  await page.waitForURL(/icons\/\?group=[^&]+$/)
})

test('analytics: nothing before a yes, no search in the address, and off again', async (open) => {
  const page = await open()
  assert.equal(await page.locator('.consent').count(), 0, 'on localhost')
  let loaded = 0
  await page.route(/googletagmanager/, (route) => {
    loaded++
    return route.fulfill({ contentType: 'text/javascript', body: '' })
  })
  await page.evaluate(() => localStorage.setItem('khoaforge-analytics-test', '1'))
  await visit(page, 'components/?q=secret')
  await page.locator('.consent').waitFor()
  await page.waitForTimeout(1200)
  assert.equal(loaded, 0)
  await page.click('[data-do=analytics-yes]')
  const views = () => page.evaluate(() => ((window as { dataLayer?: IArguments[] }).dataLayer ?? []).map((v) => [...v]).filter((v) => v[1] === 'page_view').map((v) => v[2].page_location as string))
  const counted = (n: number) => page.waitForFunction((n) => ((window as { dataLayer?: IArguments[] }).dataLayer ?? []).filter((v) => v[1] === 'page_view').length === n, n)
  await counted(1)
  assert.equal(loaded, 1)
  // Outside the moment of a view, the script of Google is switched off.
  assert.equal(await page.evaluate(() => (window as unknown as Record<string, boolean>)['ga-disable-G-XP6G5V1KFZ']), true)
  await page.click('nav.wide >> text=Icons')
  await counted(2)
  await page.fill('main input[type=search]', 'private')
  await page.waitForURL(/q=private/)
  await page.waitForTimeout(800)
  assert.deepEqual(await views(), [ADDRESS + 'components/', ADDRESS + 'icons/'])
  assert(!(await page.evaluate(() => JSON.stringify([...(window as unknown as { dataLayer: IArguments[] }).dataLayer].map((v) => [...v])))).match(/secret|private/))
  // Pages that a link from an email opens are left out.
  await visit(page, 'reset-password/?oobCode=code')
  await page.waitForTimeout(1200)
  assert.deepEqual(await views(), [])
  // A guest changes the answer here, because the settings need an account.
  await visit(page, 'privacy/')
  await counted(1)
  await page.evaluate(() => (document.cookie = '_ga=1; path=/KhoaForge/'))
  await page.locator('[name=analytics]').uncheck({ force: true })
  assert(!(await page.evaluate(() => document.cookie)).includes('_ga'))
  loaded = 0
  await visit(page, '')
  await page.waitForTimeout(1200)
  assert.deepEqual([loaded, await page.locator('.consent').count()], [0, 0])
})

test('badges: search, pages and copy', async (open) => {
  const page = await open({}, 'badges/')
  await page.waitForFunction(() => /\d/.test(document.querySelector('#badge-count')!.textContent!))
  const first = await page.textContent('#badges button')
  await page.locator('main .chip', { hasText: 'Sau' }).click()
  await page.waitForFunction((old) => document.querySelector('#badges button')?.textContent !== old, first)
  await page.fill('main input[type=search]', 'typescript')
  await page.waitForFunction(() => document.querySelectorAll('#badges button').length < 5)
  await page.click('#badges button')
  assert.match(await clipboard(page), /^!\[TypeScript\]\(https:\/\/img\.shields\.io\/badge\//)
})

test('menus: order, Docs, the start page and a phone', async (open) => {
  const page = await open()
  const names = ['Templates', 'Components', 'Themes', 'Icons', 'Badges', 'Generator', 'Docs']
  assert.deepEqual(await page.locator('nav.wide > *').allTextContents(), names)
  await page.click('nav.wide >> text=Docs')
  await page.waitForURL(ADDRESS + 'docs/')
  assert.equal(await page.locator('nav.wide [aria-current=page]').textContent(), 'Docs')
  // The old address keeps its search.
  await page.goto(ADDRESS + 'help/?q=icon')
  await page.waitForURL(ADDRESS + 'docs/?q=icon')
  // The page reads its address once it runs.
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>('main input[type=search]')?.value === 'icon')
  await visit(page, '')
  await page.click('.hero .pill-main')
  await page.waitForURL(ADDRESS + 'templates/')
  const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await phone.focus('[data-do=menu]')
  await phone.keyboard.press('Enter')
  await phone.waitForFunction(() => document.activeElement?.closest('#menu'))
  await phone.keyboard.press('Escape')
  await phone.waitForSelector('#menu', { state: 'hidden' })
  assert.equal(await phone.evaluate(() => (document.activeElement as HTMLElement).dataset.do), 'menu')
  await phone.click('[data-do=menu]')
  await phone.click('#menu a[href="/KhoaForge/templates/"]')
  await phone.waitForURL(ADDRESS + 'templates/')
  await phone.waitForSelector('#menu', { state: 'hidden' })
})

test('the menu of a select and the color dialog', async (open) => {
  const page = await open({}, 'components/')
  await page.locator('#filters button.select').first().click()
  await page.waitForSelector('#options[open]')
  await page.keyboard.type('pri')
  await page.keyboard.press('Enter')
  await page.waitForURL(/components\/pricing\/$/)
  assert.match((await page.evaluate(() => document.activeElement!.getAttribute('aria-label')))!, /Pricing/)
  await visit(page, 'icons/')
  await page.click('main input[type=color]')
  await page.waitForSelector('#colors[open]')
  await page.getByLabel('HEX').fill('#12ab34')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#colors', { state: 'hidden' })
  assert.equal(await page.inputValue('main input[type=color]'), '#12ab34')
  assert.equal(await page.evaluate(() => document.querySelector<HTMLElement>('#symbols')!.style.getPropertyValue('--icon-color')), '#12ab34')
})

test('docs: search and topics', async (open) => {
  const page = await open({}, 'docs/')
  await page.fill('main input[type=search]', 'sao lưu')
  await page.waitForSelector('#basics', { state: 'hidden' })
  assert((await page.locator('main .topic').count()) > 0)
  await page.fill('main input[type=search]', 'zzzzzz')
  await page.waitForSelector('#nothing')
})

test('a visited site works offline', async (open) => {
  const page = await open()
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The first visit fills the cache before the worker becomes active.
  await page.goto(ADDRESS + 'components/')
  await goOffline(page)
  await page.goto(ADDRESS + 'icons/')
  assert.equal(await page.textContent('#icon-count'), '500 icon')
  assert.equal(await page.locator('[data-symbol]').count(), 60)
  await page.click('nav.wide a[href="/KhoaForge/themes/"]')
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent?.includes('Theme'))
})

test('no page is wider than the screen, and every control has a name', async (open) => {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {
    const page = await open({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800, reducedMotion: 'reduce' })
    for (const address of PAGES) {
      await page.goto(ADDRESS + address)
      const wide = await page.evaluate(() => [...document.querySelectorAll('main *, header *, footer *')].filter((e) => !e.closest('.stage, .canvas, pre, [hidden], #lamp, #matrix') && e.getBoundingClientRect().right > innerWidth + 1 && document.documentElement.scrollWidth > innerWidth).map((e) => e.outerHTML.slice(0, 90)))
      assert.deepEqual(wide, [], `${address} at ${width}`)
      const nameless = await page.evaluate(() =>
        [...document.querySelectorAll('a, button, input, select, textarea, iframe')]
          .filter((e) => !e.closest('[inert], [aria-hidden=true], [hidden]'))
          .filter((e) => !(e.getAttribute('aria-label') || (e as HTMLElement).title || e.textContent?.trim() || e.querySelector('img')?.alt || [...((e as HTMLInputElement).labels ?? [])].some((l) => l.textContent?.trim() || l.getAttribute('aria-label'))))
          .map((e) => e.outerHTML.slice(0, 120)))
      assert.deepEqual(nameless, [], address)
    }
    await page.context().close()
  }
})
test('a design as code for one framework, as files and as a command', async (open) => {
  const page = await open({}, 'component/sky-toggle/')
  for (const [framework, name] of [['react-vite', 'SkyToggle.tsx'], ['vue-vite', 'SkyToggle.vue'], ['angular', 'SkyToggle.ts'], ['flutter-web', 'library_item.dart']]) {
    await page.click(`[data-do=framework-${framework}]`)
    await page.locator('#framework-code [data-file]').filter({ hasText: new RegExp(`^${name.replace('.', '\\.')}$`) }).waitFor()
    assert.equal(await page.locator('[data-do=copy-command]').count(), framework === 'react-vite' ? 1 : 0)
  }
  await page.click('[data-do=framework-react-vite]')
  await page.click('[data-do=copy-command]')
  const command = await page.evaluate(() => navigator.clipboard.readText())
  const path = /^npx shadcn@latest add https:\/\/khoskill\.pages\.dev\/(r\/sky-toggle\.json)$/.exec(command)?.[1]
  assert(path, command)
  const entry = await (await page.request.get(ADDRESS + path)).json()
  assert.equal(entry.name, 'sky-toggle')
  assert.equal((await page.request.get(ADDRESS + 'r/base.json')).status(), 200)
  await page.setViewportSize({ width: 390, height: 800 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await page.click('[data-do=framework-none]')
  await page.waitForSelector('[data-do=tab-CSS]')
})
