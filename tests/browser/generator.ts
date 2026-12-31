// The Generator page.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import type { Page } from 'playwright'
import { COMPONENT_IDS, ICON_IDS, TEMPLATE_IDS } from '../../src/generator/catalog/library.ts'
import { renderPreview } from '../../src/generator/core/generate.ts'
import { defaultConfig } from '../../src/generator/core/validate.ts'
import { active, ADDRESS, archive, goOffline, test as register, type Open, unzip, visit } from './harness.ts'

// Opens the Generator unless a test names another address.
const test = (name: string, run: (open: Open) => Promise<unknown>) =>
  register('Generator: ' + name, (open) =>
    run(async (options, path = 'generator/') => {
      const page = await open({ accounts: false, ...options }, path)
      if (path.startsWith('generator')) await page.waitForSelector('#g-bar [data-g=zip]')
      return page
    }),
  )
const textOf = async (page: Page, selector: string) => (await page.textContent(selector)) ?? ''
const checkNames = (files: Record<string, string> | null, check: (names: string[]) => void) => files && check(Object.keys(files))
const pick = async (page: Page, name: string, value: string) => {
  const input = page.locator(`[name="${name}"][value="${value}"]`)
  await input.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await input.check({ force: true })
}
const ready = (page: Page) => page.waitForFunction(() => /\d/.test(document.querySelector('#g-bar [role=status]')!.textContent))
// Settles after the 200 ms delay between a change and the new files.
const settle = async (page: Page) => {
  await page.waitForTimeout(350)
  await ready(page)
}
const shown = (page: Page) => page.frameLocator('.g-stage iframe').last()
// Chrome sends a click to the frame that it last drew at that place. A busy computer can be more than
// a second behind, and the page around the preview would get the click instead.
const drawn = async (page: Page) => {
  const frames = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  await page.evaluate(frames)
  await shown(page).locator('html').evaluate(frames)
  await page.evaluate(frames)
}

test('navigation, title, back and forward', async (open) => {
  const page = await open({}, 'icons/')
  await page.click('nav.wide a[href="/KhoaForge/generator/"]')
  await page.waitForSelector('#g-bar [data-g=zip]')
  assert.equal(await page.title(), 'KhoSkill Generator – Project Starter Generator')
  assert.equal(await page.getAttribute('nav.wide a[href="/KhoaForge/generator/"]', 'aria-current'), 'page')
  // The thumbnails have headings of their own, which stay inside them.
  assert.equal(await page.evaluate(() => document.querySelectorAll('main h1').length), 1)
  await page.goBack()
  await page.waitForFunction(() => document.title.startsWith('Icons'))
  assert.equal(await page.locator('.g-bar').count(), 0)
  await page.goForward()
  await page.waitForSelector('#g-bar [data-g=zip]')
})

test('the page for search engines opens the Generator, and a visited site works offline', async (open) => {
  const page = await open()
  assert((await page.getAttribute('meta[name=description]', 'content'))!.startsWith('Generate customized'))
  await page.goto(ADDRESS + 'generator.html?framework=vue-vite&name=from-search')
  await page.waitForSelector('#g-bar [data-g=zip]')
  assert.equal(await page.inputValue('[name=name]'), 'from-search')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.goto(ADDRESS)
  await goOffline(page)
  // A framework that was not opened before: its files come from the offline copy.
  await page.goto(ADDRESS + 'generator/#framework=astro')
  await page.reload()
  await page.waitForSelector('#g-bar [data-g=zip]')
  await settle(page)
  assert.equal(await page.locator('#g-bar .g-bad').count(), 0)
  await page.click('#g-tab-source')
  await page.waitForSelector('#g-file code')
})

test('name, framework, language, source, copy and ZIP', async (open) => {
  const page = await open()
  await page.fill('[name=name]', 'Dự Án Đẹp')
  await page.click('[data-g=slug]')
  assert.equal(await page.inputValue('[name=name]'), 'du-an-dep')
  await pick(page, 'framework', 'vue-vite')
  await pick(page, 'language', 'javascript')
  await settle(page)
  await page.click('#g-tab-source')
  await page.click('[data-id="src/templates/saas-landing/SaasLanding.vue"]')
  assert.equal(await page.getAttribute('[data-id="src/templates"]', 'aria-expanded'), 'true')
  await page.click('[data-g=copy-file]')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  assert.match(copied, /^<script setup>/)
  // The folder stays open and the file stays selected after another change.
  await page.fill('main [name=description]', 'Mô tả <img src=x onerror=alert(1)>')
  await settle(page)
  assert.equal(await page.getAttribute('[data-id="src/templates/saas-landing/SaasLanding.vue"]', 'aria-current'), 'true')
  await page.click('[data-g=folder][data-id="src/config"]')
  await page.click('[data-id="src/config/project.js"]')
  assert.match(await textOf(page, '#g-file code >> nth=1'), /onerror/)
  assert.equal(await page.locator('#g-file img').count(), 0)
  const file = await archive(page, '[data-g=zip]')
  assert.equal(file.name, 'du-an-dep.zip')
  const files = unzip(file.path)
  if (files) {
    assert(Object.keys(files).every((path) => path.startsWith('du-an-dep/')))
    assert.equal(files['du-an-dep/src/templates/saas-landing/SaasLanding.vue'].replace(/\r/g, ''), copied.replace(/\r/g, ''))
    const listed = Number((await textOf(page, '#g-bar [role=status]')).match(/\d+/)![0])
    assert.equal(Object.keys(files).length, listed)
  }
})

