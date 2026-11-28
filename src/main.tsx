import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { FirestoreBookmarkRepository } from './data/firestore/FirestoreBookmarkRepository'
import { FirestoreConferenceRepository } from './data/firestore/FirestoreConferenceRepository'
import { FirebaseAuthAdapter } from './infra/auth/FirebaseAuthAdapter'
import { db, firebaseAuth } from './infra/firebase'
import App from './ui/App.tsx'

// 구현체는 여기(조립 지점)에서만 선택한다. 화면은 인터페이스만 안다.
const authService = new FirebaseAuthAdapter(firebaseAuth)
const services = {
  conferences: new FirestoreConferenceRepository(db),
  bookmarks: new FirestoreBookmarkRepository(db),
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App authService={authService} services={services} />
  </StrictMode>,
)
