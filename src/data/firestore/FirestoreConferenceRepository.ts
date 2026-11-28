import { collection, getDocs, query, where, type Firestore, type Timestamp } from 'firebase/firestore'
import type { Conference, ConferenceDeadline } from '../../domain/conference'
import type { ReviewStage, SubmissionGuideline } from '../../domain/guideline'
import type { ConferenceRepository } from '../ConferenceRepository'

type StoredDeadline = Omit<ConferenceDeadline, 'at'> & { at: Timestamp | null }
type StoredStage = Omit<ReviewStage, 'at'> & { at?: Timestamp | null }
type StoredGuideline = Omit<SubmissionGuideline, 'stages'> & { stages: StoredStage[] }
type StoredConference = Omit<Conference, 'deadlines' | 'id' | 'guideline'> & {
  deadlines: StoredDeadline[]
  guideline?: StoredGuideline
}

export class FirestoreConferenceRepository implements ConferenceRepository {
  private readonly db: Firestore

  constructor(db: Firestore) {
    this.db = db
  }

  async listActive(): Promise<Conference[]> {
    const snap = await getDocs(query(collection(this.db, 'conferences'), where('active', '==', true)))
    return snap.docs.map((doc) => toConference(doc.id, doc.data() as StoredConference))
  }
}

/** Firestore 문서 → 도메인 객체 (Timestamp → Date) */
export function toConference(id: string, data: StoredConference): Conference {
  return {
    id,
    series: data.series,
    title: data.title,
    fullName: data.fullName,
    year: data.year,
    fields: data.fields,
    sourceTimezone: data.sourceTimezone,
    link: data.link,
    dates: data.dates,
    location: data.location,
    sources: data.sources ?? [],
    estimatedFrom: data.estimatedFrom,
    deadlines: (data.deadlines ?? []).map((d) => ({ ...d, at: d.at ? d.at.toDate() : null })),
    guideline: data.guideline
      ? {
          ...data.guideline,
          stages: (data.guideline.stages ?? []).map((s) => ({ ...s, at: s.at ? s.at.toDate() : undefined })),
          notes: data.guideline.notes ?? [],
          pages: data.guideline.pages ?? [],
        }
      : undefined,
  }
}