test('typing Vietnamese keeps the field and the cursor', async (open) => {
  const page = await open()
  await page.click('main [name=description]')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Ứng dụng của tôi', { delay: 15 })
  assert.equal(await page.inputValue('main [name=description]'), 'Ứng dụng của tôi')
})

test('one of 80 templates, with search and a preview dialog', async (open) => {
  const page = await open()
  assert.equal(await page.locator('[name=templateId]').count(), 80)
  await pick(page, 'templateId', 'field-notes')
  await pick(page, 'templateId', 'atlas-admin')
  assert.equal(await page.locator('[name=templateId]:checked').count(), 1)
  await shown(page).locator('.kf-atlas-admin').waitFor()
  await page.fill('[name="find.template"]', 'margin docs')
  await page.click('#g-list-template [data-g=look][data-id=margin-docs]')
  await page.frameLocator('#modal iframe').locator('.kf-margin-docs').waitFor()
  await page.click('[data-g=use]')
  assert.equal(await page.locator('[name=templateId]:checked').inputValue(), 'margin-docs')
  await page.waitForSelector('[data-thumb=margin-docs] kf-body')
  await page.fill('[name="find.template"]', 'zzzz')
  await page.waitForSelector('#g-list-template .g-none')
})

test('pages: add, name, address, menu, move and delete', async (open) => {
  const page = await open()
  const chips = () => page.locator('#g-pages [data-g=page]').allInnerTexts()
  assert.equal(await page.locator('[name="page.path"]').count(), 0, 'the home page has no path')
  assert.equal(await shown(page).locator('.site-nav').count(), 0)
  await page.click('[data-g=add-page]')
  await page.waitForFunction(() => (document.activeElement as HTMLInputElement).name === 'page.name')
  await page.keyboard.type('Bảng giá', { delay: 10 })
  assert.equal(await page.inputValue('[name="page.path"]'), 'bang-gia')
  await pick(page, 'templateId', 'boarding-pass')
  await shown(page).locator('.kf-boarding-pass').waitFor()
  // The menu of the preview works, in both directions.
  await page.locator('#g-pages').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await drawn(page)
  // Playwright does not know that the frame is drawn smaller, so the place is worked out here.
  const link = await shown(page).locator('.site-nav a', { hasText: 'Home' }).evaluate((e) => ({ x: e.getBoundingClientRect().x + 10, y: e.getBoundingClientRect().y + 10, width: innerWidth }))
  const stage = await page.locator('.g-stage iframe').last().evaluate((e) => ({ x: e.getBoundingClientRect().x, y: e.getBoundingClientRect().y, width: e.getBoundingClientRect().width }))
  const scale = stage.width / link.width
  await page.mouse.click(stage.x + link.x * scale, stage.y + link.y * scale)
  await shown(page).locator('.kf-saas-landing').waitFor()
  assert.equal(await page.getAttribute('#g-pages [data-id="0"]', 'aria-pressed'), 'true')
  await page.click('#g-pages [data-id="1"]')
  await shown(page).locator('.kf-boarding-pass').waitFor()
  assert.equal(await page.locator('[name=page]:checked').inputValue(), '1')

  await page.fill('[name="page.path"]', 'Thư Viện')
  await page.click('[data-g=page-slug]')
  assert.equal(await page.inputValue('[name="page.path"]'), 'thu-vien')
  await page.fill('[name="page.path"]', 'library')
  assert.match(await textOf(page, '#g-error-pages'), /library/)
  // The download leads to the wrong field, also from another page.
  await page.click('#g-pages [data-id="0"]')
  await page.click('[data-g=zip]')
  assert.equal((await active(page)).name, 'page.path')
  await page.fill('[name="page.path"]', 'gia')

  await page.click('[data-g=add-page]')
  await page.fill('[name="page.name"]', 'Blog')
  await page.click('[data-g=page-earlier]')
  assert.match((await chips()).join(), /Home.*Blog.*Bảng giá/s)
  await settle(page)
  const file = await archive(page, '[data-g=zip]')
  const files = unzip(file.path)
  if (files) {
    const routes = files['my-awesome-app/src/App.tsx']
    assert(/path="blog"/.test(routes) && /path="gia"/.test(routes))
    assert('react-router' in JSON.parse(files['my-awesome-app/package.json']).dependencies)
  }
  await page.click('[data-g=remove-page]')
  await page.click('#ask [value=yes]')
  await page.waitForSelector('#ask', { state: 'hidden' })
  assert.doesNotMatch((await chips()).join(), /Blog/)
})

