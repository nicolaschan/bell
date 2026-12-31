const shortid = require('shortid')
const ThemeManager = require('./ThemeManager').default

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function validTime (time) {
  if (!Array.isArray(time) || time.length !== 2) return false
  const [hour, minute] = time
  return Number.isInteger(hour) && Number.isInteger(minute) &&
    hour >= 0 && hour <= 24 && minute >= 0 && minute < 60 && (hour < 24 || minute === 0)
}

function validSection (section) {
  return Array.isArray(section) && section.length === 3 &&
    days.includes(section[0]) && validTime(section[1]) && validTime(section[2])
}

function courseData (course) {
  if (!course || typeof course.name !== 'string' ||
    !Array.isArray(course.sections) || !course.sections.every(validSection)) {
    throw new Error('Invalid class')
  }
  return { name: course.name, sections: course.sections }
}

function exportSchedule (cookies, includeSettings) {
  const courses = Object.values(cookies.get('courses', {})).map(courseData)
  const data = { version: 1, courses }
  if (includeSettings) {
    data.settings = {
      title_period: cookies.get('title_period', true),
      play_sound: cookies.get('play_sound', false),
      theme: new ThemeManager(cookies.get('theme')).currentTheme.name
    }
  }
  return JSON.stringify(data)
}

function parseSchedule (text) {
  const data = JSON.parse(text)
  if (!data || data.version !== 1 || !Array.isArray(data.courses) || !data.courses.length) {
    throw new Error('Invalid schedule')
  }
  const courses = {}
  for (const course of data.courses) {
    courses[shortid.generate()] = courseData(course)
  }

  // Only restore portable preferences. Device IDs and permissions stay local.
  const settings = {}
  if (data.settings !== undefined) {
    const prefs = data.settings
    if (!prefs || typeof prefs.title_period !== 'boolean' || typeof prefs.play_sound !== 'boolean') {
      throw new Error('Invalid settings')
    }
    settings.title_period = prefs.title_period
    settings.play_sound = prefs.play_sound
    if (new ThemeManager().availableThemes.includes(prefs.theme)) {
      settings.theme = prefs.theme
    }
  }
  return { courses, settings }
}

module.exports = { exportSchedule, parseSchedule }
