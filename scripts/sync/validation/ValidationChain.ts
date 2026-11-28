/**
 * Chain of Responsibility 패턴: 저장 직전 학회 데이터 검증.
 *
 * - Handler: ValidationHandler — 자기 검사를 하고, 다음 처리자에게 넘길지 결정한다.
 * - ConcreteHandler: RequiredFields → FieldValues → Link → Deadlines → Guideline
 * - Client: SyncPipeline — 체인의 첫 처리자에게 요청을 보내기만 한다.
 *
 * 필수 항목이 빠진 데이터는 뒤 검사가 의미 없으므로 RequiredFields 에서 체인을 멈춘다(stopOnFailure).
 * 나머지 처리자는 문제를 기록하고 다음으로 넘겨, 한 번에 여러 문제를 보고한다.
 *
 * 개선 전(before-patterns)에는 validateConference 안의 if 문이 길게 이어져,
 * 검사 추가·순서 변경·검사별 테스트가 어려웠다.
 */
import { RESEARCH_FIELDS } from '../../../src/domain/conference.ts'
import type { ConferencePatch } from '../types.ts'

export abstract class ValidationHandler {
  private next: ValidationHandler | null = null
  /** true 면 이 처리자가 문제를 찾았을 때 뒤 처리자를 실행하지 않는다 */
  protected stopOnFailure = false
  abstract readonly name: string

  /** 다음 처리자를 연결하고 그 처리자를 돌려준다 (a.setNext(b).setNext(c) 처럼 이어 쓰기) */
  setNext(handler: ValidationHandler): ValidationHandler {
    this.next = handler
    return handler
  }

  handle(c: ConferencePatch, errors: string[] = []): string[] {
    const found = this.check(c)
    errors.push(...found)
    if (found.length > 0 && this.stopOnFailure) return errors
    return this.next ? this.next.handle(c, errors) : errors
  }

  protected abstract check(c: ConferencePatch): string[]
}

/** 화면이 반드시 필요로 하는 항목. 없으면 이후 검사를 하지 않는다 */
export class RequiredFieldsValidator extends ValidationHandler {
  readonly name = 'required'
  protected stopOnFailure = true
  protected check(c: ConferencePatch) {
    const errors: string[] = []
    if (!c.title) errors.push('title 없음')
    if (!c.series) errors.push('series 없음')
    if (!c.year) errors.push('year 없음')
    if (!c.fields?.length) errors.push('fields 없음')
    if (!c.sourceTimezone) errors.push('sourceTimezone 없음')
    return errors
  }
}

export class FieldValuesValidator extends ValidationHandler {
  readonly name = 'values'
  protected check(c: ConferencePatch) {
    const errors: string[] = []
    if (c.year! < 2000 || c.year! > 2100) errors.push('year 범위 오류')
    if (c.fields!.some((f) => !(RESEARCH_FIELDS as readonly string[]).includes(f))) errors.push('알 수 없는 field')
    return errors
  }
}

export class LinkValidator extends ValidationHandler {
  readonly name = 'link'
  protected check(c: ConferencePatch) {
    return !c.link || !/^https?:\/\//.test(c.link) ? ['link 오류'] : []
  }
}

/** 서비스 규칙(D-day, 예상 마감)이 기대하는 마감 데이터 */
export class DeadlinesValidator extends ValidationHandler {
  readonly name = 'deadlines'
  protected check(c: ConferencePatch) {
    const errors: string[] = []
    const deadlines = c.deadlines ?? []
    if (!deadlines.some((d) => d.type === 'paper')) errors.push('논문 마감 항목 없음')
    if (deadlines.some((d) => d.at !== null && Number.isNaN(d.at.getTime()))) errors.push('마감 시각 오류')
    if (deadlines.some((d) => d.estimated) && !c.estimatedFrom) errors.push('예상 마감에 근거 회차(estimatedFrom) 없음')
    return errors
  }
}

/** 규정·일정표가 학회 회차와 어긋나지 않는지 (미래 회차의 규정을 붙이는 실수 방지) */
export class GuidelineValidator extends ValidationHandler {
  readonly name = 'guideline'
  protected check(c: ConferencePatch) {
    const g = c.guideline
    if (!g || !c.year) return []
    const errors: string[] = []
    if (g.edition > c.year) errors.push(`규정 연도(${g.edition})가 학회 연도보다 늦음`)
    if (g.timeline && g.timeline.edition > c.year) errors.push(`일정표 연도(${g.timeline.edition})가 학회 연도보다 늦음`)
    return errors
  }
}

/** 기본 검증 체인: 필수 → 값 → 링크 → 마감 → 규정 */
export function defaultValidationChain(): ValidationHandler {
  const head = new RequiredFieldsValidator()
  head
    .setNext(new FieldValuesValidator())
    .setNext(new LinkValidator())
    .setNext(new DeadlinesValidator())
    .setNext(new GuidelineValidator())
  return head
}
