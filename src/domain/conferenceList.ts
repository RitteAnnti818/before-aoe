/**
 * 학회 목록의 정렬·필터·시간대 표시 규칙.
 * 화면 컴포넌트는 "어떤 전략을 쓸지"만 고르고, 비교·표시 방법은 전략 객체가 가진다 (Strategy 패턴).
 */
import { nextPaperDeadline, paperDeadline, type Conference, type ResearchField } from './conference'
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

// ───────────── 필터 ─────────────

export interface ConferenceFilter {
  fields: ResearchField[] // 비어 있으면 전체
  query: string
  openOnly: boolean // 마감이 남은(확정·예상) 학회만
  bookmarkedOnly: boolean // 즐겨찾기한 학회만
}

export const EMPTY_FILTER: ConferenceFilter = { fields: [], query: '', openOnly: false, bookmarkedOnly: false }

/** 필터 판단에 필요한, 학회 밖의 사용자 상태 */
export interface FilterContext {
  now: Date
  bookmarked: ReadonlySet<string>
}

export function matchesFilter(c: Conference, f: ConferenceFilter, ctx: FilterContext): boolean {
  if (f.fields.length && !c.fields.some((x) => f.fields.includes(x))) return false
  const q = f.query.trim().toLowerCase()
  if (q && ![c.title, c.fullName, c.location ?? '', c.id].some((s) => s.toLowerCase().includes(q))) return false
  if (f.openOnly && !nextPaperDeadline(c, ctx.now)) return false
  if (f.bookmarkedOnly && !ctx.bookmarked.has(c.id)) return false
  return true
}

/** 필터 → 정렬 순서로 목록을 만든다. 원본 배열은 바꾸지 않는다. */
export function buildConferenceList(
  all: Conference[],
  filter: ConferenceFilter,
  sort: ConferenceSortStrategy,
  ctx: FilterContext,
): Conference[] {
  return all.filter((c) => matchesFilter(c, filter, ctx)).sort((a, b) => sort.compare(a, b, ctx.now))
}
