import { describe, expect, it } from 'vitest'
import { MEMO_MAX_LENGTH, validateMemo } from '../../src/domain/bookmark'
import type { Conference } from '../../src/domain/conference'
import {
  AllOf,
  AnyOf,
  FieldIs,
  HasOpenDeadline,
  specFromFilter,
  type ConferenceSpec,
} from '../../src/domain/filters'
import {
  AOE_DISPLAY,
  EMPTY_FILTER,
  KST_DISPLAY,
  buildConferenceList,
  sortByField,
  sortByTitle,
  sortByUpcomingDeadline,
} from '../../src/domain/conferenceList'

const utc = (iso: string) => new Date(`${iso}Z`)
const NOW = utc('2026-11-28T03:00:00') // 2026-11-28 12:00 KST
const CTX = { now: NOW, bookmarked: new Set<string>() }

function conf(id: string, partial: Partial<Conference>): Conference {
  return {
    id,
    series: id.slice(0, -2),
    title: id.slice(0, -2).toUpperCase(),
    fullName: `${id} full name`,
    year: 2000 + Number(id.slice(-2)),
    fields: ['ml'],
    deadlines: [],
    sourceTimezone: 'AoE',
    link: 'https://example.org',
    sources: ['ccfddl'],
    ...partial,
  }
}

const rss = conf('rss27', { fields: ['robotics'], deadlines: [{ type: 'paper', at: utc('2026-12-05T11:59:59') }], location: 'Seoul' })
const icml = conf('icml27', { fields: ['ml'], deadlines: [{ type: 'paper', at: utc('2027-01-23T11:59:59') }] })
const iccv = conf('iccv27', {
  fields: ['vision'],
  deadlines: [{ type: 'paper', at: utc('2027-03-08T09:59:59'), estimated: true }],
  estimatedFrom: 'iccv25',
})
const tbd = conf('neurips27', { fields: ['ml'], deadlines: [{ type: 'paper', at: null }] })
const cvpr = conf('cvpr27', { fields: ['vision'], deadlines: [{ type: 'paper', at: utc('2026-11-17T11:59:59') }] })
const eccv = conf('eccv26', { fields: ['vision'], deadlines: [{ type: 'paper', at: utc('2026-03-05T22:00:00') }] })
const wacv = conf('wacv27', {
  fields: ['vision'],
  deadlines: [
    { type: 'paper', at: utc('2026-06-27T11:59:59'), round: 1 },
    { type: 'paper', at: utc('2026-12-12T11:59:59'), round: 2 },
  ],
})

const ALL = [eccv, tbd, iccv, cvpr, icml, rss, wacv]
const ids = (list: Conference[]) => list.map((c) => c.id)

describe('정렬 전략 (Strategy)', () => {
  it('마감 임박순: 남은 마감(예상 포함) 가까운 순 → 미정 → 지난 마감(최근 순)', () => {
    expect(ids(buildConferenceList(ALL, EMPTY_FILTER, sortByUpcomingDeadline, CTX))).toEqual([
      'rss27', // 12/5
      'wacv27', // 2차 12/12 (1차는 지남)
      'icml27', // 1/23
      'iccv27', // 3/8 예상
      'neurips27', // 미정
      'cvpr27', // 11/17 지남
      'eccv26', // 3/5 지남
    ])
  })

  it('이름순', () => {
    expect(ids(buildConferenceList(ALL, EMPTY_FILTER, sortByTitle, CTX))).toEqual([
      'cvpr27',
      'eccv26',
      'iccv27',
      'icml27',
      'neurips27',
      'rss27',
      'wacv27',
    ])
  })

  it('분야순: Vision → AI/ML → Robotics, 같은 분야는 마감 임박순', () => {
    expect(ids(buildConferenceList(ALL, EMPTY_FILTER, sortByField, CTX))).toEqual([
      'wacv27',
      'iccv27',
      'cvpr27',
      'eccv26',
      'icml27',
      'neurips27',
      'rss27',
    ])
  })

  it('정렬해도 원본 배열은 바뀌지 않는다', () => {
    const copy = [...ALL]
    buildConferenceList(ALL, EMPTY_FILTER, sortByTitle, CTX)
    expect(ALL).toEqual(copy)
  })
})

