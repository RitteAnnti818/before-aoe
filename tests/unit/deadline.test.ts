import { describe, expect, it } from 'vitest'
import {
  AOE_OFFSET,
  KST_OFFSET,
  InvalidDateTimeError,
  InvalidTimezoneError,
  calendarDaysUntil,
  dDayLabel,
  formatInOffset,
  isDeadlinePassed,
  offsetLabel,
  parseDeadline,
  parseTimezone,
  shiftLocalYears,
  timeRemaining,
  toUtcInstant,
} from '../../src/domain/deadline'

const utc = (iso: string) => new Date(`${iso}Z`)

describe('parseTimezone: 소스별 시간대 표기 통일', () => {
  it.each([
    ['AoE', -720],
    ['aoe', -720],
    ['UTC-12', -720],
    ['UTC-8', -480],
    ['UTC+0', 0],
    ['UTC', 0],
    ['GMT', 0],
    ['Z', 0],
    ['UTC+9', 540],
    ['UTC+5:30', 330],
    ['UTC+0530', 330],
    [' UTC - 7 ', -420],
    ['UTC−8', -480], // 유니코드 마이너스 기호
  ])('%s → %i분', (input, expected) => {
    expect(parseTimezone(input)).toBe(expected)
  })

  it('UTC-0은 -0이 아니라 0으로 정규화한다', () => {
    expect(Object.is(parseTimezone('UTC-0'), 0)).toBe(true)
  })

  it.each(['PST', 'UTC+15', 'UTC+5:75', 'KST', ''])('지원하지 않는 표기 "%s"는 거절한다', (input) => {
    expect(() => parseTimezone(input)).toThrow(InvalidTimezoneError)
  })
})

describe('toUtcInstant / parseDeadline: UTC 저장', () => {
  it('CVPR 2027 마감 2026-11-16 23:59:59 AoE는 UTC 2026-11-17 11:59:59', () => {
    expect(parseDeadline('2026-11-16 23:59:59', 'AoE')).toEqual(utc('2026-11-17T11:59:59'))
  })

  it('ICRA 2027 마감 2026-09-16 23:59 UTC-8은 UTC 2026-09-17 07:59', () => {
    expect(parseDeadline('2026-09-16 23:59', 'UTC-8')).toEqual(utc('2026-09-17T07:59:00'))
  })

  it('UTC+0 마감은 그대로 UTC', () => {
    expect(parseDeadline('2027-01-28 23:59:59', 'UTC+0')).toEqual(utc('2027-01-28T23:59:59'))
  })

  it('시간이 없으면 그날 23:59:59로 본다', () => {
    expect(toUtcInstant('2026-12-04', AOE_OFFSET)).toEqual(utc('2026-12-05T11:59:59'))
  })

  it('ISO 형식(T 구분자)도 받는다', () => {
    expect(toUtcInstant('2026-12-04T12:00', 0)).toEqual(utc('2026-12-04T12:00:00'))
  })

  it.each(['2026-02-30', '2026-13-01', '2026-12-04 25:00', '2026/12/04', 'TBD'])(
    '존재하지 않거나 잘못된 날짜 "%s"는 거절한다',
    (input) => {
      expect(() => toUtcInstant(input, 0)).toThrow(InvalidDateTimeError)
    },
  )
})

describe('shiftLocalYears: 직전 회차 마감으로 다음 회차 추정', () => {
  it.each([
    ['2025-03-08 09:59:59', 2, '2027-03-08 09:59:59'],
    ['2026-05-12 23:59:59', 1, '2027-05-12 23:59:59'],
    ['2026-05-12', 1, '2027-05-12'],
    ['2024-02-29 23:59:59', 1, '2025-02-28 23:59:59'], // 윤년 → 평년
    ['2024-02-29 23:59:59', 4, '2028-02-29 23:59:59'], // 윤년 → 윤년
  ])('%s 를 %i년 옮기면 %s', (input, years, expected) => {
    expect(shiftLocalYears(input, years)).toBe(expected)
  })

  it('잘못된 형식은 거절한다', () => {
    expect(() => shiftLocalYears('TBD', 1)).toThrow(InvalidDateTimeError)
  })
})

