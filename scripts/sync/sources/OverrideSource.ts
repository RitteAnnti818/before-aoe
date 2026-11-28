import { parse as parseYaml } from 'yaml'
import { OverrideAdapter, type OverrideEntry } from '../adapters/OverrideAdapter.ts'
import { SourceJob } from '../SourceJob.ts'
import type { ConferencePatch } from '../types.ts'

type Item = [id: string, entry: OverrideEntry]

/** seed/overrides.yml — 공식 사이트에서 확인한 값. 우선순위 최상위 */
export class OverrideSource extends SourceJob<string, Item> {
  readonly name = 'override'
  private readonly readText: () => Promise<string>
  private readonly adapter = new OverrideAdapter()

  constructor(readText: () => Promise<string>) {
    super()
    this.readText = readText
  }

  protected fetch() {
    return this.readText()
  }

  protected parse(raw: string): Item[] {
    const doc = (parseYaml(raw) ?? {}) as Record<string, OverrideEntry>
    return Object.entries(doc)
  }

  protected transform([id, entry]: Item): ConferencePatch {
    return this.adapter.adapt(id, entry)
  }

  protected describe([id]: Item) {
    return id
  }
}
