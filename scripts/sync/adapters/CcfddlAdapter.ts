import { conferenceId, type ConferenceDeadline, type DeadlineType } from '../../../src/domain/conference.ts'
import { parseDeadline, shiftLocalYears } from '../../../src/domain/deadline.ts'
import type { CatalogEntry, ConferencePatch } from '../types.ts'

/** ccf-deadlines 저장소 conference/<sub>/<name>.yml 의 형식 (필요한 부분만) */
export interface CcfddlSeries {
  title: string
  description?: string
  sub?: string
  confs: CcfddlConf[]
}

export interface CcfddlConf {
  year: number
  id: string
  link?: string
  timeline: CcfddlTimelineEntry[]
  timezone: string
  date?: string
  place?: string
}

export interface CcfddlTimelineEntry {
  abstract_deadline?: string
  deadline?: string
  rebuttal_deadline?: string
  decision_deadline?: string
  comment?: string
}

const KEY_TO_TYPE: Array<[keyof CcfddlTimelineEntry, DeadlineType]> = [
  ['abstract_deadline', 'abstract'],
  ['deadline', 'paper'],
  ['rebuttal_deadline', 'rebuttal'],
  ['decision_deadline', 'notification'],
]

const isTbd = (v: string | undefined) => v === undefined || v.trim().toUpperCase() === 'TBD'

/**
 * Adapter: ccf-deadlines 형식(Adaptee) → 앱 공통 형식 ConferencePatch(Target).
 *
 * 형식 차이를 여기서 모두 흡수한다.
 * - 시리즈 하나에 여러 해가 들어 있음 → 가장 최근 회차만 사용
 * - 마감 키 이름(deadline, decision_deadline …) → DeadlineType
 * - "로컬 시각 문자열 + 시간대 문자열" → UTC Date
 * - 'TBD' → at: null. 단 논문 마감이 미정이면 직전 회차 마감으로 추정(estimated: true)
 * - 앱 내부 ID/표시 이름/분야는 카탈로그 값을 사용 (예: nips → neurips)
 */
export class CcfddlAdapter {
  adapt(series: CcfddlSeries, entry: CatalogEntry): ConferencePatch {
    const latest = this.latestConf(series)
    const patch: ConferencePatch = {
      id: conferenceId(entry.series, latest.year),
      series: entry.series,
      title: entry.title,
      fullName: series.description ?? series.title,
      year: latest.year,
      fields: entry.fields,
      deadlines: this.adaptTimeline(latest),
      sourceTimezone: latest.timezone,
      link: latest.link,
      dates: latest.date,
      location: latest.place,
      sources: ['ccfddl'],
    }

    // 논문 마감이 아직 발표되지 않았으면(TBD) 직전 회차 마감으로 추정한다.
    if (!patch.deadlines!.some((d) => d.type === 'paper' && d.at !== null)) {
      const estimate = this.estimateFromPrevious(series, latest)
      if (estimate) {
        patch.deadlines = estimate.deadlines
        patch.sourceTimezone = estimate.basis.timezone
        patch.estimatedFrom = conferenceId(entry.series, estimate.basis.year)
      }
    }
    return patch
  }

  private latestConf(series: CcfddlSeries): CcfddlConf {
    if (!series.confs?.length) throw new Error(`${series.title}: 회차 정보가 없습니다`)
    return series.confs.reduce((a, b) => (b.year > a.year ? b : a))
  }

  /**
   * 논문 마감이 확정된 가장 최근의 이전 회차를 찾아, 그 마감들의 연도만 옮긴다.
   * 격년 개최(ICCV: 2025 → 2027)도 연도 차이만큼 옮기므로 그대로 처리된다.
   * 시간대는 근거 회차의 표기를 따른다(같은 시각 체계로 옮기기 위해).
   */
  private estimateFromPrevious(
    series: CcfddlSeries,
    latest: CcfddlConf,
  ): { basis: CcfddlConf; deadlines: ConferenceDeadline[] } | null {
    const basis = series.confs
      .filter((c) => c.year < latest.year && c.timeline.some((t) => !isTbd(t.deadline)))
      .sort((a, b) => b.year - a.year)[0]
    if (!basis) return null

    const shift = latest.year - basis.year
    const shifted: CcfddlConf = {
      ...basis,
      timeline: basis.timeline.map((t) => {
        const moved: CcfddlTimelineEntry = {}
        for (const [key] of KEY_TO_TYPE) {
          const v = t[key]
          if (v !== undefined && !isTbd(v)) moved[key] = shiftLocalYears(String(v), shift)
        }
        return moved
      }),
    }
    const deadlines = this.adaptTimeline(shifted).map((d) => ({ ...d, estimated: true }))
    return { basis, deadlines }
  }

  private adaptTimeline(conf: CcfddlConf): ConferenceDeadline[] {
    const multiRound = conf.timeline.length > 1
    return conf.timeline.flatMap((entry, i) => {
      const result: ConferenceDeadline[] = []
      for (const [key, type] of KEY_TO_TYPE) {
        const raw = entry[key]
        // 논문 마감은 미정이어도 항목을 남긴다(“마감 미정” 표시용). 나머지는 값이 있을 때만.
        if (raw === undefined && type !== 'paper') continue
        const deadline: ConferenceDeadline = {
          type,
          at: isTbd(raw) ? null : parseDeadline(String(raw), conf.timezone),
        }
        if (multiRound) deadline.round = i + 1
        if (type === 'paper' && entry.comment) deadline.note = entry.comment
        result.push(deadline)
      }
      return result
    })
  }
}
