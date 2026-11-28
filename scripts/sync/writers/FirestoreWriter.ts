import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import type { Conference } from '../../../src/domain/conference.ts'
import type { ConferenceWriter } from '../SyncPipeline.ts'
import { staleConferenceIds } from './staleConferences.ts'

/**
 * Admin SDK 로 conferences 컬렉션에 저장한다. (보안 규칙을 우회하므로 이 스크립트에서만 사용)
 * 인증 정보: 환경 변수 FIREBASE_SERVICE_ACCOUNT (서비스 계정 JSON 문자열).
 */
export class FirestoreWriter implements ConferenceWriter {
  async write(conferences: Conference[]) {
    const db = getFirestore(this.app())
    const col = db.collection('conferences')

    const batch = db.batch()
    for (const c of conferences) {
      batch.set(col.doc(c.id), {
        ...c,
        deadlines: c.deadlines.map((d) => ({
          ...d,
          at: d.at ? Timestamp.fromDate(d.at) : null,
        })),
        // set() 은 문서 전체를 덮어쓰므로, 규정이 없으면 필드를 생략하는 것만으로 이전 값이 지워진다.
        // (FieldValue.delete() 는 merge 없는 set() 에서 쓸 수 없어 오류가 난다)
        guideline: c.guideline
          ? {
              ...c.guideline,
              timeline: c.guideline.timeline
                ? {
                    ...c.guideline.timeline,
                    entries: c.guideline.timeline.entries.map((e) => (e.at ? { ...e, at: Timestamp.fromDate(e.at) } : e)),
                  }
                : undefined,
            }
          : undefined,
        active: true,
        syncedAt: FieldValue.serverTimestamp(),
      })
    }

    const active = (await col.where('active', '==', true).get()).docs.map((d) => ({ id: d.id, series: d.get('series') }))
    const stale = staleConferenceIds(active, conferences)
    for (const id of stale) batch.update(col.doc(id), { active: false })

    await batch.commit()
    return { written: conferences.length, deactivated: stale.length }
  }

  private app() {
    const existing = getApps()[0]
    if (existing) return existing
    const json = process.env.FIREBASE_SERVICE_ACCOUNT
    if (!json) throw new Error('FIREBASE_SERVICE_ACCOUNT 환경 변수가 없습니다. (서비스 계정 JSON)')
    const app = initializeApp({ credential: cert(JSON.parse(json)) })
    // 선택 항목(round, note 등)이 undefined 여도 저장이 실패하지 않도록 한다.
    getFirestore(app).settings({ ignoreUndefinedProperties: true })
    return app
  }
}