describe('formatInOffset / offsetLabel: 화면 표시', () => {
  const cvpr = utc('2026-11-17T11:59:59')

  it('같은 마감을 KST와 AoE로 각각 표시한다', () => {
    expect(formatInOffset(cvpr, KST_OFFSET)).toBe('2026-11-17 20:59')
    expect(formatInOffset(cvpr, AOE_OFFSET)).toBe('2026-11-16 23:59')
  })

  it.each([
    [AOE_OFFSET, 'AoE'],
    [KST_OFFSET, 'KST'],
    [0, 'UTC'],
    [-480, 'UTC-8'],
    [330, 'UTC+5:30'],
  ])('오프셋 %i → %s', (offset, label) => {
    expect(offsetLabel(offset)).toBe(label)
  })
})

describe('isDeadlinePassed: R2 판단 기준', () => {
  const deadline = utc('2026-12-05T11:59:59') // RSS 2027: 2026-12-04 23:59:59 AoE

  it('마감 1초 전은 지나지 않음', () => {
    expect(isDeadlinePassed(deadline, utc('2026-12-05T11:59:58'))).toBe(false)
  })
  it('마감 시각 정각은 아직 제출 가능', () => {
    expect(isDeadlinePassed(deadline, deadline)).toBe(false)
  })
  it('마감 1초 후는 지남', () => {
    expect(isDeadlinePassed(deadline, utc('2026-12-05T12:00:00'))).toBe(true)
  })
})

describe('calendarDaysUntil / dDayLabel: D-day', () => {
  const rss = utc('2026-12-05T11:59:59') // 2026-12-04 23:59:59 AoE = 2026-12-05 20:59:59 KST

  it('일주일 전에는 KST·AoE 모두 D-7', () => {
    const now = utc('2026-11-28T03:00:00')
    expect(dDayLabel(rss, now, KST_OFFSET)).toBe('D-7')
    expect(dDayLabel(rss, now, AOE_OFFSET)).toBe('D-7')
  })

  it('같은 순간이라도 시간대에 따라 D-day가 다르다', () => {
    // KST로는 12/04 23:00 (마감일 12/05의 전날), AoE로는 12/04 02:00 (마감 당일)
    const now = utc('2026-12-04T14:00:00')
    expect(calendarDaysUntil(rss, now, KST_OFFSET)).toBe(1)
    expect(calendarDaysUntil(rss, now, AOE_OFFSET)).toBe(0)
    expect(dDayLabel(rss, now, KST_OFFSET)).toBe('D-1')
    expect(dDayLabel(rss, now, AOE_OFFSET)).toBe('D-Day')
  })

  it('마감이 지나면 "Closed"', () => {
    expect(dDayLabel(rss, utc('2026-12-05T12:00:00'), KST_OFFSET)).toBe('Closed')
  })

  it('연도 경계: UTC로는 12/31이지만 KST로는 이미 1/1이면 KST 날짜로 센다 (ICML 2027)', () => {
    const icml = parseDeadline('2027-01-22 23:59:59', 'AoE') // = 2027-01-23 20:59:59 KST
    const now = utc('2026-12-31T15:00:00') // = 2027-01-01 00:00 KST
    expect(dDayLabel(icml, now, KST_OFFSET)).toBe('D-22')
    expect(dDayLabel(icml, now, AOE_OFFSET)).toBe('D-22') // AoE로는 12/31 03:00 → 1/22
  })
})

describe('timeRemaining: 카운트다운', () => {
  const deadline = utc('2026-12-05T11:59:59')

  it('남은 일·시·분·초로 나눈다', () => {
    expect(timeRemaining(deadline, utc('2026-12-03T10:58:57'))).toEqual({
      passed: false,
      days: 2,
      hours: 1,
      minutes: 1,
      seconds: 2,
    })
  })

  it('지나면 passed=true이고 모두 0', () => {
    expect(timeRemaining(deadline, utc('2026-12-06T00:00:00'))).toEqual({
      passed: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    })
  })
})
