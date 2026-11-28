import { describe, expect, it } from 'vitest'
import { validateConference } from '../../scripts/sync/SyncPipeline'
import type { ConferencePatch } from '../../scripts/sync/types'
import { staleConferenceIds } from '../../scripts/sync/writers/staleConferences'
import type { Conference } from '../../src/domain/conference'
import {
  DeadlinesValidator,
  GuidelineValidator,
  LinkValidator,
  RequiredFieldsValidator,
  ValidationHandler,
  defaultValidationChain,
} from '../../scripts/sync/validation/ValidationChain'

const valid: ConferencePatch = {
  id: 'rss27',
  sources: ['ccfddl'],
  series: 'rss',
  title: 'RSS',
  year: 2027,
  fields: ['robotics'],
  link: 'https://roboticsconference.org/',
  sourceTimezone: 'AoE',
  deadlines: [{ type: 'paper', at: new Date('2026-12-05T11:59:59Z') }],
}

describe('staleConferenceIds: 예전 회차 비활성화 대상', () => {
  const written = [{ id: 'cvpr27', series: 'cvpr' }] as Conference[]

  it('같은 시리즈의 새 회차로 교체된 문서만 비활성화한다', () => {
    const active = [
      { id: 'cvpr26', series: 'cvpr' }, // 새 회차 cvpr27 로 교체됨 → 비활성화
      { id: 'cvpr27', series: 'cvpr' }, // 이번에 저장됨
      { id: 'rss27', series: 'rss' }, // 이번 동기화에서 다운로드 실패 → 유지
    ]
    expect(staleConferenceIds(active, written)).toEqual(['cvpr26'])
  })

  it('series 정보가 없는 문서는 건드리지 않는다', () => {
    expect(staleConferenceIds([{ id: 'old', series: undefined }], written)).toEqual([])
  })
})

describe('검증 체인 (Chain of Responsibility)', () => {
  it('올바른 데이터는 모든 처리자를 통과한다', () => {
    expect(defaultValidationChain().handle(valid)).toEqual([])
  })

  it('필수 항목이 없으면 RequiredFields 에서 멈춰 뒤 검사를 하지 않는다', () => {
    const errors = defaultValidationChain().handle({ ...valid, title: undefined, link: 'ftp://x', deadlines: [] })
    expect(errors).toEqual(['title 없음'])
  })

  it('나머지 처리자는 문제를 기록하고 다음으로 넘겨 여러 문제를 한 번에 보고한다', () => {
    const errors = defaultValidationChain().handle({
      ...valid,
      year: 2200,
      link: 'ftp://x',
      deadlines: [{ type: 'paper', at: new Date('2027-01-01'), estimated: true }],
    })
    expect(errors).toEqual(['year 범위 오류', 'link 오류', '예상 마감에 근거 회차(estimatedFrom) 없음'])
  })

  it('미래 회차의 규정·일정표를 붙이는 실수를 잡는다', () => {
    const errors = new GuidelineValidator().handle({
      ...valid,
      guideline: {
        edition: 2028,
        pages: [],
        notes: [],
        source: 'https://x.org',
        checked: '2026-11-28',
        timeline: { edition: 2028, source: 'https://x.org', entries: [] },
      },
    })
    expect(errors).toEqual(['규정 연도(2028)가 학회 연도보다 늦음', '일정표 연도(2028)가 학회 연도보다 늦음'])
  })

  it('처리자를 추가하거나 순서를 바꿔 체인을 새로 구성할 수 있다', () => {
    class NoWorkshopValidator extends ValidationHandler {
      readonly name = 'no-workshop'
      protected check(c: ConferencePatch) {
        return c.title?.toLowerCase().includes('workshop') ? ['워크숍은 다루지 않음'] : []
      }
    }
    const head = new LinkValidator()
    head.setNext(new NoWorkshopValidator()).setNext(new DeadlinesValidator())
    expect(head.handle({ ...valid, title: 'RSS Workshop', link: 'x', deadlines: [] })).toEqual([
      'link 오류',
      '워크숍은 다루지 않음',
      '논문 마감 항목 없음',
    ])
  })

  it('validateConference 는 기본 체인을 쓰고, 다른 체인을 주입할 수 있다', () => {
    expect(validateConference({ ...valid, link: 'bad' })).toEqual(['link 오류'])
    expect(validateConference({ ...valid, link: 'bad' }, new RequiredFieldsValidator())).toEqual([])
  })
})