test('a page made of components: pick, drag, buttons, dialog and ZIP', async (open) => {
  const page = await open()
  const order = () => page.locator('.g-blocks li').evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.block))
  await pick(page, 'design', 'blocks')
  await page.waitForSelector('#g-builder .g-empty')
  assert.equal(await page.locator('[name=blocks]').count(), 150)
  assert.equal(await page.locator('#g-bar .g-bad').count(), 1)
  for (const id of ['mega-navbar', 'pro-pricing', 'faq-stack', 'studio-footer']) await pick(page, 'blocks', id)
  await shown(page).locator('.page-blocks .kf-studio-footer').waitFor({ state: 'attached' })
  assert.equal(await page.locator('[name=selectedComponents]:checked').count(), 0)

  // The first row goes below the third one.
  await page.locator('.g-blocks').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const box = async (n: number) => (await page.locator('.g-blocks li').nth(n).boundingBox())!
  const [first, third] = [await box(0), await box(2)]
  await page.mouse.move(first.x + 20, first.y + 20)
  await page.mouse.down()
  await page.mouse.move(first.x + 20, third.y + 30, { steps: 8 })
  await page.mouse.up()
  assert.deepEqual(await order(), ['pro-pricing', 'faq-stack', 'mega-navbar', 'studio-footer'])
  await page.click('[data-block=mega-navbar] [data-g=block-up]')
  await page.keyboard.press('Enter')
  assert.deepEqual(await order(), ['mega-navbar', 'pro-pricing', 'faq-stack', 'studio-footer'])
  await page.click('[data-block=faq-stack] [data-g=block-remove]')
  await page.waitForFunction(() => document.querySelectorAll('.g-stage iframe').length === 1)

  // The dialog adds to the page, not to the library.
  await page.fill('[name="find.blocks"]', 'holo')
  await page.click('#g-list-blocks [data-g=look][data-id=holo-card]')
  await page.click('[data-g=use]')
  assert.deepEqual(await order(), ['mega-navbar', 'pro-pricing', 'studio-footer', 'holo-card'])
  await settle(page)
  const file = await archive(page, '[data-g=zip]')
  const files = unzip(file.path)
  if (files) assert.match(files['my-awesome-app/src/views/HomeView.tsx'], /<MegaNavbar \/>\s+<ProPricing \/>\s+<StudioFooter \/>\s+<HoloCard \/>/)
  // The other design is one click away, and nothing gets lost.
  await pick(page, 'design', 'template')
  assert.equal(await page.locator('[name=templateId]:checked').inputValue(), 'saas-landing')
  await pick(page, 'design', 'blocks')
  assert.equal((await order()).length, 4)
})

test('own theme: colours, corners, font, contrast, ZIP, link and delete', async (open) => {
  const page = await open()
  await shown(page).locator('.kf-saas-landing').waitFor()
  await page.click('[data-g=new-theme]')
  await page.fill('[name="theme.name"]', 'Biển Đêm')
  await shown(page).locator('html[data-theme=custom-1] .theme-switcher').waitFor()
  await page.waitForTimeout(500)
  await page.evaluate(() => (document.querySelector<HTMLElement>('.g-stage iframe')!.dataset.mark = '1'))
  const color = async (name: string, value: string) => {
    await page.click(`[name="theme.${name}"]`)
    await page.fill('#colors input >> nth=1', value)
    await page.keyboard.press('Enter')
    await page.waitForSelector('#colors', { state: 'hidden' })
  }
  assert.match(await textOf(page, '.g-contrast'), /dễ đọc/)
  await color('canvas', '#102030')
  await color('text', '#203040')
  assert.match(await textOf(page, '.g-contrast'), /Chữ chính trên Nền trang/)
  await pick(page, 'theme.radius', '0')
  await page.selectOption('[name="theme.font"]', 'mono')
  const seen = () => shown(page).locator('.kf-saas-landing').evaluate((e) => [getComputedStyle(document.documentElement).getPropertyValue('--canvas'), getComputedStyle(document.documentElement).getPropertyValue('--roundness'), getComputedStyle(e).fontFamily])
  await page.waitForTimeout(200)
  const [canvas, roundness, font] = await seen()
  assert(canvas.trim() === '#102030' && roundness.trim() === '0' && font.includes('Cascadia'), [canvas, roundness, font].join())
  assert.equal(await page.locator('.g-stage iframe[data-mark]').count(), 1, 'the frame was not reloaded')
  await page.click('[data-g=fix-colors]')
  assert.match(await textOf(page, '.g-contrast'), /dễ đọc/)
  await page.click('[data-g=default-theme][data-id=custom-1]')
  await settle(page)
  const files = unzip((await archive(page, '[data-g=zip]')).path)
  if (files) {
    assert.match(files['my-awesome-app/src/themes/themes.css'], /^:root,\r?\n\[data-theme='custom-1'\][^}]*--canvas: #102030[^}]*--roundness: 0;/)
    assert(files['my-awesome-app/src/themes/theme-config.ts'].includes('Biển Đêm'))
  }
  await page.click('[data-g=share]')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  const other = await open({}, link.slice(ADDRESS.length))
  assert(await other.isChecked('[name=themeIds][value=custom-1]'))
  await page.click('[data-g=remove-theme][data-id=custom-1]')
  await page.click('#ask [value=yes]')
  await page.waitForSelector('#ask', { state: 'hidden' })
  assert.equal(await page.locator('[value=custom-1]').count(), 0)
  assert.equal(await page.locator('#g-bar .g-bad').count(), 0)
})

