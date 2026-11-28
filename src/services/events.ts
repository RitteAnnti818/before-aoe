import type { Bookmark } from '../domain/bookmark'
import { EventBus } from '../infra/events/EventBus'

/** 앱에서 주고받는 이벤트와 페이로드 */
export interface AppEvents {
  [key: string]: unknown
  /** 즐겨찾기 상태가 서버에 저장된 뒤 발행. bookmark 가 null 이면 해제됨 */
  'bookmark.changed': { confId: string; bookmark: Bookmark | null }
  /** 사용자에게 보여줄 알림. undoCommandId 가 있으면 "Undo" 버튼을 붙인다 */
  toast: { kind: 'success' | 'error'; message: string; undoCommandId?: string }
}

export type AppEventBus = EventBus<AppEvents>

export const createEventBus = (): AppEventBus => new EventBus<AppEvents>()
