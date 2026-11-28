import { parseDeadline, parseTimezone } from '../../../src/domain/deadline.ts'
import type {
  OfficialTimeline,
  PageLimit,
  ReferencesRule,
  SubmissionGuideline,
  TimelineEntry,
} from '../../../src/domain/guideline.ts'
import type { ConferencePatch } from '../types.ts'

/** seed/guidelines.yml 항목 하나 (사람이 쓰는 형식) */
export interface GuidelineEntry {
  edition: number
  source: string
  checked: string
  review?: string
  pages?: Array<{ label?: string; main: number | null; references: string | number; recommended?: boolean }>
  notes?: string[]
  timeline?: {
    edition: number
    source: string
    /** 행에 timezone 이 없을 때 쓰는 기본 시간대 (페이지에 "All deadlines are AoE" 등으로 적힌 값) */
    timezone?: string
    entries: Array<{
      event: string
      date?: string
      end?: string
      time?: string
      timezone?: string
      dateText?: string
      detail?: string
    }>
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/

/**
 * Adapter: 규정 파일 형식 → ConferencePatch.guideline.
 * - 일정표 행: "날짜 + 시각 + 시간대" → UTC Date (시각이 있는 행만)
 * - 잘못된 값(페이지 수, 참고문헌 규칙, 심사 방식, 날짜·시각 형식, 출처 URL)은 예외로 거절
 */
export class GuidelineAdapter {
  adapt(id: string, e: GuidelineEntry): ConferencePatch {
    checkEdition(e.edition)
    checkUrl(e.source)
    if (!DATE.test(String(e.checked))) throw new Error('checked 는 YYYY-MM-DD')

    const guideline: SubmissionGuideline = {
      edition: e.edition,
      pages: (e.pages ?? []).map(toPageLimit),
      notes: e.notes ?? [],
      source: e.source,
      checked: String(e.checked),
    }
    if (e.review !== undefined) {
      if (e.review !== 'double-blind' && e.review !== 'single-blind') throw new Error(`알 수 없는 심사 방식 "${e.review}"`)
      guideline.review = e.review
    }
    if (e.timeline) guideline.timeline = toTimeline(e.timeline)
    if (!guideline.pages.length && !guideline.timeline && !guideline.notes.length) {
      throw new Error('페이지 규정·일정·메모 중 하나는 있어야 함')
    }
    return { id, sources: ['guidelines'], guideline }
  }
}

function checkEdition(v: number) {
  if (!Number.isInteger(v) || v < 2000) throw new Error('edition 이 올바르지 않음')
}

function checkUrl(v: string) {
  if (!/^https?:\/\//.test(v ?? '')) throw new Error('source URL 이 필요함')
}

function toPageLimit(p: NonNullable<GuidelineEntry['pages']>[number]): PageLimit {
  if (p.main !== null && (!Number.isInteger(p.main) || p.main <= 0)) throw new Error(`페이지 수 오류: ${p.main}`)
  let references: ReferencesRule
  if (p.references === 'included' || p.references === 'unlimited') references = p.references
  else if (typeof p.references === 'number' && Number.isInteger(p.references) && p.references > 0) references = p.references
  else throw new Error(`참고문헌 규칙 오류: ${p.references}`)

  const limit: PageLimit = { main: p.main, references }
  if (p.label) limit.label = p.label
  if (p.recommended) limit.recommended = true
  return limit
}

function toTimeline(t: NonNullable<GuidelineEntry['timeline']>): OfficialTimeline {
  checkEdition(t.edition)
  checkUrl(t.source)
  if (t.timezone) parseTimezone(t.timezone) // 형식 확인
  if (!t.entries?.length) throw new Error('timeline.entries 가 비어 있음')

  const entries = t.entries.map((r): TimelineEntry => {
    if (!r.event) throw new Error('일정 행에 event 가 없음')
    const entry: TimelineEntry = { event: r.event }
    if (r.detail) entry.detail = r.detail

    if (r.dateText) {
      if (r.date) throw new Error(`${r.event}: date 와 dateText 는 함께 쓸 수 없음`)
      entry.dateText = r.dateText
      return entry
    }
    const date = String(r.date ?? '')
    if (!DATE.test(date)) throw new Error(`${r.event}: date 는 YYYY-MM-DD`)
    entry.date = date
    if (r.end) {
      if (!DATE.test(String(r.end)) || String(r.end) < date) throw new Error(`${r.event}: end 날짜 오류`)
      entry.endDate = String(r.end)
    }

    const tz = r.timezone ?? t.timezone
    if (tz) {
      parseTimezone(tz)
      entry.timezone = tz
    }
    if (r.time) {
      if (!TIME.test(String(r.time))) throw new Error(`${r.event}: time 은 HH:MM`)
      if (!tz) throw new Error(`${r.event}: time 에는 timezone 이 필요함`)
      entry.at = parseDeadline(`${date} ${r.time}`, tz)
    }
    return entry
  })
  return { edition: t.edition, source: t.source, entries }
}
