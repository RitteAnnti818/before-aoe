import { createContext, useContext } from 'react'
import type { ConferenceRepository } from '../../data/ConferenceRepository'
import type { BookmarkService } from '../../services/bookmarks/BookmarkService'
import type { AppEventBus } from '../../services/events'

/** 화면이 사용하는 서비스 묶음. 구현체는 main.tsx 에서 조립해 주입한다(테스트 때 교체 가능). */
export interface AppServices {
  conferences: ConferenceRepository
  bookmarks: BookmarkService
  events: AppEventBus
}

export const ServicesContext = createContext<AppServices | null>(null)

export function useServices(): AppServices {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices must be used inside <ServicesContext.Provider>.')
  return ctx
}
