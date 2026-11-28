import { parse as parseYaml } from 'yaml'
import { GuidelineAdapter, type GuidelineEntry } from '../adapters/GuidelineAdapter.ts'
import { SourceJob } from '../SourceJob.ts'
import type { ConferencePatch } from '../types.ts'

type Item = [id: string, entry: GuidelineEntry]

/** seed/guidelines.yml — 공식 CFP에서 직접 조사한 투고 규정 */
export class GuidelineSource extends SourceJob<string, Item> {
  readonly name = 'guidelines'
  private readonly readText: () => Promise<string>
  private readonly adapter = new GuidelineAdapter()

  constructor(readText: () => Promise<string>) {
    super()
    this.readText = readText
  }

  protected fetch() {
    return this.readText()
  }

  protected parse(raw: string): Item[] {
    return Object.entries((parseYaml(raw) ?? {}) as Record<string, GuidelineEntry>)
  }

  protected transform([id, entry]: Item): ConferencePatch {
    return this.adapter.adapt(id, entry)
  }

  protected describe([id]: Item) {
    return id
  }
}
