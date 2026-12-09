/**
 * Nghiên cứu ẩn danh — Google Apps Script gắn với một Google Sheet.
 * Dán toàn bộ tệp này vào Extensions > Apps Script của trang tính.
 */

const HEADERS = [
  'timestamp',
  'clientId',
  'day',
  'school',
  'grade',
  'gender',
  'score',
  'level',
  'focus',
  'patience',
  'switchUrge',
  'phone',
  'reasons',
  'plan',
]

const LOCK_TIMEOUT_MS = 30000
const VALID_DAYS = [1, 7, 21] // 7 = dòng cũ của thử thách 7 ngày
const MAX_ROWS_PER_HOUR = 10 // mỗi clientId
const RATE_WINDOW_SECONDS = 3600
const MAX_SHORT_TEXT = 60
const MAX_LONG_TEXT = 500
const MAX_CLIENT_ID = 64

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON)
}

function isNumberIn(value, min, max) {
  return typeof value === 'number' && isFinite(value) && value >= min && value <= max
}

function isTextUpTo(value, max) {
  return typeof value === 'string' && value.length <= max
}

// Trả về chuỗi lỗi, hoặc '' nếu hợp lệ.
function validatePayload(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return 'payload'
  if (!isTextUpTo(p.clientId, MAX_CLIENT_ID) || p.clientId.length === 0) return 'clientId'
  if (VALID_DAYS.indexOf(p.day) === -1) return 'day'
  if (!isNumberIn(p.score, 0, 100)) return 'score'
  if (!isTextUpTo(p.level, MAX_SHORT_TEXT)) return 'level'
  if (!isTextUpTo(p.school, MAX_SHORT_TEXT)) return 'school'
  if (!isTextUpTo(p.gender, MAX_SHORT_TEXT)) return 'gender'
  if (!(p.grade === '' || ['10', '11', '12'].indexOf(p.grade) !== -1)) return 'grade'
  const bars = ['focus', 'patience', 'switchUrge', 'phone']
  for (let i = 0; i < bars.length; i++) {
    const v = p[bars[i]]
    if (v !== null && v !== undefined && !isNumberIn(v, 0, 100)) return bars[i]
  }
  if (!isTextUpTo(p.reasons, MAX_LONG_TEXT)) return 'reasons'
  if (!isTextUpTo(p.plan, MAX_LONG_TEXT)) return 'plan'
  if (p.timestamp !== undefined && !isTextUpTo(p.timestamp, 40)) return 'timestamp'
  return ''
}

// Giới hạn số dòng mỗi clientId mỗi giờ. Gọi khi đang giữ khóa.
function overRateLimit(clientId) {
  const cache = CacheService.getScriptCache()
  const key = 'rl:' + clientId
  const count = Number(cache.get(key)) || 0
  if (count >= MAX_ROWS_PER_HOUR) return true
  cache.put(key, String(count + 1), RATE_WINDOW_SECONDS)
  return false
}

function doPost(e) {
  let payload
  try {
    payload = JSON.parse(e && e.postData ? e.postData.contents : '')
  } catch (err) {
    return jsonOut({ ok: false, error: 'invalid_json' })
  }

  const problem = validatePayload(payload)
  if (problem) return jsonOut({ ok: false, error: 'invalid_' + problem })

  const lock = LockService.getScriptLock()
  let locked = false
  try {
    lock.waitLock(LOCK_TIMEOUT_MS)
    locked = true

    if (overRateLimit(payload.clientId)) {
      return jsonOut({ ok: false, error: 'rate_limited' })
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet()

    // Trang tính trống: ghi dòng tiêu đề trước.
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS.slice())
    }

    const row = HEADERS.map(function (key) {
      const value = payload[key]
      return value === undefined || value === null ? '' : value
    })
    sheet.appendRow(row)

    return jsonOut({ ok: true })
  } catch (err) {
    return jsonOut({ ok: false, error: 'server_error' })
  } finally {
    if (locked) lock.releaseLock()
  }
}

function doGet(e) {
  const wantsSummary = e && e.parameter && e.parameter.summary

  if (!wantsSummary) {
    return ContentService.createTextOutput('ok')
  }

  try {
    return ContentService
      .createTextOutput(JSON.stringify(buildSummary()))
      .setMimeType(ContentService.MimeType.JSON)
  } catch (err) {
    return ContentService.createTextOutput('error')
  }
}

function buildSummary() {
  const records = readRecords()
  const day1Rows = records.filter(function (record) {
    return toNumber(record.day) === 1
  })
  // Bài kiểm tra cuối = ngày 21. Dòng cũ của thử thách 7 ngày (day 7) vẫn được tính là "final".
  const isFinalDay = function (day) {
    const d = toNumber(day)
    return d === 21 || d === 7
  }
  const finalRows = records.filter(function (record) {
    return isFinalDay(record.day)
  })

  const day1Scores = scoresOf(day1Rows)
  const finalScores = scoresOf(finalRows)

  // Mỗi học sinh: lấy điểm ở dòng day 1 và day 7 mới nhất.
  const latestDay1 = latestScores(records, 1)
  const latestFinal = latestFinalScores(records)

  const deltas = []
  Object.keys(latestDay1).forEach(function (clientId) {
    if (latestFinal[clientId]) {
      deltas.push(latestDay1[clientId].score - latestFinal[clientId].score)
    }
  })

  return {
    count: records.length,
    day1Count: day1Rows.length,
    finalCount: finalRows.length,
    avgDay1: meanRounded(day1Scores),
    avgFinal: meanRounded(finalScores),
    pairs: deltas.length,
    avgDelta: meanRounded(deltas),
  }
}

function readRecords() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet()
  if (sheet.getLastRow() === 0) return []

  const values = sheet.getDataRange().getValues()
  if (!values || values.length === 0) return []

  const firstRow = values[0].map(function (cell) {
    return String(cell).trim()
  })
  const hasHeader = HEADERS.every(function (key) {
    return firstRow.indexOf(key) !== -1
  })

  const keys = hasHeader ? firstRow : HEADERS
  const body = hasHeader ? values.slice(1) : values
  const records = []

  body.forEach(function (row) {
    const isBlank = !row.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined
    })
    if (isBlank) return

    const record = {}
    HEADERS.forEach(function (key) {
      let index = keys.indexOf(key)
      if (index < 0) index = HEADERS.indexOf(key)
      record[key] = row[index]
    })
    records.push(record)
  })

  return records
}

function latestFinalScores(records) {
  return latestScores(records, function (day) { return day === 21 || day === 7 })
}

function latestScores(records, match) {
  const latest = {}
  records.forEach(function (record, order) {
    const dayNo = toNumber(record.day)
    if (typeof match === 'function' ? !match(dayNo) : dayNo !== match) return

    const clientId = record.clientId === null || record.clientId === undefined
      ? ''
      : String(record.clientId)
    if (!clientId) return

    const score = toNumber(record.score)
    if (!isFinite(score)) return

    const parsedTime = Date.parse(record.timestamp)
    const time = isFinite(parsedTime) ? parsedTime : order

    const previous = latest[clientId]
    if (!previous || time >= previous.time) {
      latest[clientId] = { score: score, time: time }
    }
  })
  return latest
}

function scoresOf(records) {
  const scores = []
  records.forEach(function (record) {
    const score = toNumber(record.score)
    if (isFinite(score)) scores.push(score)
  })
  return scores
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return NaN
  return Number(value)
}

function meanRounded(values) {
  if (!values.length) return null
  let total = 0
  values.forEach(function (value) {
    total += value
  })
  return Math.round((total / values.length) * 10) / 10
}
