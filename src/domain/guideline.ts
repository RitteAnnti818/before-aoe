/**
 * 학회 투고 규정 (페이지 제한, 심사 단계 등).
 * 공개 데이터 소스가 없어 각 학회 공식 CFP를 직접 확인해 seed/guidelines.yml 에 기록하고,
 * 동기화 단계에서 학회 정보에 합친다.
 */

/** 참고문헌 처리: 본문 제한에 포함 / 별도 무제한 / 별도 N페이지 */
export type ReferencesRule = 'included' | 'unlimited' | number

export interface PageLimit {
  /** 어느 단계·버전의 제한인지 (예: "Stage 1", "Camera-ready"). 하나뿐이면 생략 */
  label?: string
  /** 본문 페이지 수. 공식 값이 없으면 null */
  main: number | null
  references: ReferencesRule
  /** 권장치라 강제가 아닌 경우 등 */
  recommended?: boolean
}

export interface ReviewStage {
  name: string
  detail?: string
  /** 단계 마감 (UTC). 학회 마감 목록에 없는 날짜만 기록 */
  at?: Date | null
}

export interface SubmissionGuideline {
  /** 규정을 확인한 CFP 회차 연도. 학회 연도보다 작으면 직전 회차 규정 */
  edition: number
  pages: PageLimit[]
  review?: 'double-blind' | 'single-blind'
  stages: ReviewStage[]
  notes: string[]
  source: string
  /** 확인 날짜 YYYY-MM-DD */
  checked: string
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

/** 규정이 학회 회차보다 이전 CFP에서 온 것인지 */
export const isFromPreviousEdition = (g: SubmissionGuideline, conferenceYear: number) => g.edition < conferenceYear
