import { parseDeadline } from '../../../src/domain/deadline.ts'
import type { PageLimit, ReferencesRule, ReviewStage, SubmissionGuideline } from '../../../src/domain/guideline.ts'
import type { ConferencePatch } from '../types.ts'

/** seed/guidelines.yml 항목 하나 (사람이 쓰는 형식) */
export interface GuidelineEntry {
  edition: number
  source: string
  checked: string
  review?: string
  pages?: Array<{ label?: string; main: number | null; references: string | number; recommended?: boolean }>
  stages?: Array<{ name: string; detail?: string; date?: string; timezone?: string }>
  notes?: string[]
}

/**
 * Adapter: 규정 파일 형식 → ConferencePatch.guideline.
 * - 단계 날짜 "로컬 시각 + 시간대" → UTC Date
 * - 잘못된 값(페이지 수, 참고문헌 규칙, 심사 방식, 출처 URL)은 예외로 거절
 */
export class GuidelineAdapter {
  adapt(id: string, e: GuidelineEntry): ConferencePatch {
    if (!Number.isInteger(e.edition) || e.edition < 2000) throw new Error('edition 이 올바르지 않음')
    if (!/^https?:\/\//.test(e.source ?? '')) throw new Error('source URL 이 필요함')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.checked))) throw new Error('checked 는 YYYY-MM-DD')

    const guideline: SubmissionGuideline = {
      edition: e.edition,
      pages: (e.pages ?? []).map(toPageLimit),
      stages: (e.stages ?? []).map(toStage),
      notes: e.notes ?? [],
      source: e.source,
      checked: String(e.checked),
    }
    if (e.review !== undefined) {
      if (e.review !== 'double-blind' && e.review !== 'single-blind') throw new Error(`알 수 없는 심사 방식 "${e.review}"`)
      guideline.review = e.review
    }
    return { id, sources: ['guidelines'], guideline }
  }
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

function toStage(s: NonNullable<GuidelineEntry['stages']>[number]): ReviewStage {
  if (!s.name) throw new Error('단계 이름이 없음')
  const stage: ReviewStage = { name: s.name }
  if (s.detail) stage.detail = s.detail
  if (s.date) {
    if (!s.timezone) throw new Error(`${s.name}: date 에는 timezone 이 필요함`)
    stage.at = parseDeadline(s.date, s.timezone)
  }
  return stage
}
