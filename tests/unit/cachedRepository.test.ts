import { describe, expect, it } from 'vitest'
import type { ConferenceRepository } from '../../src/data/ConferenceRepository'
import { CACHE_KEY, CachedConferenceRepository, type KeyValueStore } from '../../src/data/decorators/CachedConferenceRepository'
import type { Conference } from '../../src/domain/conference'

const conf: Conference = {
  id: 'rss27',
  series: 'rss',
  title: 'RSS',
  fullName: 'Robotics: Science and Systems',
  year: 2027,
  fields: ['robotics'],
  deadlines: [{ type: 'paper', at: new Date('2026-12-05T11:59:59Z') }],
  sourceTimezone: 'AoE',
  link: 'https://roboticsconference.org/',
  sources: ['ccfddl'],
  guideline: {
    edition: 2027,
    pages: [],
    notes: [],
    source: 'https://x.org',
    checked: '2026-11-28',
    timeline: { edition: 2027, source: 'https://x.org', entries: [{ event: 'E', date: '2027-02-05', at: new Date('2027-02-06T11:59:00Z') }] },
  },
}

/** 호출 횟수를 세는 안쪽 저장소 */
class CountingRepo implements ConferenceRepository {
  calls = 0
  fail = false
  async listActive() {
    this.calls++
    if (this.fail) throw new Error('offline')
    return [conf]
  }
}

class MapStore implements KeyValueStore {
  map = new Map<string, string>()
  getItem = (k: string) => this.map.get(k) ?? null
  setItem = (k: string, v: string) => void this.map.set(k, v)
  removeItem = (k: string) => void this.map.delete(k)
}

describe('CachedConferenceRepository (Decorator)', () => {
  it('같은 인터페이스로 감싸고, TTL 안에서는 안쪽 저장소를 다시 읽지 않는다', async () => {
    let now = 0
    const inner = new CountingRepo()
    const repo: ConferenceRepository = new CachedConferenceRepository(inner, new MapStore(), 1000, () => now)
    await repo.listActive()
    now = 999
    await repo.listActive()
    expect(inner.calls).toBe(1)
    now = 1000
    await repo.listActive()
    expect(inner.calls).toBe(2)
  })

  it('새로고침(새 인스턴스)해도 브라우저 저장소 캐시를 쓰고, Date 를 되살린다', async () => {
    const store = new MapStore()
    const inner = new CountingRepo()
    await new CachedConferenceRepository(inner, store, 1000, () => 0).listActive()

    const afterReload = new CachedConferenceRepository(inner, store, 1000, () => 500)
    const [c] = await afterReload.listActive()
    expect(inner.calls).toBe(1)
    expect(c.deadlines[0].at).toEqual(new Date('2026-12-05T11:59:59Z'))
    expect(c.guideline?.timeline?.entries[0].at).toBeInstanceOf(Date)
  })

  it('동시에 여러 번 요청해도 안쪽 저장소는 한 번만 읽는다', async () => {
    const inner = new CountingRepo()
    const repo = new CachedConferenceRepository(inner, null)
    await Promise.all([repo.listActive(), repo.listActive(), repo.listActive()])
    expect(inner.calls).toBe(1)
  })

  it('손상된 캐시·저장소 오류는 무시하고 안쪽 저장소에서 읽는다', async () => {
    const store = new MapStore()
    store.setItem(CACHE_KEY, '{broken json')
    const inner = new CountingRepo()
    expect(await new CachedConferenceRepository(inner, store).listActive()).toHaveLength(1)

    const throwing: KeyValueStore = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {},
    }
    expect(await new CachedConferenceRepository(new CountingRepo(), throwing).listActive()).toHaveLength(1)
  })

  it('읽기 실패는 그대로 알리고(캐시에 저장하지 않음), 다음 요청에서 다시 시도한다', async () => {
    const inner = new CountingRepo()
    inner.fail = true
    const repo = new CachedConferenceRepository(inner, new MapStore())
    await expect(repo.listActive()).rejects.toThrow('offline')
    inner.fail = false
    expect(await repo.listActive()).toHaveLength(1)
    expect(inner.calls).toBe(2)
  })

  it('invalidate 하면 다음 요청에서 다시 읽는다', async () => {
    const inner = new CountingRepo()
    const repo = new CachedConferenceRepository(inner, new MapStore())
    await repo.listActive()
    repo.invalidate()
    await repo.listActive()
    expect(inner.calls).toBe(2)
  })
})
