const m = require('mithril')
const { exportSchedule, parseSchedule } = require('../ScheduleBackup')

function showExport (state, cookies) {
  try {
    state.text = exportSchedule(cookies, state.includeSettings)
    state.select = true
    state.message = 'Copy the selected text and keep it private.'
  } catch (e) {
    state.message = 'Check your class times before exporting.'
  }
}

async function loadSchedule (state, cookies) {
  let backup
  try {
    backup = parseSchedule(state.text)
  } catch (e) {
    state.message = 'Invalid schedule. Paste the complete text from Export.'
    return
  }

  const current = Object.keys(cookies.get('courses', {})).length
  const incoming = Object.keys(backup.courses).length
  const settings = Object.keys(backup.settings)
  const warning = settings.length ? ' This will also apply the included display and sound settings.' : ''
  if (!window.confirm(`Replace your current classes (${current}) with the imported classes (${incoming})?${warning}`)) return

  state.saving = true
  state.message = 'Importing…'
  try {
    await Promise.all([
      cookies.set('courses', backup.courses),
      ...settings.map(key => cookies.set(key, backup.settings[key]))
    ])
    state.text = ''
    state.message = 'Schedule imported.'
  } catch (e) {
    state.message = 'Could not save all changes. Keep a copy of your backup.'
  } finally {
    state.saving = false
    m.redraw()
  }
}

module.exports = {
  onupdate: function (vnode) {
    if (vnode.state.select) {
      vnode.dom.querySelector('textarea').select()
      vnode.state.select = false
    }
  },
  view: function (vnode) {
    const state = vnode.state
    const cookies = vnode.attrs.cookieManager
    return m('details.schedule-transfer', [
      m('summary', 'Transfer a private schedule'),
      m('p', 'Export your classes, then paste the text here on another device and choose Import. No upload is needed.'),
      m('label', [
        m('input[type=checkbox]', {
          checked: !!state.includeSettings,
          onchange: m.withAttr('checked', value => { state.includeSettings = value })
        }),
        ' Include theme, title and sound settings'
      ]),
      m('textarea[aria-label=Schedule text][rows=4][spellcheck=false][autocomplete=off]', {
        value: state.text || '',
        disabled: state.saving,
        oninput: m.withAttr('value', value => {
          state.text = value
          state.message = ''
        })
      }),
      m('button[type=button]', {
        disabled: state.saving || !Object.keys(cookies.get('courses', {})).length,
        onclick: () => showExport(state, cookies)
      }, 'Export'),
      m('button[type=button]', {
        disabled: state.saving || !state.text,
        onclick: () => loadSchedule(state, cookies)
      }, 'Import'),
      m('p[role=status]', state.message)
    ])
  }
}
