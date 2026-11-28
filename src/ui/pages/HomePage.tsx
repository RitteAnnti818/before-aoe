import { useAuth } from '../auth/useAuth'

export function HomePage() {
  const { user } = useAuth()
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold tracking-tight">안녕하세요, {user?.displayName || user?.email} 님</h1>
      <p className="mt-2 text-slate-600">학회 목록과 투고 계획 기능이 곧 이곳에 추가됩니다.</p>
    </main>
  )
}
