import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore'
import type { Conference } from '../../../src/domain/conference.ts'
import type { ConferenceWriter } from '../SyncPipeline.ts'

/**
 * Admin SDK 로 conferences 컬렉션에 저장한다. (보안 규칙을 우회하므로 이 스크립트에서만 사용)
 * 인증 정보: 환경 변수 FIREBASE_SERVICE_ACCOUNT (서비스 계정 JSON 문자열).
 */
export class FirestoreWriter implements ConferenceWriter {
  async write(conferences: Conference[]) {
    const db = getFirestore(this.app())
    const col = db.collection('conferences')
    const ids = new Set(conferences.map((c) => c.id))

    const batch = db.batch()
    for (const c of conferences) {
      batch.set(col.doc(c.id), {
        ...c,
        deadlines: c.deadlines.map((d) => ({
          ...d,
          at: d.at ? Timestamp.fromDate(d.at) : null,
        })),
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
          : FieldValue.delete(),
        active: true,
        syncedAt: FieldValue.serverTimestamp(),
      })
    }

    // 이번 목록에 없는 예전 회차(예: cvpr26)는 투고 계획이 참조할 수 있으므로 지우지 않고 비활성화한다.
    const stale = (await col.where('active', '==', true).get()).docs.filter((d) => !ids.has(d.id))
    for (const doc of stale) batch.update(doc.ref, { active: false })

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
