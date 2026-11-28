/** 관심 학회 즐겨찾기. 경로: users/{uid}/bookmarks/{confId} */
export interface Bookmark {
  confId: string
  memo: string
  createdAt: Date | null
}

export const MEMO_MAX_LENGTH = 200

/** 메모 입력 검사. 문제가 없으면 null. (Security Rules 에도 같은 제한이 있다) */
export function validateMemo(memo: string): string | null {
  if (memo.length > MEMO_MAX_LENGTH) return `Note must be ${MEMO_MAX_LENGTH} characters or fewer.`
  return null
}
