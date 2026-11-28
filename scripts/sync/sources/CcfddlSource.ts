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

  /**
   * 받을 주소 후보. 앞에서부터 시도한다.
   * 1) raw.githubusercontent.com: 호출 한도 없음. 단 일부 네트워크에서 차단됨
   * 2) GitHub API(raw 응답): 어디서나 되지만 비로그인 시 시간당 60회 한도
   */
  static fileUrls(path: string) {
    return [
      `https://raw.githubusercontent.com/ccfddl/ccf-deadlines/main/conference/${path}.yml`,
      `https://api.github.com/repos/ccfddl/ccf-deadlines/contents/conference/${path}.yml`,
    ]
  }

  protected async fetch(ctx: SyncContext): Promise<Raw> {
    const results = await Promise.all(
      ctx.catalog.map(async (entry) => {
        const errors: string[] = []
        for (const url of CcfddlSource.fileUrls(entry.ccfddl)) {
          try {
            return { entry, text: await this.fetchText(url) }
          } catch (e) {
            errors.push(`${new URL(url).host}: ${(e as Error).message}`)
          }
        }
        this.warn(`${entry.series} 다운로드 실패 (${errors.join(' / ')})`)
        return null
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
