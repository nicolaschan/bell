/* global describe, it */

const assert = require('assert')
const m = require('mithril')
const { exportSchedule, parseSchedule } = require('../src/ScheduleBackup')
const ScheduleTransfer = require('../src/ui/ScheduleTransfer')

describe('Schedule backup', function () {
  const course = {
    name: 'Music & 日本語',
    sections: [['Monday', [8, 5], [9, 0]], ['Friday', [23, 30], [24, 0]]]
  }
  const values = {
    courses: { oldId: Object.assign({ extra: 'private' }, course) },
    id: 'private',
    secrets: ['private'],
    title_period: false,
    play_sound: true,
    theme: 'Default - Light'
  }
  const cookies = { get: key => values[key] }

  it('transfers only class names and sections by default', function () {
    const data = exportSchedule(cookies, false)
    assert.deepStrictEqual(JSON.parse(data), { version: 1, courses: [course] })
    const backup = parseSchedule(data)
    assert.deepStrictEqual(Object.values(backup.courses), [course])
    assert.strictEqual(backup.courses.oldId, undefined)
    assert.deepStrictEqual(backup.settings, {})
  })

  it('only transfers supported settings when requested', function () {
    const data = JSON.parse(exportSchedule(cookies, true))
    assert.strictEqual(JSON.stringify(data).includes('private'), false)
    data.settings.id = 'another device'
    data.settings.source = 'another school'
    assert.deepStrictEqual(parseSchedule(JSON.stringify(data)).settings, {
      title_period: false, play_sound: true, theme: 'Default - Light'
    })
  })

  it('transfers the displayed theme even when no theme has been saved', function () {
    const defaults = { get: (key, fallback) => key === 'courses' ? values.courses : fallback }
    const backup = parseSchedule(exportSchedule(defaults, true))
    assert.deepStrictEqual(backup.settings, {
      title_period: true, play_sound: false, theme: 'Default - Light'
    })
  })

  it('rejects invalid or empty backups and unsupported versions', function () {
    for (const data of ['not JSON', 'null', '{}', '{"version":1,"courses":[]}',
      JSON.stringify({ version: 2, courses: [course] })]) {
      assert.throws(() => parseSchedule(data))
    }
  })

  it('rejects the entire backup if any class or setting is invalid', function () {
    const data = { version: 1, courses: [course] }
    for (const section of [null, [], ['Never', [8, 0], [9, 0]], ['Monday', [8, 60], [9, 0]],
      ['Monday', ['8', 0], [9, 0]], ['Monday', [8, 0], [24, 1]]]) {
      const courses = [course, { name: 'Invalid', sections: [section] }]
      assert.throws(() => parseSchedule(JSON.stringify({ version: 1, courses })))
    }
    data.settings = { title_period: 'false', play_sound: true }
    assert.throws(() => parseSchedule(JSON.stringify(data)))
  })

  it('keeps the backup until the user confirms and all writes finish', async function () {
    const root = document.createElement('div')
    const pending = []
    const cookieManager = {
      get: cookies.get,
      set: () => new Promise(resolve => pending.push(resolve))
    }
    const render = () => m.render(root, m(ScheduleTransfer, { cookieManager }))
    render()
    const text = root.querySelector('textarea')
    text.value = exportSchedule(cookies, true)
    text.dispatchEvent(new window.Event('input'))
    render()
    const button = root.querySelectorAll('button')[1]
    const confirm = window.confirm
    try {
      window.confirm = () => false
      button.click()
      assert.strictEqual(pending.length, 0)
      window.confirm = () => true
      button.click()
      render()
      assert(text.value)
      assert(button.disabled)
      assert.strictEqual(pending.length, 4)
      const last = pending.pop()
      pending.forEach(resolve => resolve())
      await new Promise(resolve => setTimeout(resolve, 0))
      render()
      assert(text.value)
      last()
      await new Promise(resolve => setTimeout(resolve, 0))
      render()
      assert.strictEqual(text.value, '')
    } finally {
      window.confirm = confirm
    }
  })
})
