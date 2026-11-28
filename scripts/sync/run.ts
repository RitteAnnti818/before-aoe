/**
 * 학회 데이터 동기화 실행 진입점.
 *
 *   node scripts/sync/run.ts --dry-run   → out/conferences.json 으로 미리보기
 *   node scripts/sync/run.ts             → Firestore conferences 컬렉션에 저장 (FIREBASE_SERVICE_ACCOUNT 필요)
 *
 * GitHub Actions(.github/workflows/sync.yml)가 주 1회 실행한다.
 */
import { readFile } from 'node:fs/promises'
import { parse as parseYaml } from 'yaml'
import { CcfddlSource } from './sources/CcfddlSource.ts'
import { GuidelineSource } from './sources/GuidelineSource.ts'
import { OverrideSource } from './sources/OverrideSource.ts'
import { SyncPipeline, type ConferenceWriter } from './SyncPipeline.ts'
import type { CatalogEntry, FetchText } from './types.ts'

const dryRun = process.argv.includes('--dry-run')

const fetchText: FetchText = async (url) => {
  const headers: Record<string, string> = { 'User-Agent': 'conftrack-sync' }
  if (new URL(url).host === 'api.github.com') {
    headers.Accept = 'application/vnd.github.raw'
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

async function main() {
  const catalog = parseYaml(await readFile('seed/catalog.yml', 'utf8')) as CatalogEntry[]

  // 앞쪽이 기본값, 뒤쪽일수록 우선순위가 높다.
  const pipeline = new SyncPipeline([
    new CcfddlSource(fetchText),
    new GuidelineSource(() => readFile('seed/guidelines.yml', 'utf8')),
    new OverrideSource(() => readFile('seed/overrides.yml', 'utf8')),
  ])

  const report = await pipeline.run({ catalog })

  for (const w of report.warnings) console.warn('⚠', w)
  console.log(`학회 ${report.conferences.length}/${catalog.length}개 준비 완료`)
  if (report.missing.length) console.warn('⚠ 누락:', report.missing.join(', '))
  if (report.conferences.length === 0) throw new Error('저장할 학회가 없습니다. 중단합니다.')

  const writer: ConferenceWriter = dryRun
    ? new (await import('./writers/JsonFileWriter.ts')).JsonFileWriter('out/conferences.json')
    : new (await import('./writers/FirestoreWriter.ts')).FirestoreWriter()

  const { written, deactivated } = await writer.write(report.conferences)
  console.log(`${dryRun ? 'out/conferences.json' : 'Firestore'}: ${written}개 저장, ${deactivated}개 비활성화`)

  // 누락이 있으면 Actions 에서 눈에 띄도록 실패 코드로 끝낸다 (저장은 이미 완료).
  if (report.missing.length) process.exitCode = 1
}

main().catch((e: unknown) => {
  console.error('✖ 동기화 실패:', e instanceof Error ? e.message : e)
  process.exitCode = 1
})
