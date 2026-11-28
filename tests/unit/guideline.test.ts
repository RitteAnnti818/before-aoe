import { readFile } from 'node:fs/promises'
import { parse as parseYaml } from 'yaml'
import { describe, expect, it } from 'vitest'
import { GuidelineAdapter } from '../../scripts/sync/adapters/GuidelineAdapter'
import { GuidelineSource } from '../../scripts/sync/sources/GuidelineSource'
import { CcfddlSource } from '../../scripts/sync/sources/CcfddlSource'
import { SyncPipeline } from '../../scripts/sync/SyncPipeline'
import type { CatalogEntry } from '../../scripts/sync/types'
import { formatPageLimit, isFromPreviousEdition } from '../../src/domain/guideline'

const utc = (iso: string) => new Date(`${iso}Z`)

describe('formatPageLimit: 페이지 규정 표시', () => {
  it.each([
    [{ main: 8, references: 'unlimited' as const }, '8 pages + unlimited references'],
    [{ main: 8, references: 'included' as const }, '8 pages including references'],
    [{ main: 7, references: 2 }, '7 pages + 2 pages of references'],
    [{ label: 'Stage 1 (extended abstract)', main: 5, references: 1 }, 'Stage 1 (extended abstract): 5 pages + 1 page of references'],
    [{ main: 10, references: 'unlimited' as const, recommended: true }, 'up to 10 pages + unlimited references (recommended)'],
    [{ main: null, references: 'unlimited' as const }, 'not specified'],
  ])('%o → %s', (limit, expected) => {
    expect(formatPageLimit(limit)).toBe(expected)
  })
})

describe('isFromPreviousEdition', () => {
  it('규정 연도가 학회 연도보다 이르면 직전 회차 규정', () => {
    const g = { edition: 2025, pages: [], stages: [], notes: [], source: 'https://x', checked: '2026-11-28' }
    expect(isFromPreviousEdition(g, 2027)).toBe(true)
    expect(isFromPreviousEdition({ ...g, edition: 2027 }, 2027)).toBe(false)
  })
})

describe('GuidelineAdapter: 규정 파일 형식 → 공통 형식 (Adapter)', () => {
  const adapter = new GuidelineAdapter()
  const base = { edition: 2027, source: 'https://roboticsconference.org/information/cfp/', checked: '2026-11-28' }

  it('RSS 2단계 심사: 단계 날짜를 UTC로 변환한다', () => {
    const patch = adapter.adapt('rss27', {
      ...base,
      pages: [
        { label: 'Stage 1', main: 5, references: 1 },
        { label: 'Stage 2', main: 8, references: 'unlimited' },
      ],
      stages: [
        { name: 'Stage 1' },
        { name: 'Stage 2', date: '2027-04-16 23:59:59', timezone: 'AoE' },
      ],
    })
    expect(patch.sources).toEqual(['guidelines'])
    expect(patch.guideline?.pages).toEqual([
      { label: 'Stage 1', main: 5, references: 1 },
      { label: 'Stage 2', main: 8, references: 'unlimited' },
    ])
    expect(patch.guideline?.stages).toEqual([{ name: 'Stage 1' }, { name: 'Stage 2', at: utc('2027-04-17T11:59:59') }])
    expect(patch.guideline?.notes).toEqual([])
  })

  it.each([
    [{ edition: 1999 }, /edition/],
    [{ source: 'not a url' }, /source URL/],
    [{ checked: '11/28/2026' }, /checked/],
    [{ review: 'open' }, /심사 방식/],
    [{ pages: [{ main: 0, references: 'unlimited' }] }, /페이지 수/],
    [{ pages: [{ main: 8, references: 'some' }] }, /참고문헌 규칙/],
    [{ stages: [{ name: 'X', date: '2027-01-01' }] }, /timezone/],
  ])('잘못된 값 %o 는 거절한다', (override, error) => {
    expect(() => adapter.adapt('x27', { ...base, ...override } as never)).toThrow(error)
  })
})

describe('seed/guidelines.yml 데이터 검증', () => {
  it('모든 항목이 형식에 맞고, 카탈로그의 학회만 가리킨다', async () => {
    const catalog = parseYaml(await readFile('seed/catalog.yml', 'utf8')) as CatalogEntry[]
    const series = new Set(catalog.map((c) => c.series))

    const result = await new GuidelineSource(() => readFile('seed/guidelines.yml', 'utf8')).run({ catalog })
    expect(result.warnings).toEqual([])
    expect(result.patches.length).toBeGreaterThanOrEqual(19)
    for (const p of result.patches) {
      expect(series.has(p.id.slice(0, -2)), `${p.id} 는 카탈로그에 없는 학회`).toBe(true)
      expect(p.guideline!.pages.length, `${p.id} 페이지 규정 없음`).toBeGreaterThan(0)
    }
  })
})

describe('SyncPipeline: 규정이 학회 정보에 합쳐진다', () => {
  const CVPR = `
- title: CVPR
  description: CVPR
  confs:
    - year: 2027
      id: cvpr27
      link: https://cvpr.thecvf.com/
      timeline:
        - deadline: '2026-11-16 23:59:59'
      timezone: AoE
`
  it('같은 ID의 학회에 guideline 이 붙고, 출처 목록에 guidelines 가 추가된다', async () => {
    const catalog: CatalogEntry[] = [{ series: 'cvpr', title: 'CVPR', ccfddl: 'AI/cvpr', fields: ['vision'] }]
    const guidelines = new GuidelineSource(
      async () => `
cvpr27:
  edition: 2025
  source: https://cvpr.thecvf.com/Conferences/2025/AuthorGuidelines
  checked: '2026-11-28'
  pages: [{ main: 8, references: unlimited }]
`,
    )
    const report = await new SyncPipeline([new CcfddlSource(async () => CVPR), guidelines]).run({ catalog })
    const cvpr = report.conferences[0]
    expect(cvpr.sources).toEqual(['ccfddl', 'guidelines'])
    expect(cvpr.guideline?.edition).toBe(2025)
    expect(cvpr.deadlines).toEqual([{ type: 'paper', at: utc('2026-11-17T11:59:59') }]) // 마감은 그대로
  })
})
