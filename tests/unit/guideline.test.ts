import { readFile } from 'node:fs/promises'
import { parse as parseYaml } from 'yaml'
import { describe, expect, it } from 'vitest'
import { GuidelineAdapter, type GuidelineEntry } from '../../scripts/sync/adapters/GuidelineAdapter'
import { CcfddlSource } from '../../scripts/sync/sources/CcfddlSource'
import { GuidelineSource } from '../../scripts/sync/sources/GuidelineSource'
import { SyncPipeline } from '../../scripts/sync/SyncPipeline'
import type { CatalogEntry } from '../../scripts/sync/types'
import { entryEndsAt, formatPageLimit, isFromPreviousEdition, timelineStates } from '../../src/domain/guideline'

const utc = (iso: string) => new Date(`${iso}Z`)

describe('formatPageLimit: 페이지 규정 표시', () => {
  it.each([
    [{ main: 8, references: 'unlimited' as const }, '8 pages + unlimited references'],
    [{ main: 8, references: 'included' as const }, '8 pages including references'],
    [{ main: 7, references: 2 }, '7 pages + 2 pages of references'],
    [{ label: 'Extended abstract', main: 5, references: 1 }, 'Extended abstract: 5 pages + 1 page of references'],
    [{ main: 10, references: 'unlimited' as const, recommended: true }, 'up to 10 pages + unlimited references (recommended)'],
    [{ main: null, references: 'unlimited' as const }, 'not specified'],
  ])('%o → %s', (limit, expected) => {
    expect(formatPageLimit(limit)).toBe(expected)
  })
})

describe('isFromPreviousEdition', () => {
  it('규정·일정 연도가 학회 연도보다 이르면 이전 회차 것', () => {
    expect(isFromPreviousEdition({ edition: 2025 }, 2027)).toBe(true)
    expect(isFromPreviousEdition({ edition: 2027 }, 2027)).toBe(false)
  })
})

describe('GuidelineAdapter: 규정 파일 형식 → 공통 형식 (Adapter)', () => {
  const adapter = new GuidelineAdapter()
  const base: GuidelineEntry = {
    edition: 2027,
    source: 'https://roboticsconference.org/information/cfp/',
    checked: '2026-11-28',
    pages: [{ main: 8, references: 'unlimited' }],
  }

  it('공식 일정표: 시각이 있는 행만 UTC로 변환하고, 이름은 원문 그대로 둔다', () => {
    const patch = adapter.adapt('rss27', {
      ...base,
      timeline: {
        edition: 2027,
        source: 'https://roboticsconference.org/',
        timezone: 'AoE',
        entries: [
          { date: '2026-12-04', time: '23:59', event: 'Extended Abstract submission deadline' },
          { date: '2027-02-05', event: 'Decision Stage 1 (Reject or Invitation to Rebuttal)' },
          { date: '2026-11-05', end: '2026-11-18', timezone: 'UTC', event: 'Discussion' },
          { dateText: 'Jul 31 or Aug 4, 2026 (the page lists both)', event: 'Decision notification' },
        ],
      },
    })
    expect(patch.sources).toEqual(['guidelines'])
    expect(patch.guideline?.timeline?.entries).toEqual([
      { event: 'Extended Abstract submission deadline', date: '2026-12-04', timezone: 'AoE', at: utc('2026-12-05T11:59:00') },
      { event: 'Decision Stage 1 (Reject or Invitation to Rebuttal)', date: '2027-02-05', timezone: 'AoE' },
      { event: 'Discussion', date: '2026-11-05', endDate: '2026-11-18', timezone: 'UTC' },
      { event: 'Decision notification', dateText: 'Jul 31 or Aug 4, 2026 (the page lists both)' },
    ])
  })

  it('행의 timezone 이 일정표 기본 시간대보다 우선한다 (ICRA: PST)', () => {
    const patch = adapter.adapt('icra27', {
      ...base,
      timeline: {
        edition: 2027,
        source: 'https://2027.ieee-icra.org/',
        timezone: 'AoE',
        entries: [{ date: '2026-09-16', time: '23:59', timezone: 'UTC-8', event: 'Contributed paper submission deadline' }],
      },
    })
    expect(patch.guideline?.timeline?.entries[0].at).toEqual(utc('2026-09-17T07:59:00'))
  })

  it.each<[Partial<GuidelineEntry>, RegExp]>([
    [{ edition: 1999 }, /edition/],
    [{ source: 'not a url' }, /source URL/],
    [{ checked: '11/28/2026' }, /checked/],
    [{ review: 'open' }, /심사 방식/],
    [{ pages: [{ main: 0, references: 'unlimited' }] }, /페이지 수/],
    [{ pages: [{ main: 8, references: 'some' }] }, /참고문헌 규칙/],
    [{ pages: [], notes: [] }, /하나는 있어야/],
  ])('잘못된 값 %o 는 거절한다', (override, error) => {
    expect(() => adapter.adapt('x27', { ...base, ...override })).toThrow(error)
  })

  it.each<[NonNullable<GuidelineEntry['timeline']>['entries'][number], RegExp]>([
    [{ date: '2026/12/04', event: 'X' }, /YYYY-MM-DD/],
    [{ date: '2026-12-04', time: '11:59pm', event: 'X' }, /HH:MM/],
    [{ date: '2026-12-04', time: '23:59', event: 'X' }, /timezone/],
    [{ date: '2026-12-04', end: '2026-12-01', event: 'X' }, /end 날짜/],
    [{ date: '2026-12-04', dateText: 'Dec 4', event: 'X' }, /함께 쓸 수 없음/],
    [{ date: '2026-12-04', timezone: 'PST', event: 'X' }, /Unknown timezone/],
  ])('잘못된 일정 행 %o 는 거절한다', (row, error) => {
    const timeline = { edition: 2027, source: 'https://x.org', entries: [row] }
    expect(() => adapter.adapt('x27', { ...base, timeline })).toThrow(error)
  })
})

