import type { Conference } from '../../../src/domain/conference.ts'

/**
 * 비활성화할 학회 문서 ID.
 * "같은 시리즈의 새 회차가 이번에 저장되어 교체된" 예전 회차만 고른다. (예: cvpr27 저장 → cvpr26 비활성화)
 *
 * 이번 동기화에서 다운로드에 실패해 빠진 학회는 비활성화하지 않는다.
 * → 일시적인 네트워크 오류·API 한도 때문에 학회가 앱에서 사라지는 일을 막는다.
 */
export function staleConferenceIds(active: Array<{ id: string; series?: unknown }>, written: Conference[]): string[] {
  const writtenIds = new Set(written.map((c) => c.id))
  const writtenSeries = new Set(written.map((c) => c.series))
  return active
    .filter((d) => !writtenIds.has(d.id) && typeof d.series === 'string' && writtenSeries.has(d.series))
    .map((d) => d.id)
}
