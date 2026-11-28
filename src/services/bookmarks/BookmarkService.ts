/**
 * Facade 패턴: 즐겨찾기 기능의 단일 진입점.
 *
 * 화면은 toggle / saveMemo / undo 만 호출한다. 그 뒤에서 일어나는 일은 이 클래스가 조율한다.
 *   1) 입력 검사 (validateMemo)
 *   2) 상황에 맞는 Command 생성 (추가 / 해제 / 메모 수정)
 *   3) CommandHistory 로 실행·이력 저장 (Undo 가능)
 *   4) 저장 성공 시 EventBus 로 상태 변경·알림 이벤트 발행, 실패 시 오류 알림
 *
 * 이전(before-patterns)에는 useBookmarks 훅이 이 모든 일을 직접 했다.
 */
import { validateMemo, type Bookmark } from '../../domain/bookmark'
import type { BookmarkRepository } from '../../data/BookmarkRepository'
import type { AppEventBus } from '../events'
import { AddBookmarkCommand, CommandHistory, RemoveBookmarkCommand, UpdateMemoCommand, type Command } from './commands'

export class BookmarkService {
  private readonly repo: BookmarkRepository
  private readonly bus: AppEventBus
  private readonly history: CommandHistory

  constructor(repo: BookmarkRepository, bus: AppEventBus, history = new CommandHistory()) {
    this.repo = repo
    this.bus = bus
    this.history = history
  }

  list(uid: string): Promise<Bookmark[]> {
    return this.repo.list(uid)
  }

  /** current 가 있으면 해제, 없으면 추가. 성공 여부를 돌려준다. */
  toggle(uid: string, confId: string, title: string, current?: Bookmark): Promise<boolean> {
    const cmd = current
      ? new RemoveBookmarkCommand(this.repo, uid, current, title)
      : new AddBookmarkCommand(this.repo, uid, confId, title)
    const failure = current ? "Couldn't remove the bookmark. Please try again." : "Couldn't save the bookmark. Please try again."
    return this.run(cmd, failure)
  }

  /** 메모 저장. 입력 오류나 저장 실패면 메시지를, 성공이면 null 을 돌려준다. */
  async saveMemo(uid: string, current: Bookmark, memo: string, title: string): Promise<string | null> {
    const trimmed = memo.trim()
    const invalid = validateMemo(trimmed)
    if (invalid) return invalid
    if (trimmed === current.memo) return null // 바뀐 것이 없으면 저장하지 않는다

    const ok = await this.run(new UpdateMemoCommand(this.repo, uid, current, trimmed, title), null)
    return ok ? null : "Couldn't save the note. Please try again."
  }

  /** 명령 되돌리기. 이미 되돌렸거나 오래되어 이력에 없으면 false. */
  async undo(commandId: string): Promise<boolean> {
    try {
      const result = await this.history.undo(commandId)
      if (!result) return false
      this.bus.publish('bookmark.changed', result.state)
      this.bus.publish('toast', { kind: 'success', message: `Undone: ${result.command.label}` })
      return true
    } catch {
      this.bus.publish('toast', { kind: 'error', message: "Couldn't undo. Please try again." })
      return false
    }
  }

  canUndo(commandId: string): boolean {
    return this.history.canUndo(commandId)
  }

  /** failureMessage 가 null 이면 오류 알림을 띄우지 않는다 (호출한 화면이 직접 표시) */
  private async run(cmd: Command, failureMessage: string | null): Promise<boolean> {
    try {
      const state = await this.history.execute(cmd)
      this.bus.publish('bookmark.changed', state)
      this.bus.publish('toast', { kind: 'success', message: cmd.label, undoCommandId: cmd.id })
      return true
    } catch {
      if (failureMessage) this.bus.publish('toast', { kind: 'error', message: failureMessage })
      return false
    }
  }
}
