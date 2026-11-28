import { defineConfig } from 'vitest/config'

// Firestore 보안 규칙 테스트 전용 설정.
// `npm run test:rules` 가 Firestore 에뮬레이터를 띄운 뒤 이 설정으로 실행한다.
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 30_000,
    fileParallelism: false, // 모든 테스트가 에뮬레이터 하나를 공유한다
  },
})