test('components: search, select all, clear, library page and ZIP', async (open) => {
  const page = await open()
  const count = () => textOf(page, '#g-bulk-component [role=status]')
  assert.equal(await page.locator('[name=selectedComponents]').count(), 150)
  assert(await page.isHidden('[name=page][value=library]'))
  await page.selectOption('[name="group.component"]', 'Pricing')
  const found = await page.locator('[name=selectedComponents]').count()
  assert(found > 1 && found < 20)
  await page.click('[data-g=all][data-id=component]')
  assert.match(await count(), new RegExp(`${found} trên 150`))
  await page.selectOption('[name="group.component"]', '')
  assert.equal(await page.locator('[name=selectedComponents]:checked').count(), found)
  await page.check('[name="only.component"]')
  assert.equal(await page.locator('[name=selectedComponents]').count(), found)
  await page.uncheck('[name="only.component"]')
  await pick(page, 'selectedComponents', 'holo-card')
  await pick(page, 'page', 'library')
  await shown(page).locator('.kf-holo-card').waitFor()
  await page.click('[data-g=all][data-id=component]')
  assert.match(await count(), /150 trên 150/)
  await settle(page)
  const file = await archive(page, '[data-g=zip]')
  checkNames(unzip(file.path), (names) => assert.equal(names.filter((x) => /src\/components\/(?!ui\/)[^/]+\/[^/]+\.tsx$/.test(x)).length, 150))
  await page.click('[data-g=none][data-id=component]')
  assert.match(await count(), /0 trên 150/)
  assert.equal(await page.locator('[name=selectedComponents]:checked').count(), 0)
})

test('themes: select all, switcher, preview without reload and default', async (open) => {
  const page = await open()
  await shown(page).locator('.kf-saas-landing').waitFor()
  assert.equal(await shown(page).locator('.theme-switcher').count(), 0)
  await pick(page, 'themeIds', 'light')
  await pick(page, 'themeIds', 'rose')
  await shown(page).locator('.theme-switcher').waitFor()
  await page.waitForTimeout(500)
  await page.evaluate(() => (document.querySelector<HTMLElement>('.g-stage iframe')!.dataset.mark = '1'))
  await page.click('.g-theme [data-g=look-theme][data-id=ocean]')
  await shown(page).locator('html[data-theme=ocean]').waitFor()
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.g-stage iframe[data-mark]').count(), 1, 'the frame was not reloaded')
  assert.match(await textOf(page, '#g-preview-bar'), /Ocean/)
  await page.click('[data-g=default-theme][data-id=rose]')
  // The switcher inside the preview updates the page outside.
  await shown(page).locator('.theme-switcher').waitFor()
  await page.waitForTimeout(600)
  await shown(page).locator('.theme-switcher select').selectOption('light')
  await page.waitForFunction(() => /Light/.test(document.querySelector('#g-preview-bar [role=status]')!.textContent))
  await page.click('[data-g=all][data-id=theme]')
  assert.equal(await page.locator('[name=themeIds]:checked').count(), 30)
  await page.click('[data-g=none][data-id=theme]')
  assert.equal(await page.locator('[name=themeIds]:checked').inputValue(), 'rose')
  await page.click('.g-theme label:has([value=rose])')
  assert.equal(await page.locator('[name=themeIds]:checked').count(), 1, 'the last theme stays')
  await pick(page, 'templateId', 'zen-ryokan')
  assert.match(await textOf(page, '#g-theme'), /bảng màu riêng/)
})

