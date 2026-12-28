import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { serve } from '../src/server.mjs'
import { once } from 'node:events'

const server = serve(0)
await once(server,'listening')
const url = 'http://127.0.0.1:' + server.address().port
let browser
try {
  browser = await chromium.launch({args:['--no-sandbox']})
  for (const width of [1366, 390]) {
    const p = await browser.newPage({viewport:{width,height:844}})
    p.setDefaultTimeout(20000)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.goto(url)
    await p.locator('.lot[data-do="lot:1"]').waitFor()
    await p.click('.lot[data-do="lot:2"]')
    assert.equal(await p.getAttribute('.lot[data-do="lot:2"]','aria-pressed'), 'true')
    assert.equal(await p.getAttribute('.lot[data-do="lot:1"]','aria-pressed'), 'false')
    await p.click('[data-do="nav:Event log"]')
    await p.locator('.record[data-do^="entry:"]').first().click()
    const receipt = p.locator('#modal[open]')
    assert.match(await receipt.innerText(), /Gas used/)
    assert.match(await receipt.innerText(), /0x[0-9a-f]{64}/i)
    await receipt.getByText('Show on timeline').click()
    await receipt.waitFor({state:'hidden'})
    await p.locator('#moment').waitFor()
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow at ' + width)
    assert.deepEqual(errors, [])
    console.log('Browser journey passed at ' + width + 'px')
    await p.close()
  }
} finally {
  await browser?.close()
  server.close()
}
