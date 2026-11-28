import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { Conference } from '../../../src/domain/conference.ts'
import type { ConferenceWriter } from '../SyncPipeline.ts'

/** 미리보기(dry-run)용: Firestore 대신 JSON 파일로 저장한다. */
export class JsonFileWriter implements ConferenceWriter {
  private readonly path: string

  constructor(path: string) {
    this.path = path
  }

  async write(conferences: Conference[]) {
    await mkdir(dirname(this.path), { recursive: true })
    await writeFile(this.path, JSON.stringify(conferences, null, 2) + '\n', 'utf8')
    return { written: conferences.length, deactivated: 0 }
  }
}
