import type { Conference } from '../domain/conference'

/** 학회 데이터 읽기 계약. 화면은 Firestore 를 직접 모른다. */
export interface ConferenceRepository {
  /** 현재 회차(active) 학회 전체 */
  listActive(): Promise<Conference[]>
}