test('icons: search, select all, clear, single SVG, ZIP and project', async (open) => {
  const page = await open()
  assert.equal(await page.locator('#g-icon-grid [data-id]').count(), 500)
  assert(await page.isDisabled('[data-g=get-icons]'))
  await page.fill('[name=iconQuery]', 'zzzz')
  assert.equal(await page.locator('#g-icon-grid [data-id]').count(), 0)
  await page.fill('[name=iconQuery]', 'home')
  await page.click('#g-icon-grid [data-id=home]')
  const single = await archive(page, '[data-g=get-icons]')
  assert.equal(single.name, 'home.svg')
  assert.match(readFileSync(single.path, 'utf8'), /^<svg /)
  await page.fill('[name=iconQuery]', 'arrow')
  const found = await page.locator('#g-icon-grid [data-id]').count()
  await page.click('[data-g=all][data-id=icon]')
  const several = await archive(page, '[data-g=get-icons]')
  checkNames(unzip(several.path), (names) => assert.equal(names.filter((x) => x.endsWith('.svg')).length, found + 1))
  await page.fill('[name=iconQuery]', '')
  await page.click('[data-g=all][data-id=icon]')
  assert.match(await textOf(page, '#g-bulk-icon'), /500 trên 500/)
  assert(await page.isDisabled('#g-bulk-icon [data-g=all]') === false)
  await page.click('[data-g=none][data-id=icon]')
  assert.equal(await page.locator('#g-icon-grid [aria-pressed=true]').count(), 0)
  await page.click('#g-icon-grid [data-id=home]')
  await settle(page)
  const project = await archive(page, '[data-g=zip]')
  const files = unzip(project.path)
  if (files) {
    const source = files['my-awesome-app/src/components/ui/icons.ts']
    assert(/home/.test(source) && !/search/.test(source))
  }
})

test('badges: options, select all, preview and ZIP', async (open) => {
  const page = await open()
  assert(await page.isDisabled('[data-g=get-badges]'))
  await pick(page, 'selectedBadges', 'success')
  await page.click('[name="badge.success.text"]')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Đã xong')
  assert.equal(await page.inputValue('[name="badge.success.text"]'), 'Đã xong')
  await pick(page, 'page', 'library')
  await shown(page).locator('.badge', { hasText: 'Đã xong' }).first().waitFor()
  await page.click('[data-g=all][data-id=badge]')
  assert.equal(await page.locator('[name=selectedBadges]:checked').count(), 12)
  const file = await archive(page, '[data-g=get-badges]')
  const files = unzip(file.path)
  if (files) {
    assert('my-awesome-app-badges/Badge.tsx' in files && files['my-awesome-app-badges/example.html'].includes('Đã xong'))
  }
  await page.click('[data-g=none][data-id=badge]')
  assert.equal(await page.locator('[name=selectedBadges]:checked').count(), 0)
})

test('all 12 frameworks, and the ones without npm hide what they do not use', async (open) => {
  const page = await open()
  assert.equal(await page.locator('[name=framework]').count(), 12)
  for (const id of ['angular', 'nuxt', 'sveltekit', 'astro', 'blazor', 'vaadin', 'flutter-web', 'html', 'nextjs', 'svelte-vite', 'vue-vite']) {
    await pick(page, 'framework', id)
    await settle(page)
    assert.equal(await page.locator('#g-bar .g-bad').count(), 0, id)
    const npm = !['blazor', 'vaadin', 'flutter-web', 'html'].includes(id)
    assert.equal((await page.locator('[name=packageManager]').count()) > 0, npm, id)
    await page.click('#g-tab-source')
    assert((await textOf(page, '#g-file code >> nth=1')).length > 20, id)
  }
})

test('the confirm dialog: cancel, Escape, backdrop, keyboard and focus', async (open) => {
  const page = await open()
  const native: string[] = []
  page.on('dialog', (d) => {
    native.push(d.message())
    void d.dismiss()
  })
  await page.fill('[name=name]', 'keep-me')
  const askReset = async () => {
    await page.click('[data-g=reset]')
    await page.waitForSelector('#ask[open]')
  }
  const kept = async () => {
    await page.waitForSelector('#ask', { state: 'hidden' })
    assert.equal(await page.inputValue('[name=name]'), 'keep-me')
  }
  await askReset()
  assert.equal(await page.getAttribute('#ask', 'role'), 'alertdialog')
  assert.equal((await active(page)).text, 'Hủy')
  await page.keyboard.press('Enter')
  await kept()
  assert.equal((await active(page)).g, 'reset')
  await askReset()
  await page.keyboard.press('Escape')
  await kept()
  await askReset()
  await page.mouse.click(5, 5)
  await kept()
  await askReset()
  await page.click('#ask [value=yes]')
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>('[name=name]')!.value === 'my-awesome-app')
  // The other places that ask use the same dialog.
  await visit(page, 'profile/')
  await page.click('[data-do=restore]')
  await page.click('#ask [value=yes]')
  await page.waitForSelector('#ask', { state: 'hidden' })
  assert.deepEqual(native, [])
})

