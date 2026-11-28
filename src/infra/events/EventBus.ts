/**
 * Observer 패턴: 앱 내부 이벤트 버스.
 *
 * - Subject(EventBus): 이벤트 종류별로 구독자 목록을 관리하고, publish 시 모두에게 알린다.
 * - Observer(handler): 관심 있는 이벤트만 구독한다. 발행자는 구독자가 누구인지 모른다.
 *
 * 예) BookmarkService 가 "bookmark.removed" 를 발행하면
 *     → 즐겨찾기 목록 상태(useBookmarks)는 항목을 지우고
 *     → 토스트(ToastHost)는 "Removed · Undo" 를 띄운다.
 *     서비스는 화면이 몇 개든 신경 쓰지 않는다.
 */

export type Unsubscribe = () => void

/** 이벤트 이름 → 페이로드 타입 맵 */
export type EventMap = Record<string, unknown>

export class EventBus<E extends EventMap> {
  private readonly handlers = new Map<keyof E, Set<(payload: never) => void>>()

  subscribe<K extends keyof E>(type: K, handler: (payload: E[K]) => void): Unsubscribe {
    let set = this.handlers.get(type)
    if (!set) {
      set = new Set()
      this.handlers.set(type, set)
    }
    set.add(handler as (payload: never) => void)
    return () => {
      set.delete(handler as (payload: never) => void)
    }
  }

  publish<K extends keyof E>(type: K, payload: E[K]): void {
    // 구독자 하나가 예외를 던져도 나머지 구독자에게는 전달한다.
    for (const handler of [...(this.handlers.get(type) ?? [])]) {
      try {
        ;(handler as (p: E[K]) => void)(payload)
      } catch (e) {
        console.error(`[EventBus] "${String(type)}" handler failed`, e)
      }
    }
  }

  listenerCount(type: keyof E): number {
    return this.handlers.get(type)?.size ?? 0
  }
}
