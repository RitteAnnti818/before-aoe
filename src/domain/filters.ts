/**
 * Composite 패턴: 학회 필터 조건을 트리로 조합한다.
 *
 * - Component: ConferenceSpec (isSatisfiedBy, describe)
 * - Leaf: FieldIs, TextMatches, HasOpenDeadline, IsBookmarked — 조건 하나
 * - Composite: AllOf(모두 만족), AnyOf(하나라도 만족) — 자식 조건(Leaf 또는 Composite)을 묶는다
 *
 * 예) 화면 필터 "Vision 또는 AI/ML + 'seoul' 검색 + 마감 남은 것만"
 *     AllOf[ AnyOf[FieldIs(vision), FieldIs(ml)], TextMatches('seoul'), HasOpenDeadline ]
 *
 * 개선 전(before-patterns)에는 matchesFilter 안의 if 문이 조건마다 늘어났다.
 * 이제 새 필터는 Leaf 클래스 하나를 추가하고 specFromFilter 에 연결하기만 하면 된다.
 */
import { RESEARCH_FIELD_LABELS, nextPaperDeadline, type Conference, type ResearchField } from './conference'

/** 필터 판단에 필요한, 학회 밖의 사용자 상태 */
export interface FilterContext {
  now: Date
  bookmarked: ReadonlySet<string>
}

export interface ConferenceSpec {
  isSatisfiedBy(c: Conference, ctx: FilterContext): boolean
  /** 화면에 보여줄 조건 설명. 조건이 없으면 빈 문자열 */
  describe(): string
}

// ───────── Leaf ─────────

export class FieldIs implements ConferenceSpec {
  private readonly field: ResearchField
  constructor(field: ResearchField) {
    this.field = field
  }
  isSatisfiedBy(c: Conference) {
    return c.fields.includes(this.field)
  }
  describe() {
    return RESEARCH_FIELD_LABELS[this.field]
  }
}

export class TextMatches implements ConferenceSpec {
  private readonly query: string
  constructor(query: string) {
    this.query = query.trim().toLowerCase()
  }
  isSatisfiedBy(c: Conference) {
    return [c.title, c.fullName, c.location ?? '', c.id].some((s) => s.toLowerCase().includes(this.query))
  }
  describe() {
    return `"${this.query}"`
  }
}

/** 확정·예상 마감이 아직 남은 학회 */
export class HasOpenDeadline implements ConferenceSpec {
  isSatisfiedBy(c: Conference, ctx: FilterContext) {
    return nextPaperDeadline(c, ctx.now) !== undefined
  }
  describe() {
    return 'open deadlines'
  }
}

export class IsBookmarked implements ConferenceSpec {
  isSatisfiedBy(c: Conference, ctx: FilterContext) {
    return ctx.bookmarked.has(c.id)
  }
  describe() {
    return 'bookmarked'
  }
}

// ───────── Composite ─────────

/** 자식이 모두 만족해야 통과. 자식이 없으면 항상 통과 */
export class AllOf implements ConferenceSpec {
  private readonly children: ConferenceSpec[]
  constructor(children: ConferenceSpec[]) {
    this.children = children
  }
  isSatisfiedBy(c: Conference, ctx: FilterContext) {
    return this.children.every((s) => s.isSatisfiedBy(c, ctx))
  }
  describe() {
    return this.children
      .map((s) => s.describe())
      .filter(Boolean)
      .join(' · ')
  }
}

/** 자식 중 하나라도 만족하면 통과. 자식이 없으면 항상 통과 */
export class AnyOf implements ConferenceSpec {
  private readonly children: ConferenceSpec[]
  constructor(children: ConferenceSpec[]) {
    this.children = children
  }
  isSatisfiedBy(c: Conference, ctx: FilterContext) {
    return this.children.length === 0 || this.children.some((s) => s.isSatisfiedBy(c, ctx))
  }
  describe() {
    return this.children.map((s) => s.describe()).join(' or ')
  }
}

// ───────── 화면 필터 → 조건 트리 ─────────

export interface ConferenceFilter {
  fields: ResearchField[] // 비어 있으면 전체
  query: string
  openOnly: boolean // 마감이 남은(확정·예상) 학회만
  bookmarkedOnly: boolean // 즐겨찾기한 학회만
}

export const EMPTY_FILTER: ConferenceFilter = { fields: [], query: '', openOnly: false, bookmarkedOnly: false }

export function specFromFilter(f: ConferenceFilter): ConferenceSpec {
  const parts: ConferenceSpec[] = []
  if (f.fields.length) parts.push(new AnyOf(f.fields.map((x) => new FieldIs(x))))
  if (f.query.trim()) parts.push(new TextMatches(f.query))
  if (f.openOnly) parts.push(new HasOpenDeadline())
  if (f.bookmarkedOnly) parts.push(new IsBookmarked())
  return new AllOf(parts)
}
