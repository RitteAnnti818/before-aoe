/**
 * Command 패턴: 즐겨찾기 변경을 "실행·되돌리기"가 가능한 객체로 만든다.
 *
 * - Command: execute() / undo() 를 가진 요청 객체. 되돌리는 데 필요한 이전 상태를 스스로 기억한다.
 * - Receiver: BookmarkRepository (실제 저장을 수행)
 * - Invoker: CommandHistory (실행한 명령을 보관하고, id 로 골라 되돌린다)
 * - Client: BookmarkService (상황에 맞는 명령을 만들어 Invoker 에 넘긴다)
 */
import type { Bookmark } from '../../domain/bookmark'
import type { BookmarkRepository } from '../../data/BookmarkRepository'

/** 명령 실행·되돌리기 후의 즐겨찾기 상태 (null = 즐겨찾기 아님) */
export interface BookmarkState {
  confId: string
  bookmark: Bookmark | null
}

export interface Command {
  readonly id: string
  /** 알림 문구용 설명 (예: "Bookmarked RSS 2027") */
  readonly label: string
  execute(): Promise<BookmarkState>
  undo(): Promise<BookmarkState>
}

let seq = 0
const nextId = () => `cmd-${Date.now().toString(36)}-${++seq}`

export class AddBookmarkCommand implements Command {
  readonly id = nextId()
  readonly label: string
  private readonly repo: BookmarkRepository
  private readonly uid: string
  private readonly confId: string

  constructor(repo: BookmarkRepository, uid: string, confId: string, title: string) {
    this.repo = repo
    this.uid = uid
    this.confId = confId
    this.label = `Bookmarked ${title}`
  }

  async execute(): Promise<BookmarkState> {
    return { confId: this.confId, bookmark: await this.repo.add(this.uid, this.confId) }
  }

  async undo(): Promise<BookmarkState> {
    await this.repo.remove(this.uid, this.confId)
    return { confId: this.confId, bookmark: null }
  }
}

export class RemoveBookmarkCommand implements Command {
  readonly id = nextId()
  readonly label: string
  private readonly repo: BookmarkRepository
  private readonly uid: string
  /** 되돌릴 때 메모까지 복구하기 위해 지우기 전 상태를 기억한다 */
  private readonly removed: Bookmark

  constructor(repo: BookmarkRepository, uid: string, removed: Bookmark, title: string) {
    this.repo = repo
    this.uid = uid
    this.removed = removed
    this.label = `Removed ${title} from bookmarks`
  }

  async execute(): Promise<BookmarkState> {
    await this.repo.remove(this.uid, this.removed.confId)
    return { confId: this.removed.confId, bookmark: null }
  }

  async undo(): Promise<BookmarkState> {
    const restored = await this.repo.add(this.uid, this.removed.confId)
    if (this.removed.memo) await this.repo.updateMemo(this.uid, this.removed.confId, this.removed.memo)
    return { confId: this.removed.confId, bookmark: { ...restored, memo: this.removed.memo } }
  }
}

export class UpdateMemoCommand implements Command {
  readonly id = nextId()
  readonly label: string
  private readonly repo: BookmarkRepository
  private readonly uid: string
  private readonly before: Bookmark
  private readonly memo: string

  constructor(repo: BookmarkRepository, uid: string, before: Bookmark, memo: string, title: string) {
    this.repo = repo
    this.uid = uid
    this.before = before
    this.memo = memo
    this.label = `Saved note for ${title}`
  }

  async execute(): Promise<BookmarkState> {
    await this.repo.updateMemo(this.uid, this.before.confId, this.memo)
    return { confId: this.before.confId, bookmark: { ...this.before, memo: this.memo } }
  }

  async undo(): Promise<BookmarkState> {
    await this.repo.updateMemo(this.uid, this.before.confId, this.before.memo)
    return { confId: this.before.confId, bookmark: this.before }
  }
}

/** Invoker: 실행한 명령을 최근 limit 개까지 보관하고, id 로 되돌린다. 한 명령은 한 번만 되돌릴 수 있다. */
export class CommandHistory {
  private readonly done: Command[] = []
  private readonly limit: number

  constructor(limit = 20) {
    this.limit = limit
  }

  async execute(cmd: Command): Promise<BookmarkState> {
    const state = await cmd.execute() // 실패하면 이력에 남기지 않는다
    this.done.push(cmd)
    if (this.done.length > this.limit) this.done.shift()
    return state
  }

  canUndo(id: string): boolean {
    return this.done.some((c) => c.id === id)
  }

  async undo(id: string): Promise<{ command: Command; state: BookmarkState } | null> {
    const index = this.done.findIndex((c) => c.id === id)
    if (index < 0) return null
    const command = this.done[index]
    const state = await command.undo() // 실패하면 이력에 그대로 남아 다시 시도할 수 있다
    this.done.splice(index, 1)
    return { command, state }
  }

  get size() {
    return this.done.length
  }
}
