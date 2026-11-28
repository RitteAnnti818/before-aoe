import {
  DEADLINE_TYPES,
  RESEARCH_FIELDS,
  type ConferenceDeadline,
  type DeadlineType,
  type ResearchField,
} from '../../../src/domain/conference.ts'
import { parseDeadline } from '../../../src/domain/deadline.ts'
import type { ConferencePatch } from '../types.ts'

/** seed/overrides.yml 의 항목 하나 */
export interface OverrideEntry {
  title?: string
  fullName?: string
  fields?: string[]
  link?: string
  dates?: string
  location?: string
  deadlines?: Array<{ type: string; date: string; timezone: string; round?: number; note?: string }>
  checked?: string
}

/**
 * Adapter: 사람이 직접 쓰는 보정 파일 형식 → ConferencePatch.
 * 적힌 항목만 patch 에 넣어, 병합할 때 그 항목만 덮어쓰게 한다.
 */
export class OverrideAdapter {
  adapt(id: string, entry: OverrideEntry): ConferencePatch {
    const patch: ConferencePatch = { id, sources: ['override'] }
    if (entry.title) patch.title = entry.title
    if (entry.fullName) patch.fullName = entry.fullName
    if (entry.link) patch.link = entry.link
    if (entry.dates) patch.dates = entry.dates
    if (entry.location) patch.location = entry.location
    if (entry.fields) patch.fields = entry.fields.map(toField)
    if (entry.deadlines) {
      patch.deadlines = entry.deadlines.map((d): ConferenceDeadline => {
        const deadline: ConferenceDeadline = {
          type: toDeadlineType(d.type),
          at: d.date.trim().toUpperCase() === 'TBD' ? null : parseDeadline(d.date, d.timezone),
        }
        if (d.round) deadline.round = d.round
        if (d.note) deadline.note = d.note
        return deadline
      })
      patch.sourceTimezone = entry.deadlines[0]?.timezone
    }
    return patch
  }
}

function toField(v: string): ResearchField {
  if ((RESEARCH_FIELDS as readonly string[]).includes(v)) return v as ResearchField
  throw new Error(`알 수 없는 분야 "${v}"`)
}

function toDeadlineType(v: string): DeadlineType {
  if ((DEADLINE_TYPES as readonly string[]).includes(v)) return v as DeadlineType
  throw new Error(`알 수 없는 마감 종류 "${v}"`)
}
