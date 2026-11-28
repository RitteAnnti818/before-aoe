import type { SubmissionGuideline } from './guideline.ts'

/**
 * 앱 전체가 공유하는 학회(Conference) 공통 형식.
 * 데이터 소스(ccf-deadlines, 수동 보정 파일 …)마다 형식이 달라도
 * 동기화 단계의 Adapter가 모두 이 형식으로 변환한다.
 */

export const RESEARCH_FIELDS = ['vision', 'ml', 'robotics', 'graphics'] as const
export type ResearchField = (typeof RESEARCH_FIELDS)[number]

export const RESEARCH_FIELD_LABELS: Record<ResearchField, string> = {
  vision: 'Vision',
  ml: 'AI/ML',
  robotics: 'Robotics',
  graphics: 'Graphics',
}

export const DEADLINE_TYPES = ['abstract', 'paper', 'rebuttal', 'notification'] as const
export type DeadlineType = (typeof DEADLINE_TYPES)[number]

export const DEADLINE_TYPE_LABELS: Record<DeadlineType, string> = {
  abstract: 'Abstract',
  paper: 'Paper',
  rebuttal: 'Rebuttal',
  notification: 'Notification',
}

export interface ConferenceDeadline {
  type: DeadlineType
  /** UTC 시각. 아직 발표되지 않았으면(TBD) null */
  at: Date | null
  /** 한 회차에 마감이 여러 번(라운드) 있을 때 1부터 시작. 한 번뿐이면 생략 */
  round?: number
  note?: string
  /** 공식 발표 전이라 직전 회차 마감에서 연도만 옮겨 추정한 값. 화면에 "(예상)"으로 표시 */
  estimated?: boolean
}

export interface Conference {
  /** 문서 ID. 시리즈 + 연도 두 자리. 예: cvpr27 */
  id: string
  /** 학회 시리즈 ID. 예: cvpr, neurips */
  series: string
  title: string
  fullName: string
  year: number
  fields: ResearchField[]
  deadlines: ConferenceDeadline[]
  /** 원본 데이터의 시간대 표기 (표시·추적용). 계산에는 deadlines[].at(UTC)만 쓴다 */
  sourceTimezone: string
  link: string
  dates?: string
  location?: string
  /** 값을 제공한 소스 이름. 우선순위가 높은 소스가 뒤에 온다 */
  sources: string[]
  /** 마감을 추정했다면 근거가 된 직전 회차 ID (예: iccv25) */
  estimatedFrom?: string
  /** 투고 규정. 공식 정보를 확인하지 못한 학회는 없음 */
  guideline?: SubmissionGuideline
}

/** 공식 발표된(추정이 아닌) 날짜가 있는 마감인지. 투고 계획의 대상 마감은 이것만 허용한다. */
export const isConfirmed = (d: ConferenceDeadline) => d.at !== null && !d.estimated

export const conferenceId = (series: string, year: number) => `${series}${String(year).slice(-2)}`

/** 논문 본 마감. 라운드가 여러 개면 가장 이른 미정 아닌 마감, 모두 미정이면 첫 항목 */
export function paperDeadline(conf: Pick<Conference, 'deadlines'>): ConferenceDeadline | undefined {
  const papers = conf.deadlines.filter((d) => d.type === 'paper')
  const known = papers.filter((d) => d.at !== null).sort((a, b) => a.at!.getTime() - b.at!.getTime())
  return known[0] ?? papers[0]
}

/**
 * 아직 지나지 않은 가장 가까운 논문 마감. 없으면 undefined.
 * 여러 라운드가 있는 학회는 다음 라운드를 고른다.
 */
export function nextPaperDeadline(conf: Pick<Conference, 'deadlines'>, now: Date): ConferenceDeadline | undefined {
  return conf.deadlines
    .filter((d) => d.type === 'paper' && d.at !== null && d.at.getTime() >= now.getTime())
    .sort((a, b) => a.at!.getTime() - b.at!.getTime())[0]
}
