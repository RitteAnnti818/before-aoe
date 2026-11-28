import type { Bookmark } from '../../domain/bookmark'
import type { BookmarkRepository } from '../BookmarkRepository'

/**
 * BookmarkRepository 의 메모리 구현 (테스트·데모용).
 * Firestore 구현과 같은 인터페이스라 서비스 코드를 고치지 않고 바꿔 끼울 수 있다 (Repository 패턴).
 * failNext() 로 다음 호출을 실패시켜 오류 처리 경로를 검증할 수 있다.
 */
export class InMemoryBookmarkRepository implements BookmarkRepository {
  private readonly store = new Map<string, Map<string, Bookmark>>()
  private failures = 0
  readonly calls: string[] = []

  failNext(times = 1) {
    this.failures = times
  }

  private check(op: string) {
    this.calls.push(op)
    if (this.failures > 0) {
      this.failures--
      throw new Error(`simulated failure: ${op}`)
    }
  }

  private col(uid: string) {
    let m = this.store.get(uid)
    if (!m) {
      m = new Map()
      this.store.set(uid, m)
    }
    return m
  }

  async list(uid: string) {
    this.check('list')
    return [...this.col(uid).values()].map((b) => ({ ...b }))
  }

  async add(uid: string, confId: string) {
    this.check(`add:${confId}`)
    const b: Bookmark = { confId, memo: '', createdAt: new Date() }
    this.col(uid).set(confId, b)
    return { ...b }
  }

  async remove(uid: string, confId: string) {
    this.check(`remove:${confId}`)
    this.col(uid).delete(confId)
  }

  async updateMemo(uid: string, confId: string, memo: string) {
    this.check(`updateMemo:${confId}`)
    const b = this.col(uid).get(confId)
    if (!b) throw new Error('not found')
    this.col(uid).set(confId, { ...b, memo })
  }
}
