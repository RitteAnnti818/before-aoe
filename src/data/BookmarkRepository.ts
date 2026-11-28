import type { Bookmark } from '../domain/bookmark'

/** 즐겨찾기 저장소 계약. 모든 메서드는 서버 저장이 끝난 뒤에 resolve 된다. */
export interface BookmarkRepository {
  list(uid: string): Promise<Bookmark[]>
  add(uid: string, confId: string): Promise<Bookmark>
  remove(uid: string, confId: string): Promise<void>
  updateMemo(uid: string, confId: string, memo: string): Promise<void>
}
