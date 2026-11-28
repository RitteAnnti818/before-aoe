import type { Conference, ResearchField } from '../../src/domain/conference.ts'

/** seed/catalog.yml 의 한 줄 */
export interface CatalogEntry {
  series: string
  title: string
  ccfddl: string
  fields: ResearchField[]
}

export interface SyncContext {
  catalog: CatalogEntry[]
}

/**
 * 소스 하나가 만든 학회 정보 조각. id 외의 항목은 그 소스가 아는 것만 채운다.
 * 우선순위가 높은 조각이 낮은 조각을 덮어쓴다 (SyncPipeline.merge).
 */
export type ConferencePatch = Partial<Omit<Conference, 'id' | 'sources'>> & { id: string; sources: string[] }

export interface SourceResult {
  source: string
  patches: ConferencePatch[]
  warnings: string[]
}

export type FetchText = (url: string) => Promise<string>
