import { describe, expect, it } from 'vitest'
import { CcfddlAdapter, type CcfddlSeries } from '../../scripts/sync/adapters/CcfddlAdapter'
import { CcfddlSource } from '../../scripts/sync/sources/CcfddlSource'
import { OverrideSource } from '../../scripts/sync/sources/OverrideSource'
import { mergePatch, SyncPipeline, validateConference } from '../../scripts/sync/SyncPipeline'
import type { CatalogEntry, ConferencePatch } from '../../scripts/sync/types'
import { nextPaperDeadline, paperDeadline } from '../../src/domain/conference'

const utc = (iso: string) => new Date(`${iso}Z`)

// 아래 YAML은 ccf-deadlines(MIT) 실제 파일 형식을 줄여서 옮긴 것이다.
const CVPR_YAML = `
- title: CVPR
  description: IEEE/CVF Conference on Computer Vision and Pattern Recognition
  sub: AI
  confs:
    - year: 2026
      id: cvpr26
      link: https://cvpr.thecvf.com/Conferences/2026
      timeline:
        - abstract_deadline: '2025-11-07 23:59:59'
          deadline: '2025-11-13 23:59:59'
      timezone: UTC-12
    - year: 2027
      id: cvpr27
      link: https://cvpr.thecvf.com/Conferences/2027
      timeline:
        - abstract_deadline: '2026-11-10 23:59:59'
          deadline: '2026-11-16 23:59:59'
          rebuttal_deadline: '2027-02-01 23:59:59'
      timezone: AoE
      date: June 2027
      place: Somewhere
`
const NIPS_TBD_YAML = `
- title: NeurIPS
  description: Conference on Neural Information Processing Systems
  confs:
    - year: 2027
      id: nips27
      link: https://neurips.cc/
      timeline:
        - abstract_deadline: 'TBD'
          deadline: TBD
      timezone: AoE
`
const TWO_ROUND_YAML = `
- title: WACV
  confs:
    - year: 2027
      id: wacv27
      link: https://wacv2027.thecvf.com/
      timeline:
        - deadline: '2026-06-26 23:59:59'
          comment: Round 1
        - deadline: '2026-09-11 23:59:59'
          decision_deadline: '2026-10-30 23:59:59'
          comment: Round 2
      timezone: AoE
`
const ICCV_BIENNIAL_YAML = `
- title: ICCV
  description: IEEE International Conference on Computer Vision
  confs:
    - year: 2023
      id: iccv23
      link: https://iccv2023.thecvf.com/
      timeline:
        - deadline: '2023-03-08 23:59:59'
      timezone: UTC+0
    - year: 2025
      id: iccv25
      link: https://iccv.thecvf.com/Conferences/2025
      timeline:
        - abstract_deadline: '2025-03-04 09:59:59'
          deadline: '2025-03-08 09:59:59'
      timezone: UTC+0
    - year: 2027
      id: iccv27
      link: https://iccv.thecvf.com/Conferences/2027
      timeline:
        - deadline: 'TBD'
      timezone: AoE
      place: Hong Kong, China
`
const BAD_TZ_YAML = `
- title: BAD
  confs:
    - year: 2027
      id: bad27
      link: https://bad.example/
      timeline:
        - deadline: '2026-12-01 23:59:59'
      timezone: Mars/Olympus
`

const entry = (series: string, ccfddl: string, title = series.toUpperCase()): CatalogEntry => ({
  series,
  title,
  ccfddl,
  fields: ['vision'],
})
const parse = async (yaml: string) => ((await import('yaml')).parse(yaml) as CcfddlSeries[])[0]

