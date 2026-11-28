/**
 * Decorator 패턴: ConferenceRepository 에 캐시를 덧씌운다.
 *
 * - Component: ConferenceRepository 인터페이스
 * - ConcreteComponent: FirestoreConferenceRepository (실제 읽기)
 * - Decorator: CachedConferenceRepository — 같은 인터페이스를 구현하고 안쪽 저장소를 감싼다.
 *
 * 학회 데이터는 주 1회 동기화되므로 매 화면 진입마다 Firestore 를 읽을 필요가 없다.
 *   1) 메모리 캐시 → 2) 브라우저 저장소(localStorage) 캐시 → 3) 안쪽 저장소 순서로 찾는다.
 * 화면 코드와 Firestore 구현은 그대로 두고, main.tsx 에서 한 번 감싸기만 하면 된다.
 */
import type { Conference } from '../../domain/conference'
import type { ConferenceRepository } from '../ConferenceRepository'

/** localStorage 와 같은 모양의 저장소 (테스트에서 가짜로 교체) */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface CacheEntry {
  savedAt: number
  data: Conference[]
}

export const CACHE_KEY = 'conftrack:conferences:v1'

/** JSON 으로 저장한 Date("at", "createdAt")를 다시 Date 로 되살린다 */
const reviveDates = (key: string, value: unknown) =>
  (key === 'at' || key === 'createdAt') && typeof value === 'string' ? new Date(value) : value

export class CachedConferenceRepository implements ConferenceRepository {
  private readonly inner: ConferenceRepository
  private readonly storage: KeyValueStore | null
  private readonly ttlMs: number
  private readonly clock: () => number
  private memory: CacheEntry | null = null
  /** 동시에 여러 화면이 요청해도 안쪽 저장소는 한 번만 읽는다 */
  private inflight: Promise<Conference[]> | null = null

  constructor(inner: ConferenceRepository, storage: KeyValueStore | null, ttlMs = 60 * 60_000, clock = () => Date.now()) {
    this.inner = inner
    this.storage = storage
    this.ttlMs = ttlMs
    this.clock = clock
  }

  async listActive(): Promise<Conference[]> {
    const cached = this.fresh(this.memory) ?? this.fresh(this.readStorage())
    if (cached) {
      this.memory = cached
      return cached.data
    }
    this.inflight ??= this.inner
      .listActive()
      .then((data) => {
        this.memory = { savedAt: this.clock(), data }
        this.writeStorage(this.memory)
        return data
      })
      .finally(() => {
        this.inflight = null
      })
    return this.inflight
  }

  /** 캐시를 비워 다음 요청에서 다시 읽게 한다 */
  invalidate() {
    this.memory = null
    try {
      this.storage?.removeItem(CACHE_KEY)
    } catch {
      /* 저장소를 쓸 수 없는 환경이면 무시 */
    }
  }

  private fresh(entry: CacheEntry | null): CacheEntry | null {
    return entry && this.clock() - entry.savedAt < this.ttlMs ? entry : null
  }

  private readStorage(): CacheEntry | null {
    try {
      const raw = this.storage?.getItem(CACHE_KEY)
      if (!raw) return null
      const entry = JSON.parse(raw, reviveDates) as CacheEntry
      return Array.isArray(entry.data) && typeof entry.savedAt === 'number' ? entry : null
    } catch {
      return null // 손상된 캐시·접근 불가 → 캐시 없음으로 처리
    }
  }

  private writeStorage(entry: CacheEntry) {
    try {
      this.storage?.setItem(CACHE_KEY, JSON.stringify(entry))
    } catch {
      /* 저장 공간 부족·비공개 모드 → 메모리 캐시만 사용 */
    }
  }
}

/** 브라우저 localStorage 를 안전하게 얻는다. 접근이 막힌 환경이면 null */
export function browserStorage(): KeyValueStore | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}