test('dependencies: search, keyboard, conflict, remove', async (open) => {
  const page = await open()
  await page.click('[data-g=deps]')
  await page.waitForSelector('#modal[open]')
  assert.equal((await active(page)).name, 'depQuery')
  await page.keyboard.type('store')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await page.waitForSelector('#modal .g-conflict')
  await page.click('#modal [data-g=fix] >> nth=0')
  assert.equal(await page.locator('#modal .g-conflict').count(), 0)
  await page.fill('[name=depQuery]', 'khong-co')
  await page.waitForSelector('#modal .g-none')
  // The first Escape clears the search field, the second closes the dialog.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#modal', { state: 'hidden' })
  assert.equal(await page.locator('.g-deps li').count(), 1)
  await page.click('.g-packages summary')
  assert.match(await textOf(page, '.g-packages'), /react-dom/)
  await page.click('[data-g=drop]')
  assert.equal(await page.locator('.g-deps li').count(), 0)
})

test('errors stop the download and lead to the field', async (open) => {
  const page = await open()
  await page.fill('[name=name]', '')
  await page.click('[data-g=zip]')
  assert.equal((await active(page)).name, 'name')
  assert.equal(await page.getAttribute('[name=name]', 'aria-invalid'), 'true')
})

test('share, reload, reset and broken links', async (open) => {
  const page = await open()
  await page.click('[data-g=preset][data-id=dashboard]')
  await page.fill('[name=name]', 'shared-app')
  await settle(page)
  await page.click('[data-g=share]')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  const stored = () => JSON.parse(localStorage.getItem('khoaforge:generator')!).config
  await page.waitForTimeout(400)
  const mine = await page.evaluate(stored)
  await page.reload()
  await page.waitForSelector('#g-bar [data-g=zip]')
  assert.equal(await page.inputValue('[name=name]'), 'shared-app')

  const other = await open({}, link.slice(ADDRESS.length))
  assert.equal(await other.inputValue('[name=name]'), 'shared-app')
  // It is stored a moment after the last change.
  await other.waitForFunction(() => localStorage.getItem('khoaforge:generator'))
  const theirs = await other.evaluate(stored)
  for (const key of ['framework', 'pages', 'themeIds', 'defaultThemeId', 'selectedComponents', 'selectedIcons', 'selectedBadges', 'deps'])
    assert(isDeepStrictEqual(theirs[key], mine[key]), key)
  // An edit leaves the link behind, so a reload keeps the edit.
  await other.fill('[name=name]', 'edited-app')
  assert.equal(await other.evaluate(() => location.href), ADDRESS + 'generator/')
  await other.waitForTimeout(400)
  await other.reload()
  await other.waitForSelector('#g-bar [data-g=zip]')
  assert.equal(await other.inputValue('[name=name]'), 'edited-app')

  await page.click('[data-g=reset]')
  await page.click('#ask [value=yes]')
  await page.waitForSelector('#ask', { state: 'hidden' })
  assert.equal(await page.inputValue('[name=name]'), 'my-awesome-app')
  const broken = await open({}, 'generator/#framework=react-vite&template=nope&deps=evil&name=%3Cimg%20src=x%3E')
  assert.match(await textOf(broken, '#g-notice'), /template.*evil|evil.*template/)
})

test('every preset downloads', async (open) => {
  const page = await open()
  for (const id of ['site', 'saas', 'dashboard', 'shop', 'blog', 'portfolio']) {
    await page.click(`[data-g=preset][data-id=${id}]`)
    await page.waitForTimeout(500)
    await ready(page)
    assert.equal(await page.locator('#g-bar .g-bad').count(), 0, id)
    assert((await archive(page, '[data-g=zip]')).name.endsWith('.zip'))
  }
})

test('English, stored for the next visit', async (open) => {
  const page = await open()
  await pick(page, 'lang', 'en')
  assert.match(await textOf(page, '#g-h1'), /Project configuration/)
  await page.reload()
  await page.waitForSelector('#g-h1')
  assert.match(await textOf(page, '#g-h1'), /Project configuration/)
})