describe('CcfddlAdapter: ccf-deadlines 형식 → 공통 형식 (Adapter)', () => {
  const adapter = new CcfddlAdapter()

  it('가장 최근 회차를 고르고, 문서 ID는 카탈로그 시리즈 + 연도', async () => {
    const c = adapter.adapt(await parse(CVPR_YAML), entry('cvpr', 'AI/cvpr', 'CVPR'))
    expect(c.id).toBe('cvpr27')
    expect(c.year).toBe(2027)
    expect(c.title).toBe('CVPR')
    expect(c.fullName).toBe('IEEE/CVF Conference on Computer Vision and Pattern Recognition')
    expect(c.location).toBe('Somewhere')
    expect(c.sources).toEqual(['ccfddl'])
  })

  it('마감 키를 DeadlineType으로 바꾸고, AoE 시각을 UTC로 변환한다', async () => {
    const c = adapter.adapt(await parse(CVPR_YAML), entry('cvpr', 'AI/cvpr'))
    expect(c.deadlines).toEqual([
      { type: 'abstract', at: utc('2026-11-11T11:59:59') },
      { type: 'paper', at: utc('2026-11-17T11:59:59') },
      { type: 'rebuttal', at: utc('2027-02-02T11:59:59') },
    ])
    expect(c.sourceTimezone).toBe('AoE')
  })

  it('ccf의 nips 를 앱 ID neurips 로 바꾼다', async () => {
    const c = adapter.adapt(await parse(NIPS_TBD_YAML), entry('neurips', 'AI/nips', 'NeurIPS'))
    expect(c.id).toBe('neurips27')
  })

  it("'TBD'(따옴표 유무 무관)는 at: null 로 남긴다", async () => {
    const c = adapter.adapt(await parse(NIPS_TBD_YAML), entry('neurips', 'AI/nips'))
    expect(c.deadlines).toEqual([
      { type: 'abstract', at: null },
      { type: 'paper', at: null },
    ])
  })

  it('타임라인이 여러 개면 라운드 번호와 comment 를 붙인다', async () => {
    const c = adapter.adapt(await parse(TWO_ROUND_YAML), entry('wacv', 'AI/wacv'))
    expect(c.deadlines).toEqual([
      { type: 'paper', at: utc('2026-06-27T11:59:59'), round: 1, note: 'Round 1' },
      { type: 'paper', at: utc('2026-09-12T11:59:59'), round: 2, note: 'Round 2' },
      { type: 'notification', at: utc('2026-10-31T11:59:59'), round: 2 },
    ])
  })

  it('최신 회차 논문 마감이 TBD면 직전 회차 마감을 연도만 옮겨 추정한다 (격년 개최)', async () => {
    const c = adapter.adapt(await parse(ICCV_BIENNIAL_YAML), entry('iccv', 'AI/iccv'))
    expect(c.id).toBe('iccv27')
    expect(c.estimatedFrom).toBe('iccv25')
    expect(c.sourceTimezone).toBe('UTC+0') // 근거 회차의 시간대
    expect(c.location).toBe('Hong Kong, China') // 마감 외 정보는 최신 회차 값
    expect(c.deadlines).toEqual([
      { type: 'abstract', at: utc('2027-03-04T09:59:59'), estimated: true },
      { type: 'paper', at: utc('2027-03-08T09:59:59'), estimated: true },
    ])
  })

  it('추정할 이전 회차가 없으면 마감 미정(null) 그대로 둔다', async () => {
    const c = adapter.adapt(await parse(NIPS_TBD_YAML), entry('neurips', 'AI/nips'))
    expect(c.estimatedFrom).toBeUndefined()
    expect(c.deadlines!.every((d) => d.at === null && !d.estimated)).toBe(true)
  })

  it('마감이 발표된 회차는 추정하지 않는다', async () => {
    const c = adapter.adapt(await parse(CVPR_YAML), entry('cvpr', 'AI/cvpr'))
    expect(c.estimatedFrom).toBeUndefined()
    expect(c.deadlines!.some((d) => d.estimated)).toBe(false)
  })

  it('알 수 없는 시간대면 예외를 던진다', async () => {
    const series = await parse(BAD_TZ_YAML)
    expect(() => adapter.adapt(series, entry('bad', 'AI/bad'))).toThrow(/Unknown timezone/)
  })
})

describe('SourceJob: 동기화 순서 고정 (Template Method)', () => {
  const files: Record<string, string> = {
    'AI/cvpr': CVPR_YAML,
    'AI/nips': NIPS_TBD_YAML,
    'AI/bad': BAD_TZ_YAML,
  }
  const fakeFetch = async (url: string) => {
    const path = url.match(/conference\/(.+)\.yml$/)![1]
    if (!(path in files)) throw new Error('HTTP 404')
    return files[path]
  }
  const catalog = [
    entry('cvpr', 'AI/cvpr'),
    entry('neurips', 'AI/nips'),
    entry('bad', 'AI/bad'),
    entry('gone', 'AI/gone'),
  ]

  it('한 항목이 실패해도 나머지는 계속 처리하고, 실패는 경고로 남긴다', async () => {
    const result = await new CcfddlSource(fakeFetch).run({ catalog })
    expect(result.patches.map((p) => p.id)).toEqual(['cvpr27', 'neurips27'])
    expect(result.warnings).toHaveLength(2)
    expect(result.warnings.join('\n')).toMatch(/gone 다운로드 실패/)
    expect(result.warnings.join('\n')).toMatch(/bad 변환 실패/)
  })

  it('첫 번째 주소(raw)가 막히면 두 번째 주소(API)로 받는다', async () => {
    const tried: string[] = []
    const rawBlocked = async (url: string) => {
      tried.push(new URL(url).host)
      if (url.includes('raw.githubusercontent.com')) throw new Error('ENOTFOUND')
      return CVPR_YAML
    }
    const result = await new CcfddlSource(rawBlocked).run({ catalog: [entry('cvpr', 'AI/cvpr')] })
    expect(tried).toEqual(['raw.githubusercontent.com', 'api.github.com'])
    expect(result.patches.map((p) => p.id)).toEqual(['cvpr27'])
    expect(result.warnings).toEqual([])
  })

  it('보정 파일 소스도 같은 순서로 실행된다', async () => {
    const src = new OverrideSource(async () => `
cvpr27:
  location: Seoul
  deadlines:
    - { type: paper, date: '2026-11-20 23:59:59', timezone: UTC-8 }
oops27:
  fields: [biology]
`)
    const result = await src.run({ catalog })
    expect(result.patches).toEqual([
      {
        id: 'cvpr27',
        sources: ['override'],
        location: 'Seoul',
        deadlines: [{ type: 'paper', at: utc('2026-11-21T07:59:59') }],
        sourceTimezone: 'UTC-8',
      },
    ])
    expect(result.warnings[0]).toMatch(/oops27 변환 실패: 알 수 없는 분야/)
  })

  it('빈 보정 파일({})은 아무것도 하지 않는다', async () => {
    const result = await new OverrideSource(async () => '{}').run({ catalog })
    expect(result).toEqual({ source: 'override', patches: [], warnings: [] })
  })
})

