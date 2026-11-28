/**
 * 마감일 시간대 변환과 D-day 계산 (서비스 규칙 R1).
 *
 * - 마감일은 항상 UTC 시각(Date)으로 보관한다.
 * - 데이터 소스마다 다른 시간대 표기(AoE, UTC-12, UTC-8, UTC+0 ...)를
 *   "UTC 기준 분 단위 오프셋"으로 통일해 계산한다.
 * - 화면 표시(KST, AoE 등)는 오프셋만 바꿔서 같은 함수로 처리한다.
 */

/** UTC 기준 오프셋(분). 예: KST = +540, AoE = -720 */
export type UtcOffsetMinutes = number

export const AOE_OFFSET: UtcOffsetMinutes = -12 * 60
export const KST_OFFSET: UtcOffsetMinutes = 9 * 60
export const UTC_OFFSET: UtcOffsetMinutes = 0

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

export class InvalidTimezoneError extends Error {
  constructor(input: string) {
    super(`Unknown timezone: "${input}"`)
    this.name = 'InvalidTimezoneError'
  }
}

export class InvalidDateTimeError extends Error {
  constructor(input: string) {
    super(`Invalid date/time: "${input}"`)
    this.name = 'InvalidDateTimeError'
  }
}

const UTC_PATTERN = /^(?:UTC|GMT)(?:([+\-−])(\d{1,2})(?::?(\d{2}))?)?$/i

/**
 * 시간대 표기를 UTC 오프셋(분)으로 변환한다.
 * 지원: "AoE", "UTC", "GMT", "Z", "UTC-12", "UTC+8", "UTC+5:30", "UTC+0530"
 */
export function parseTimezone(input: string): UtcOffsetMinutes {
  const s = input.trim().replace(/\s+/g, '')
  if (/^aoe$/i.test(s)) return AOE_OFFSET
  if (s === 'Z') return UTC_OFFSET

  const m = UTC_PATTERN.exec(s)
  if (!m) throw new InvalidTimezoneError(input)
  if (!m[1]) return UTC_OFFSET

  const hours = Number(m[2])
  const minutes = Number(m[3] ?? 0)
  if (hours > 14 || minutes >= 60) throw new InvalidTimezoneError(input)

  const total = hours * 60 + minutes
  if (total === 0) return UTC_OFFSET
  return m[1] === '+' ? total : -total
}

const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/

/**
 * 특정 시간대 기준의 날짜·시간 문자열을 UTC 시각으로 변환한다.
 * 시간이 없으면 그날의 마지막 시각(23:59:59)으로 본다. 학회 마감 관례를 따른 것이다.
 */
export function toUtcInstant(localDateTime: string, offset: UtcOffsetMinutes): Date {
  const m = DATE_TIME_PATTERN.exec(localDateTime.trim())
  if (!m) throw new InvalidDateTimeError(localDateTime)

  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const hasTime = m[4] !== undefined
  const h = hasTime ? Number(m[4]) : 23
  const mi = hasTime ? Number(m[5]) : 59
  const s = hasTime ? Number(m[6] ?? 0) : 59

  const asIfUtc = Date.UTC(y, mo - 1, d, h, mi, s)
  const check = new Date(asIfUtc)
  // 2월 30일, 25시처럼 자동으로 넘어가 버리는 값은 거절한다.
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h ||
    check.getUTCMinutes() !== mi
  ) {
    throw new InvalidDateTimeError(localDateTime)
  }

  return new Date(asIfUtc - offset * MINUTE_MS)
}

/**
 * 로컬 날짜·시간 문자열의 연도만 years 만큼 옮긴다. 월·일·시각은 그대로 둔다.
 * 직전 회차 마감으로 다음 회차 마감을 추정할 때 사용한다.
 * 2월 29일이 평년으로 옮겨지면 2월 28일로 맞춘다.
 */
export function shiftLocalYears(localDateTime: string, years: number): string {
  const m = DATE_TIME_PATTERN.exec(localDateTime.trim())
  if (!m) throw new InvalidDateTimeError(localDateTime)
  const year = Number(m[1]) + years
  let day = m[3]
  if (m[2] === '02' && day === '29') {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    if (!leap) day = '28'
  }
  return `${year}-${m[2]}-${day}${localDateTime.trim().slice(10)}`
}

/** 데이터 소스 표기(날짜 문자열 + 시간대 문자열)를 바로 UTC 시각으로 변환한다. */
export function parseDeadline(localDateTime: string, timezone: string): Date {
  return toUtcInstant(localDateTime, parseTimezone(timezone))
}

const pad = (n: number) => String(n).padStart(2, '0')

/** UTC 시각을 지정한 시간대의 "YYYY-MM-DD HH:mm" 문자열로 표시한다. */
export function formatInOffset(instant: Date, offset: UtcOffsetMinutes): string {
  const t = new Date(instant.getTime() + offset * MINUTE_MS)
  return (
    `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ` +
    `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`
  )
}

/** 오프셋의 표시용 이름. AoE·KST는 이름으로, 나머지는 UTC±H[:MM]로 표시한다. */
export function offsetLabel(offset: UtcOffsetMinutes): string {
  if (offset === AOE_OFFSET) return 'AoE'
  if (offset === KST_OFFSET) return 'KST'
  if (offset === 0) return 'UTC'
  const sign = offset > 0 ? '+' : '-'
  const abs = Math.abs(offset)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${pad(m)}`
}

/** 마감 시각이 이미 지났는지. 마감 시각 그 순간까지는 제출 가능으로 본다. */
export function isDeadlinePassed(deadline: Date, now: Date): boolean {
  return now.getTime() > deadline.getTime()
}

/**
 * 지정한 시간대의 "달력 날짜" 기준으로 마감까지 남은 일수.
 * 같은 순간이라도 KST와 AoE에서 날짜가 다르므로 결과가 달라질 수 있다.
 * 마감 당일이면 0, 마감 날짜가 지났으면 음수.
 */
export function calendarDaysUntil(deadline: Date, now: Date, offset: UtcOffsetMinutes): number {
  const localDay = (d: Date) => Math.floor((d.getTime() + offset * MINUTE_MS) / DAY_MS)
  return localDay(deadline) - localDay(now)
}

/** D-day 표시 문자열: "D-7", "D-Day", 마감이 지났으면 "Closed". */
export function dDayLabel(deadline: Date, now: Date, offset: UtcOffsetMinutes): string {
  if (isDeadlinePassed(deadline, now)) return 'Closed'
  const days = calendarDaysUntil(deadline, now, offset)
  return days === 0 ? 'D-Day' : `D-${days}`
}

export interface TimeRemaining {
  passed: boolean
  days: number
  hours: number
  minutes: number
  seconds: number
}

/** 카운트다운용 남은 시간. 지났으면 모두 0이고 passed=true. */
export function timeRemaining(deadline: Date, now: Date): TimeRemaining {
  const diff = deadline.getTime() - now.getTime()
  if (diff < 0) return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 }
  const totalSeconds = Math.floor(diff / 1000)
  return {
    passed: false,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  }
}
