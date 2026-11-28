import { createContext, useContext } from 'react'
import type { BookmarkRepository } from '../../data/BookmarkRepository'
import type { ConferenceRepository } from '../../data/ConferenceRepository'

/** 화면이 사용하는 데이터 접근 객체 묶음. 구현체는 main.tsx 에서 주입한다(테스트 때 교체 가능). */
export interface AppServices {
  conferences: ConferenceRepository
  bookmarks: BookmarkRepository
}

export const ServicesContext = createContext<AppServices | null>(null)

export function useServices(): AppServices {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices must be used inside <ServicesContext.Provider>.')
  return ctx
}