describe('SyncPipeline: 소스 우선순위 병합과 최종 검증', () => {
  const catalog = [entry('cvpr', 'AI/cvpr'), entry('neurips', 'AI/nips'), entry('iccv', 'AI/iccv')]
  const ccf = new CcfddlSource(async (url) => (url.includes('cvpr') ? CVPR_YAML : NIPS_TBD_YAML))
  const override = new OverrideSource(async () => `
cvpr27:
  deadlines:
    - { type: paper, date: '2026-11-20 23:59:59', timezone: UTC-8 }
iccv27:
  location: Nowhere
`)

  it('뒤 소스(보정 파일)가 적은 항목만 덮어쓰고 나머지는 유지한다', async () => {
    const report = await new SyncPipeline([ccf, override]).run({ catalog })
    const cvpr = report.conferences.find((c) => c.id === 'cvpr27')!
    expect(cvpr.deadlines).toEqual([{ type: 'paper', at: utc('2026-11-21T07:59:59') }])
    expect(cvpr.sourceTimezone).toBe('UTC-8')
    expect(cvpr.location).toBe('Somewhere') // 보정 파일에 없으므로 ccf 값 유지
    expect(cvpr.sources).toEqual(['ccfddl', 'override'])
  })

  it('기본 소스에 없는 학회에 대한 보정은 적용하지 않고 경고, 누락 학회를 보고한다', async () => {
    const onlyCvpr = new CcfddlSource(async (url) => {
      if (url.includes('cvpr')) return CVPR_YAML
      throw new Error('HTTP 404')
    })
    const report2 = await new SyncPipeline([onlyCvpr, override]).run({ catalog })
    expect(report2.conferences.map((c) => c.id)).toEqual(['cvpr27'])
    expect(report2.missing).toEqual(['neurips', 'iccv'])
    expect(report2.warnings.join('\n')).toMatch(/iccv27: 기본 소스에 없는 학회/)
  })
})

describe('mergePatch / validateConference', () => {
  const base: ConferencePatch = {
    id: 'x27',
    sources: ['ccfddl'],
    series: 'x',
    title: 'X',
    year: 2027,
    fields: ['ml'],
    link: 'https://x.org',
    sourceTimezone: 'AoE',
    deadlines: [{ type: 'paper', at: null }],
  }

  it('보정 파일이 마감을 교체하면 추정 근거(estimatedFrom)를 지운다', () => {
    const estimated = { ...base, estimatedFrom: 'x25' }
    const merged = mergePatch(estimated, {
      id: 'x27',
      sources: ['override'],
      deadlines: [{ type: 'paper', at: utc('2027-03-01T00:00:00') }],
    })
    expect(merged.estimatedFrom).toBeUndefined()
    expect(mergePatch(estimated, { id: 'x27', sources: ['override'], location: 'A' }).estimatedFrom).toBe('x25')
  })

  it('undefined 값은 덮어쓰지 않는다', () => {
    expect(mergePatch(base, { id: 'x27', sources: ['override'], title: undefined }).title).toBe('X')
  })

  it('완전한 학회는 통과, 필수 항목이 빠지면 이유를 돌려준다', () => {
    expect(validateConference(base)).toEqual([])
    expect(validateConference({ ...base, link: 'ftp://x', deadlines: [{ type: 'abstract', at: null }] })).toEqual([
      'link 오류',
      '논문 마감 항목 없음',
    ])
  })
})

describe('paperDeadline / nextPaperDeadline', () => {
  const conf = {
    deadlines: [
      { type: 'paper' as const, at: utc('2026-09-12T11:59:59'), round: 2 },
      { type: 'paper' as const, at: utc('2026-06-27T11:59:59'), round: 1 },
      { type: 'abstract' as const, at: utc('2026-06-01T00:00:00') },
    ],
  }

  it('대표 논문 마감은 가장 이른 라운드', () => {
    expect(paperDeadline(conf)?.round).toBe(1)
  })

  it('다음 논문 마감은 아직 지나지 않은 가장 가까운 라운드, 모두 지났으면 없음', () => {
    expect(nextPaperDeadline(conf, utc('2026-07-01T00:00:00'))?.round).toBe(2)
    expect(nextPaperDeadline(conf, utc('2026-10-01T00:00:00'))).toBeUndefined()
  })

  it('마감 미정만 있으면 대표 마감은 미정 항목', () => {
    expect(paperDeadline({ deadlines: [{ type: 'paper', at: null }] })).toEqual({ type: 'paper', at: null })
  })
})
