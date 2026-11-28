import { RESEARCH_FIELDS, type Conference } from '../../src/domain/conference.ts'
import type { SourceJob } from './SourceJob.ts'
import type { ConferencePatch, SyncContext } from './types.ts'

export interface ConferenceWriter {
  /** 학회 목록을 저장한다. 이번 목록에 없는 기존 학회는 삭제하지 않고 비활성화한다. */
  write(conferences: Conference[]): Promise<{ written: number; deactivated: number }>
}

export interface SyncReport {
  conferences: Conference[]
  warnings: string[]
  missing: string[]
}

/**
 * 소스 여러 개를 우선순위대로 실행하고 결과를 합친다.
 * sources 배열의 앞쪽이 1순위(기본값), 뒤쪽일수록 우선순위가 높아 앞의 값을 덮어쓴다.
 */
export class SyncPipeline {
  private readonly sources: SourceJob<unknown, unknown>[]

  constructor(sources: SourceJob<unknown, unknown>[]) {
    this.sources = sources
  }

  async run(ctx: SyncContext): Promise<SyncReport> {
    const warnings: string[] = []
    const merged = new Map<string, ConferencePatch>()

    for (const source of this.sources) {
      const result = await source.run(ctx)
      warnings.push(...result.warnings)
      for (const patch of result.patches) {
        const base = merged.get(patch.id)
        if (!base && source !== this.sources[0]) {
          warnings.push(`[${source.name}] ${patch.id}: 기본 소스에 없는 학회라 보정을 적용하지 않음`)
          continue
        }
        merged.set(patch.id, base ? mergePatch(base, patch) : patch)
      }
    }

    const conferences: Conference[] = []
    for (const patch of merged.values()) {
      const errors = validateConference(patch)
      if (errors.length) warnings.push(`${patch.id} 최종 검증 실패: ${errors.join(', ')}`)
      else conferences.push(patch as Conference)
    }

    const present = new Set(conferences.map((c) => c.series))
    const missing = ctx.catalog.map((e) => e.series).filter((s) => !present.has(s))
    conferences.sort((a, b) => a.id.localeCompare(b.id))
    return { conferences, warnings, missing }
  }
}

/** 뒤의 patch 에 적힌 항목만 앞의 값을 덮어쓴다. sources 는 이어 붙인다. */
export function mergePatch(base: ConferencePatch, over: ConferencePatch): ConferencePatch {
  const result: ConferencePatch = { ...base }
  for (const [key, value] of Object.entries(over)) {
    if (key === 'sources' || key === 'id' || value === undefined) continue
    ;(result as Record<string, unknown>)[key] = value
  }
  result.sources = [...base.sources, ...over.sources.filter((s) => !base.sources.includes(s))]
  // 보정 파일이 마감 목록을 교체했다면, 앞 소스가 남긴 "추정 근거"는 더 이상 맞지 않는다.
  if (over.deadlines !== undefined && over.estimatedFrom === undefined) delete result.estimatedFrom
  return result
}

/** 저장 직전 최종 검증: 화면과 서비스 규칙이 기대하는 필수 항목이 모두 있는지 */
export function validateConference(c: ConferencePatch): string[] {
  const errors: string[] = []
  if (!c.title) errors.push('title 없음')
  if (!c.series) errors.push('series 없음')
  if (!c.year || c.year < 2000 || c.year > 2100) errors.push('year 범위 오류')
  if (!c.fields?.length) errors.push('fields 없음')
  else if (c.fields.some((f) => !(RESEARCH_FIELDS as readonly string[]).includes(f))) errors.push('알 수 없는 field')
  if (!c.link || !/^https?:\/\//.test(c.link)) errors.push('link 오류')
  if (!c.sourceTimezone) errors.push('sourceTimezone 없음')
  if (!c.deadlines?.some((d) => d.type === 'paper')) errors.push('논문 마감 항목 없음')
  return errors
}