describe('필터', () => {
  it('분야 여러 개는 OR 조건', () => {
    const list = buildConferenceList(ALL, { ...EMPTY_FILTER, fields: ['robotics', 'ml'] }, sortByTitle, CTX)
    expect(ids(list)).toEqual(['icml27', 'neurips27', 'rss27'])
  })

  it('검색은 이름·전체 이름·장소를 대소문자 구분 없이 찾는다', () => {
    expect(ids(buildConferenceList(ALL, { ...EMPTY_FILTER, query: 'seoul' }, sortByTitle, CTX))).toEqual(['rss27'])
    expect(ids(buildConferenceList(ALL, { ...EMPTY_FILTER, query: ' ICM ' }, sortByTitle, CTX))).toEqual(['icml27'])
  })

  it('마감 남은 학회만: 확정·예상 마감이 남은 학회, 미정과 지난 학회는 제외', () => {
    const list = buildConferenceList(ALL, { ...EMPTY_FILTER, openOnly: true }, sortByUpcomingDeadline, CTX)
    expect(ids(list)).toEqual(['rss27', 'wacv27', 'icml27', 'iccv27'])
  })
})

describe('즐겨찾기 필터', () => {
  it('즐겨찾기한 학회만, 다른 필터와 AND 조건', () => {
    const ctx = { now: NOW, bookmarked: new Set(['rss27', 'cvpr27', 'icml27']) }
    expect(ids(buildConferenceList(ALL, { ...EMPTY_FILTER, bookmarkedOnly: true }, sortByTitle, ctx))).toEqual([
      'cvpr27',
      'icml27',
      'rss27',
    ])
    const openAndBookmarked = { ...EMPTY_FILTER, bookmarkedOnly: true, openOnly: true }
    expect(ids(buildConferenceList(ALL, openAndBookmarked, sortByUpcomingDeadline, ctx))).toEqual(['rss27', 'icml27'])
  })

  it('즐겨찾기가 없으면 빈 목록', () => {
    expect(buildConferenceList(ALL, { ...EMPTY_FILTER, bookmarkedOnly: true }, sortByTitle, CTX)).toEqual([])
  })
})

describe('필터 조건 트리 (Composite)', () => {
  it('Leaf 와 Composite 를 같은 인터페이스로 중첩해 쓴다', () => {
    const visionOrRobotics = new AnyOf([new FieldIs('vision'), new FieldIs('robotics')])
    const spec = new AllOf([visionOrRobotics, new HasOpenDeadline()])
    const passed = ALL.filter((c) => spec.isSatisfiedBy(c, CTX)).map((c) => c.id)
    expect(passed.sort()).toEqual(['iccv27', 'rss27', 'wacv27'])
  })

  it('빈 Composite 는 모두 통과', () => {
    expect(ALL.every((c) => new AllOf([]).isSatisfiedBy(c, CTX))).toBe(true)
    expect(ALL.every((c) => new AnyOf([]).isSatisfiedBy(c, CTX))).toBe(true)
  })

  it('화면 필터를 조건 트리로 바꾸고, 사람이 읽는 설명을 만든다', () => {
    const spec = specFromFilter({ fields: ['vision', 'ml'], query: ' Seoul ', openOnly: true, bookmarkedOnly: true })
    expect(spec.describe()).toBe('Vision or AI/ML · "seoul" · open deadlines · bookmarked')
    expect(specFromFilter(EMPTY_FILTER).describe()).toBe('')
  })

  it('새 조건은 Leaf 클래스만 추가하면 기존 조건과 조합된다', () => {
    class YearIs implements ConferenceSpec {
      private readonly year: number
      constructor(year: number) {
        this.year = year
      }
      isSatisfiedBy(c: Conference) {
        return c.year === this.year
      }
      describe() {
        return String(this.year)
      }
    }
    const spec = new AllOf([new FieldIs('vision'), new YearIs(2026)])
    expect(ALL.filter((c) => spec.isSatisfiedBy(c, CTX)).map((c) => c.id)).toEqual(['eccv26'])
  })
})

describe('validateMemo', () => {
  it('200자까지 허용, 넘으면 안내', () => {
    expect(validateMemo('')).toBeNull()
    expect(validateMemo('a'.repeat(MEMO_MAX_LENGTH))).toBeNull()
    expect(validateMemo('a'.repeat(MEMO_MAX_LENGTH + 1))).toMatch(/200 characters/)
  })
})

describe('시간대 표시 전략', () => {
  const at = utc('2026-12-05T11:59:59')

  it('같은 마감을 KST/AoE로 표시', () => {
    expect(KST_DISPLAY.format(at)).toBe('2026-12-05 20:59 KST')
    expect(AOE_DISPLAY.format(at)).toBe('2026-12-04 23:59 AoE')
  })

  it('D-day도 선택한 시간대의 날짜 기준', () => {
    const now = utc('2026-12-04T14:00:00')
    expect(KST_DISPLAY.dDay(at, now)).toBe('D-1')
    expect(AOE_DISPLAY.dDay(at, now)).toBe('D-Day')
  })
})
