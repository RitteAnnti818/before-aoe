import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { FirebaseAuthAdapter } from './infra/auth/FirebaseAuthAdapter'
import { firebaseAuth } from './infra/firebase'
import App from './ui/App.tsx'

// 구현체는 여기(조립 지점)에서만 선택한다. 화면은 AuthService 인터페이스만 안다.
const authService = new FirebaseAuthAdapter(firebaseAuth)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App authService={authService} />
  </StrictMode>,
)