test('no sideways scrolling, light and dark, from phone to desktop', async (open) => {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1440, 900]]) {
    const page = await open({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 })
    await page.click('#g-icon-grid [data-id] >> nth=0')
    for (const id of ['status', 'custom']) await pick(page, 'selectedBadges', id)
    for (const tab of ['source', 'preview']) {
      await page.click('#g-tab-' + tab)
      const wide = await page.evaluate(() => [...document.querySelectorAll('main *, header *')].filter((e) => !e.closest('.g-stage, .g-thumb, .g-code, .g-tree, [hidden], #lamp') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 90)))
      assert.deepEqual(wide, [], `${width} ${tab}`)
    }
    await page.context().close()
  }
})

test('the preview collapses, and tabs work with the arrow keys', async (open) => {
  const page = await open()
  await page.click('#g-collapse')
  assert.equal(await page.isVisible('#g-preview'), false)
  await page.click('#g-collapse')
  await page.focus('#g-tab-preview')
  await page.keyboard.press('ArrowRight')
  assert.equal((await active(page)).id, 'g-tab-source')
  assert(await page.isVisible('#g-tree'))
})

test('every control has a name', async (open) => {
  const page = await open()
  await page.click('[data-g=preset][data-id=saas]')
  await page.waitForSelector('#g-icon-grid [data-id]')
  await page.click('#g-tab-source')
  await settle(page)
  const nameless = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main select, main iframe')]
      .filter((e) => !e.closest('[inert], [aria-hidden=true]') && !e.matches('[aria-hidden=true]'))
      .filter((e) => !(e.getAttribute('aria-label') || (e as HTMLElement).title || e.textContent?.trim() || [...((e as HTMLInputElement).labels ?? [])].some((l) => l.textContent?.trim())))
      .map((e) => e.outerHTML.slice(0, 100)))
  assert.deepEqual(nameless, [])
})

for (const part of [0, 1, 2, 3])
  test(`templates and the library page fit every width, part ${part + 1} of 4`, async (open) => {
    // Some pages slide in from the side, which is wider than the page for a moment.
    const page = await open({ reducedMotion: 'reduce' })
    const extra = { themeIds: ['light', 'dark'], selectedComponents: COMPONENT_IDS.filter((_, i) => i % 4 === part), selectedIcons: ICON_IDS.slice(0, 40), selectedBadges: ['success', 'count', 'custom'] }
    const draw = (templateId?: string) => renderPreview({ ...defaultConfig('html'), ...extra, ...(templateId && { templateId }) }, { page: templateId ? 0 : 'library' })
    const documents = [['library', await draw()], ...(await Promise.all(TEMPLATE_IDS.filter((_, i) => i % 4 === part).map(async (id) => [id, await draw(id)])))]
    const wide: string[] = []
    for (const [id, html] of documents) {
      // A new document each time, because the policy of the previous one would still apply.
      await page.goto('about:blank')
      await page.setContent(html)
      for (const width of [360, 800, 1280]) {
        await page.setViewportSize({ width, height: 800 })
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (extra > 0) wide.push(`${id} at ${width}: ${extra}`)
      }
    }
    assert.deepEqual(wide, [])
  })


// ----- Content, history and saved projects -----
// Clicks the first text of an element. The preview is scaled, which the clicks of Playwright miss.
async function press(page: Page, selector: string) {
  const frame = page.locator('.g-stage iframe').last()
  // Away from the bar at the lower edge of the window, and once the preview has its final size.
  await frame.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForTimeout(250)
  const [x, y] = await shown(page).locator(selector).first().evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode()
    while (node && !node.nodeValue!.trim()) node = walker.nextNode()
    const range = document.createRange()
    range.selectNodeContents(node ?? element)
    const box = range.getClientRects()[0]
    return [(box.x + box.width / 2) / innerWidth, (box.y + box.height / 2) / innerHeight]
  })
  const box = (await frame.boundingBox())!
  await page.mouse.click(box.x + x * box.width, box.y + y * box.height)
}
// Clicks a text and waits for its field, where writing starts at once.
async function choose(page: Page, selector: string) {
  await press(page, selector)
  await page.waitForFunction(() => document.activeElement?.matches('.g-edit textarea'))
}
const heading = (page: Page, text: string | RegExp) => shown(page).locator('h1').filter({ hasText: text }).waitFor()
const PICTURE = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }

