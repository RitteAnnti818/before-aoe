import { collection, getDocs, query, where, type Firestore, type Timestamp } from 'firebase/firestore'
import type { Conference, ConferenceDeadline } from '../../domain/conference'
import type { OfficialTimeline, SubmissionGuideline, TimelineEntry } from '../../domain/guideline'
import type { ConferenceRepository } from '../ConferenceRepository'

type StoredDeadline = Omit<ConferenceDeadline, 'at'> & { at: Timestamp | null }
type StoredEntry = Omit<TimelineEntry, 'at'> & { at?: Timestamp }
type StoredGuideline = Omit<SubmissionGuideline, 'timeline'> & {
  timeline?: Omit<OfficialTimeline, 'entries'> & { entries: StoredEntry[] }
}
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
    guideline: data.guideline ? toGuideline(data.guideline) : undefined,
  }
}

function toGuideline(g: StoredGuideline): SubmissionGuideline {
  const { timeline, ...rest } = g
  return {
    ...rest,
    pages: g.pages ?? [],
    notes: g.notes ?? [],
    timeline: timeline
      ? {
          ...timeline,
          entries: (timeline.entries ?? []).map(({ at, ...e }) => (at ? { ...e, at: at.toDate() } : e)),
        }
      : undefined,
  }
}
