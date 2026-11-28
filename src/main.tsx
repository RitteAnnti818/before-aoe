import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { browserStorage, CachedConferenceRepository } from './data/decorators/CachedConferenceRepository'
import { FirestoreBookmarkRepository } from './data/firestore/FirestoreBookmarkRepository'
import { FirestoreConferenceRepository } from './data/firestore/FirestoreConferenceRepository'
import { FirebaseAuthAdapter } from './infra/auth/FirebaseAuthAdapter'
import { db, firebaseAuth } from './infra/firebase'
import { BookmarkService } from './services/bookmarks/BookmarkService'
import { createEventBus } from './services/events'
import App from './ui/App.tsx'

// 구현체는 여기(조립 지점)에서만 선택한다. 화면은 인터페이스만 안다.
const authService = new FirebaseAuthAdapter(firebaseAuth)
const events = createEventBus()
const services = {
  // Decorator: Firestore 저장소에 캐시를 덧씌운다 (화면·Firestore 구현은 변경 없음)
  conferences: new CachedConferenceRepository(new FirestoreConferenceRepository(db), browserStorage()),
  bookmarks: new BookmarkService(new FirestoreBookmarkRepository(db), events),
  events,
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App authService={authService} services={services} />
  </StrictMode>,
)
