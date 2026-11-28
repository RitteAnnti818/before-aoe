/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 배포 위치에 따라 기본 경로가 다르다.
  //   GitHub Pages: BASE_PATH=/before-aoe/  (https://<user>.github.io/before-aoe/)
  //   JCloud·로컬:  기본값 /
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    passWithNoTests: true,
  },
})