test('edit a text in the preview, take it back and bring it again', async (open) => {
  const page = await open()
  await settle(page)
  await page.click('[data-g=edit]')
  await choose(page, 'h1')
  await page.keyboard.type('Xin chào <b>')
  await heading(page, 'Xin chào ‹b›')
  await page.keyboard.press('Control+z')
  await heading(page, 'Less busywork.')
  await page.keyboard.press('Control+Shift+z')
  await heading(page, 'Xin chào ‹b›')
  await settle(page)
  const file = await archive(page, '[data-g=zip]')
  const files = unzip(file.path)
  if (files) assert(Object.entries(files).some(([path, text]) => path.endsWith('SaasLanding.tsx') && text.includes('Xin chào')))
  // Escape leaves the text first, and then the edit mode.
  await page.focus('.g-edit textarea')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.g-edit-fields', { state: 'detached' })
  await page.click('[data-g=edit-next]')
  await page.waitForSelector('.g-edit-fields')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.g-edit-fields', { state: 'detached' })
  await page.keyboard.press('Escape')
  await page.waitForSelector('.g-edit', { state: 'detached' })
})
test('a button opens another page, and a drawing becomes a picture', async (open) => {
  const page = await open()
  await settle(page)
  await page.click('[data-g=add-page]')
  await settle(page)
  await page.click('[data-g=page][data-id="0"]')
  await settle(page)
  await page.click('[data-g=edit]')
  await press(page, 'button, a')
  await page.selectOption('[name="edit.link"]', 'page:1', { force: true })
  await shown(page).locator('[data-to]').first().waitFor({ state: 'attached' })
  await page.click('[data-g=edit-close]')
  await press(page, '[data-to]')
  await page.waitForFunction(() => document.querySelector('[data-g=page][data-id="1"]')!.getAttribute('aria-pressed') === 'true')
  await page.goto(ADDRESS + 'generator/#template=aurum-watch')
  await page.reload()
  await page.waitForSelector('#g-bar [data-g=zip]')
  await settle(page)
  await page.click('[data-g=edit]')
  for (let i = 0; i < 30 && !(await page.locator('[data-g=edit-picture]').count()); i++) {
    await page.click('[data-g=edit-next]')
    await page.waitForTimeout(60)
  }
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-g=edit-picture]')])
  await chooser.setFiles(PICTURE)
  await page.fill('[name="edit.alt"]', 'A photo')
  await shown(page).locator('[data-picture][aria-label="A photo"]').waitFor({ state: 'attached' })
})
test('two languages, share image and page description', async (open) => {
  const page = await open()
  await page.click('.g-more > summary')
  await pick(page, 'lingual', 'two')
  await pick(page, 'contentLanguage', 'vi')
  await settle(page)
  await page.click('[data-g=edit]')
  await choose(page, 'h1')
  await page.keyboard.type('Bớt việc vặt')
  await heading(page, 'Bớt việc vặt')
  await pick(page, 'contentLanguage', 'en')
  await heading(page, 'Less busywork.')
  await page.click('[data-g=draw-share]')
  await page.waitForSelector('[data-picture=shareImage] img')
  await page.fill('[name=siteUrl]', 'example')
  await page.waitForSelector('#g-error-siteUrl:not([hidden])')
  await page.fill('[name=siteUrl]', 'https://example.com')
  await page.fill('[name="page.description"]', 'Mô tả riêng')
  await settle(page)
  // The link leaves pictures out and says so.
  await page.click('[data-g=share]')
  await page.getByText('Ảnh bạn tải lên không nằm trong liên kết').waitFor()
  await page.reload()
  await page.waitForSelector('[data-picture=shareImage] img', { state: 'attached' })
})
test('saved projects: save, copy, rename, open, export, import and delete', async (open) => {
  const page = await open()
  const rows = page.locator('.g-project-list li')
  await page.fill('[name=name]', 'first')
  await page.click('[data-g=projects]')
  await page.click('[data-g=project-save]')
  await rows.first().waitFor()
  await rows.first().locator('[data-g=project-copy]').click()
  await rows.nth(1).waitFor()
  const copy = rows.filter({ hasText: 'bản sao' })
  await copy.locator('[data-g=project-rename]').click()
  await page.fill('[name="project.title"]', 'Bản hai')
  await page.keyboard.press('Enter')
  const second = rows.filter({ hasText: 'Bản hai' })
  await second.locator('[data-g=project-open]').click()
  await page.waitForSelector('.g-projects', { state: 'detached' })
  await page.fill('[name=name]', 'second')
  await settle(page)
  await page.click('[data-g=projects]')
  const file = await archive(page, '.g-project-list [data-on] [data-g=project-export]')
  assert.equal(file.name, 'ban-hai.khoaforge.json')
  assert.equal(JSON.parse(readFileSync(file.path, 'utf8')).config.name, 'second')
  // The first one is as it was saved.
  await rows.filter({ hasText: 'first' }).locator('[data-g=project-open]').click()
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>('[name=name]')!.value === 'first')
  await page.click('[data-g=projects]')
  await second.locator('[data-g=project-delete]').click()
  await page.click('#ask [value=yes]')
  await second.waitFor({ state: 'detached' })
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-g=project-import]')])
  await chooser.setFiles(file.path)
  await second.waitFor()
  await page.reload()
  await page.waitForSelector('#g-bar [data-g=zip]')
  assert.equal(await page.inputValue('[name=name]'), 'first')
})
