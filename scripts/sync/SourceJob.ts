import type { ConferencePatch, SourceResult, SyncContext } from './types.ts'

/**
 * Template Method: 모든 데이터 소스의 동기화 순서를 고정한다.
 *
 *   run() = fetch → parse → (항목마다) transform → validate → 결과
 *
 * - 순서와 오류 처리(항목 하나가 실패해도 나머지는 계속)는 이 클래스가 책임진다.
 * - 소스마다 다른 부분(어디서 받는지, 어떤 형식인지, 어떻게 변환하는지)만 하위 클래스가 구현한다.
 */
export abstract class SourceJob<TRaw, TItem> {
  abstract readonly name: string

  private warnings: string[] = []

  /** 템플릿 메서드. 하위 클래스는 재정의하지 않는다. */
  async run(ctx: SyncContext): Promise<SourceResult> {
    this.warnings = []
    const raw = await this.fetch(ctx)
    const items = this.parse(raw)

    const patches: ConferencePatch[] = []
    for (const item of items) {
      let patch: ConferencePatch | null
      try {
        patch = this.transform(item, ctx)
      } catch (e) {
        this.warn(`${this.describe(item)} 변환 실패: ${(e as Error).message}`)
        continue
      }
      if (!patch) continue

      const errors = this.validate(patch)
      if (errors.length > 0) {
        this.warn(`${patch.id} 검증 실패: ${errors.join(', ')}`)
        continue
      }
      patches.push(patch)
    }
    return { source: this.name, patches, warnings: [...this.warnings] }
  }

  /** 1단계: 원본 데이터를 가져온다 (네트워크·파일). */
  protected abstract fetch(ctx: SyncContext): Promise<TRaw>

  /** 2단계: 원본을 항목 목록으로 나눈다. */
  protected abstract parse(raw: TRaw): TItem[]

  /** 3단계: 항목 하나를 공통 형식 조각으로 변환한다. 건너뛸 항목이면 null. */
  protected abstract transform(item: TItem, ctx: SyncContext): ConferencePatch | null

  /** 4단계(훅): 소스 단계의 기본 검증. 필요하면 하위 클래스가 확장한다. */
  protected validate(patch: ConferencePatch): string[] {
    const errors: string[] = []
    if (!/^[a-z0-9-]+\d{2}$/.test(patch.id)) errors.push(`잘못된 id "${patch.id}"`)
    for (const d of patch.deadlines ?? []) {
      if (d.at !== null && Number.isNaN(d.at.getTime())) errors.push(`${d.type} 마감 시각이 올바르지 않음`)
    }
    return errors
  }

  /** 경고 메시지에 쓸 항목 이름 (훅) */
  protected describe(item: TItem): string {
    return String(item)
  }

  protected warn(message: string) {
    this.warnings.push(`[${this.name}] ${message}`)
  }
}
