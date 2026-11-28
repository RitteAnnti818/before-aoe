import { parse as parseYaml } from 'yaml'
import { CcfddlAdapter, type CcfddlSeries } from '../adapters/CcfddlAdapter.ts'
import { SourceJob } from '../SourceJob.ts'
import type { CatalogEntry, ConferencePatch, FetchText, SyncContext } from '../types.ts'

type Raw = Array<{ entry: CatalogEntry; text: string }>
type Item = { entry: CatalogEntry; series: CcfddlSeries }

/** ccf-deadlines (https://github.com/ccfddl/ccf-deadlines, MIT) — 1순위 소스 */
export class CcfddlSource extends SourceJob<Raw, Item> {
  readonly name = 'ccfddl'
  private readonly fetchText: FetchText
  private readonly adapter = new CcfddlAdapter()

  constructor(fetchText: FetchText) {
    super()
    this.fetchText = fetchText
  }

  static fileUrl(path: string) {
    // raw.githubusercontent.com 이 막힌 네트워크가 있어 GitHub API(raw 응답)를 사용한다.
    return `https://api.github.com/repos/ccfddl/ccf-deadlines/contents/conference/${path}.yml`
  }

  protected async fetch(ctx: SyncContext): Promise<Raw> {
    const results = await Promise.all(
      ctx.catalog.map(async (entry) => {
        try {
          return { entry, text: await this.fetchText(CcfddlSource.fileUrl(entry.ccfddl)) }
        } catch (e) {
          this.warn(`${entry.series} 다운로드 실패: ${(e as Error).message}`)
          return null
        }
      }),
    )
    return results.filter((r): r is Raw[number] => r !== null)
  }

  protected parse(raw: Raw): Item[] {
    return raw.flatMap(({ entry, text }) => {
      const doc = parseYaml(text) as CcfddlSeries[] | CcfddlSeries
      const series = Array.isArray(doc) ? doc[0] : doc
      if (!series) {
        this.warn(`${entry.series}: 파일이 비어 있습니다`)
        return []
      }
      return [{ entry, series }]
    })
  }

  protected transform(item: Item): ConferencePatch {
    return this.adapter.adapt(item.series, item.entry)
  }

  protected describe(item: Item) {
    return item.entry.series
  }
}
