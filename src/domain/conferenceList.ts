/**
 * 학회 목록의 정렬·필터·시간대 표시 규칙.
 * 화면 컴포넌트는 "어떤 전략을 쓸지"만 고르고, 비교·표시 방법은 전략 객체가 가진다 (Strategy 패턴).
 */
import { nextPaperDeadline, paperDeadline, type Conference, type ResearchField } from './conference'
import { specFromFilter, type ConferenceFilter, type FilterContext } from './filters'
import { AOE_OFFSET, KST_OFFSET, dDayLabel, formatInOffset, type UtcOffsetMinutes } from './deadline'

// ───────────── 정렬 전략 ─────────────

export interface ConferenceSortStrategy {
  readonly id: string
  readonly label: string
  compare(a: Conference, b: Conference, now: Date): number
}

const byTitle = (a: Conference, b: Conference) => a.title.localeCompare(b.title) || a.year - b.year

/**
 * 마감 임박순:
 * 1) 마감이 남은 학회(확정·예상 모두) — 가까운 순
 * 2) 마감 미정
 * 3) 마감이 지난 학회 — 최근에 지난 순
 */
export const sortByUpcomingDeadline: ConferenceSortStrategy = {
  id: 'deadline',
  label: 'Deadline',
  compare(a, b, now) {
    const rank = (c: Conference) => {
      const next = nextPaperDeadline(c, now)
      if (next) return { group: 0, t: next.at!.getTime() }
      const rep = paperDeadline(c)
      if (!rep?.at) return { group: 1, t: 0 }
      return { group: 2, t: -rep.at.getTime() }
    }
    const ra = rank(a)
    const rb = rank(b)
    return ra.group - rb.group || ra.t - rb.t || byTitle(a, b)
  },
}

export const sortByTitle: ConferenceSortStrategy = {
  id: 'title',
  label: 'Name',
  compare: (a, b) => byTitle(a, b),
}

const FIELD_ORDER: ResearchField[] = ['vision', 'ml', 'robotics', 'graphics']

export const sortByField: ConferenceSortStrategy = {
  id: 'field',
  label: 'Field',
  compare(a, b, now) {
    const fa = FIELD_ORDER.indexOf(a.fields[0])
    const fb = FIELD_ORDER.indexOf(b.fields[0])
    return fa - fb || sortByUpcomingDeadline.compare(a, b, now)
  },
}

export const SORT_STRATEGIES = [sortByUpcomingDeadline, sortByTitle, sortByField] as const

// ───────────── 시간대 표시 전략 ─────────────

export interface TimeDisplayStrategy {
  readonly id: string
  readonly label: string
  readonly offset: UtcOffsetMinutes
  format(at: Date): string
  dDay(at: Date, now: Date): string
}

const timeDisplay = (id: string, label: string, offset: UtcOffsetMinutes): TimeDisplayStrategy => ({
  id,
  label,
  offset,
  format: (at) => `${formatInOffset(at, offset)} ${label}`,
  dDay: (at, now) => dDayLabel(at, now, offset),
})

export const KST_DISPLAY = timeDisplay('kst', 'KST', KST_OFFSET)
export const AOE_DISPLAY = timeDisplay('aoe', 'AoE', AOE_OFFSET)
export const TIME_DISPLAYS = [KST_DISPLAY, AOE_DISPLAY] as const

// ───────────── 필터 (Composite: ./filters.ts) ─────────────

export { EMPTY_FILTER, specFromFilter, type ConferenceFilter, type FilterContext } from './filters'

/** 필터 조건 트리로 거른 뒤 정렬 전략으로 정렬한다. 원본 배열은 바꾸지 않는다. */
export function buildConferenceList(
  all: Conference[],
  filter: ConferenceFilter,
  sort: ConferenceSortStrategy,
  ctx: FilterContext,
): Conference[] {
  const spec = specFromFilter(filter)
  return all.filter((c) => spec.isSatisfiedBy(c, ctx)).sort((a, b) => sort.compare(a, b, ctx.now))
}
