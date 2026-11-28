/**
 * 학회 투고 규정 (페이지 제한, 공식 일정표 등).
 * 공개 데이터 소스가 없어 각 학회 공식 홈페이지를 직접 확인해 seed/guidelines.yml 에 기록하고,
 * 동기화 단계에서 학회 정보에 합친다.
 */
import { AOE_OFFSET, toUtcInstant } from './deadline.ts'

/** 참고문헌 처리: 본문 제한에 포함 / 별도 무제한 / 별도 N페이지 */
export type ReferencesRule = 'included' | 'unlimited' | number

export interface PageLimit {
  /** 어느 단계·버전의 제한인지 (예: "Extended abstract", "Camera-ready"). 하나뿐이면 생략 */
  label?: string
  /** 본문 페이지 수. 공식 값이 없으면 null */
  main: number | null
  references: ReferencesRule
  /** 권장치라 강제가 아닌 경우 */
  recommended?: boolean
}

/**
 * 공식 일정표의 한 행. 학회가 쓰는 이름(event)을 그대로 보존한다.
 * - 페이지에 시각이 명시된 행만 at(UTC)을 가진다.
 * - 날짜만 있는 행은 date(+timezone 표기)만 가진다. 시각을 지어내지 않기 위해서다.
 * - 페이지 자체가 날짜를 확정하지 않은 행은 dateText 로 원문을 보존한다.
 */
export interface TimelineEntry {
  event: string
  /** 페이지에 적힌 날짜 YYYY-MM-DD */
  date?: string
  /** 기간이면 마지막 날짜 */
  endDate?: string
  /** 페이지에 적힌 시간대 표기 (예: AoE, UTC). 날짜만 있는 행의 표시용 */
  timezone?: string
  /** 페이지에 시각까지 명시된 경우의 정확한 시각 (UTC) */
  at?: Date
  /** 날짜가 확정되지 않은 행의 원문 */
  dateText?: string
  detail?: string
}

export interface OfficialTimeline {
  /** 일정표의 회차 연도. 학회 연도보다 작으면 직전 회차 일정 */
  edition: number
  source: string
  entries: TimelineEntry[]
}

export interface SubmissionGuideline {
  /** 페이지 제한 등 규정을 확인한 CFP 회차 연도 */
  edition: number
  pages: PageLimit[]
  review?: 'double-blind' | 'single-blind'
  notes: string[]
  source: string
  /** 확인 날짜 YYYY-MM-DD */
  checked: string
  timeline?: OfficialTimeline
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** "8 pages + unlimited references" 같은 표시 문자열 */
export function formatPageLimit(p: PageLimit): string {
  const prefix = p.label ? `${p.label}: ` : ''
  if (p.main === null) return `${prefix}not specified`
  const main = `${p.recommended ? 'up to ' : ''}${plural(p.main, 'page')}`
  const suffix = p.recommended ? ' (recommended)' : ''
  if (p.references === 'included') return `${prefix}${main} including references${suffix}`
  if (p.references === 'unlimited') return `${prefix}${main} + unlimited references${suffix}`
  return `${prefix}${main} + ${plural(p.references, 'page')} of references${suffix}`
}

/** 규정·일정이 학회 회차보다 이전 회차의 것인지 */
export const isFromPreviousEdition = (g: { edition: number }, conferenceYear: number) => g.edition < conferenceYear

/**
 * 일정 행이 끝난 시각 (UTC). 판단할 수 없으면 null.
 * 날짜만 있는 행은 가장 늦게 끝나는 시간대(AoE)의 그날 끝으로 본다.
 * → 어느 시간대에서도 아직 그날이라면 "지나지 않음"으로 판단해, 일찍 지난 것으로 표시하지 않는다.
 */
export function entryEndsAt(e: TimelineEntry): Date | null {
  if (e.at) return e.at
  const day = e.endDate ?? e.date
  return day ? toUtcInstant(day, AOE_OFFSET) : null
}

export type EntryState = 'past' | 'next' | 'upcoming' | 'unknown'

/** 각 행의 상태: 지남 / 바로 다음 / 이후 / 판단 불가(날짜 미확정) */
export function timelineStates(entries: TimelineEntry[], now: Date): EntryState[] {
  let nextAssigned = false
  return entries.map((e) => {
    const end = entryEndsAt(e)
    if (!end) return 'unknown'
    if (end.getTime() < now.getTime()) return 'past'
    if (!nextAssigned) {
      nextAssigned = true
      return 'next'
    }
    return 'upcoming'
  })
}