describe('timelineStates: 지난 일정 / 다음 일정 표시', () => {
  const entries = [
    { event: 'Extended abstract', date: '2026-12-04', at: utc('2026-12-05T11:59:00') },
    { event: 'Decision Stage 1', date: '2027-02-05' },
    { event: 'Rebuttal period', dateText: 'Feb 2027' },
    { event: 'Camera-ready', date: '2027-05-14' },
  ]

  it('지난 행은 past, 남은 첫 행만 next, 날짜 미확정은 unknown', () => {
    expect(timelineStates(entries, utc('2026-11-28T00:00:00'))).toEqual(['next', 'upcoming', 'unknown', 'upcoming'])
    expect(timelineStates(entries, utc('2026-12-06T00:00:00'))).toEqual(['past', 'next', 'unknown', 'upcoming'])
  })

  it('날짜만 있는 행은 AoE 기준 그날 끝까지 지나지 않은 것으로 본다', () => {
    expect(entryEndsAt({ event: 'X', date: '2027-02-05' })).toEqual(utc('2027-02-06T11:59:59'))
    expect(entryEndsAt({ event: 'X', date: '2026-11-05', endDate: '2026-11-18' })).toEqual(utc('2026-11-19T11:59:59'))
    expect(entryEndsAt({ event: 'X', dateText: 'TBD' })).toBeNull()
  })
})

describe('seed/guidelines.yml 데이터 검증', () => {
  it('모든 항목이 형식에 맞고, 카탈로그의 학회 20개를 모두 다룬다', async () => {
    const catalog = parseYaml(await readFile('seed/catalog.yml', 'utf8')) as CatalogEntry[]
    const series = new Set(catalog.map((c) => c.series))

    const result = await new GuidelineSource(() => readFile('seed/guidelines.yml', 'utf8')).run({ catalog })
    expect(result.warnings).toEqual([])
    const covered = new Set(result.patches.map((p) => p.id.slice(0, -2)))
    for (const p of result.patches) expect(series.has(p.id.slice(0, -2)), `${p.id} 는 카탈로그에 없는 학회`).toBe(true)
    expect([...series].filter((s) => !covered.has(s))).toEqual([])
  })

  it('일정표의 각 행은 페이지 순서(날짜순)를 크게 벗어나지 않는다', async () => {
    const doc = parseYaml(await readFile('seed/guidelines.yml', 'utf8')) as Record<string, GuidelineEntry>
    for (const [id, g] of Object.entries(doc)) {
      const dates = (g.timeline?.entries ?? []).map((e) => e.date).filter((d): d is string => !!d)
      expect([...dates].sort(), `${id} 일정 순서`).toEqual(dates)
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
