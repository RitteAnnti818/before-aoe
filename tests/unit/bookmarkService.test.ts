import { beforeEach, describe, expect, it } from 'vitest'
import { InMemoryBookmarkRepository } from '../../src/data/memory/InMemoryBookmarkRepository'
import { EventBus } from '../../src/infra/events/EventBus'
import { BookmarkService } from '../../src/services/bookmarks/BookmarkService'
import { AddBookmarkCommand, CommandHistory } from '../../src/services/bookmarks/commands'
import { createEventBus, type AppEvents } from '../../src/services/events'

const UID = 'user-a'

describe('EventBus (Observer)', () => {
  it('구독자 모두에게 알리고, 구독 해제하면 더 이상 받지 않는다', () => {
    const bus = new EventBus<{ ping: number }>()
    const a: number[] = []
    const b: number[] = []
    const offA = bus.subscribe('ping', (n) => a.push(n))
    bus.subscribe('ping', (n) => b.push(n))
    bus.publish('ping', 1)
    offA()
    bus.publish('ping', 2)
    expect(a).toEqual([1])
    expect(b).toEqual([1, 2])
    expect(bus.listenerCount('ping')).toBe(1)
  })

  it('구독자 하나가 예외를 던져도 다른 구독자는 알림을 받는다', () => {
    const bus = new EventBus<{ ping: number }>()
    const got: number[] = []
    bus.subscribe('ping', () => {
      throw new Error('boom')
    })
    bus.subscribe('ping', (n) => got.push(n))
    const original = console.error
    console.error = () => {}
    bus.publish('ping', 7)
    console.error = original
    expect(got).toEqual([7])
  })
})

describe('CommandHistory (Command)', () => {
  it('실패한 명령은 이력에 남지 않는다', async () => {
    const repo = new InMemoryBookmarkRepository()
    const history = new CommandHistory()
    repo.failNext()
    await expect(history.execute(new AddBookmarkCommand(repo, UID, 'rss27', 'RSS 2027'))).rejects.toThrow()
    expect(history.size).toBe(0)
  })

  it('한 명령은 한 번만 되돌릴 수 있고, 오래된 명령은 limit 을 넘으면 사라진다', async () => {
    const repo = new InMemoryBookmarkRepository()
    const history = new CommandHistory(2)
    const c1 = new AddBookmarkCommand(repo, UID, 'a27', 'A')
    const c2 = new AddBookmarkCommand(repo, UID, 'b27', 'B')
    const c3 = new AddBookmarkCommand(repo, UID, 'c27', 'C')
    for (const c of [c1, c2, c3]) await history.execute(c)
    expect(history.canUndo(c1.id)).toBe(false) // limit 2
    expect(await history.undo(c3.id)).not.toBeNull()
    expect(await history.undo(c3.id)).toBeNull()
  })
})

describe('BookmarkService (Facade + Command + Observer)', () => {
  let repo: InMemoryBookmarkRepository
  let bus: ReturnType<typeof createEventBus>
  let service: BookmarkService
  let changes: AppEvents['bookmark.changed'][]
  let toasts: AppEvents['toast'][]

  beforeEach(() => {
    repo = new InMemoryBookmarkRepository()
    bus = createEventBus()
    service = new BookmarkService(repo, bus)
    changes = []
    toasts = []
    bus.subscribe('bookmark.changed', (e) => changes.push(e))
    bus.subscribe('toast', (e) => toasts.push(e))
  })

  it('추가: 저장 후 상태 변경 이벤트와 Undo 가능한 알림을 발행한다', async () => {
    expect(await service.toggle(UID, 'rss27', 'RSS 2027')).toBe(true)
    expect(changes).toEqual([{ confId: 'rss27', bookmark: expect.objectContaining({ confId: 'rss27', memo: '' }) }])
    expect(toasts[0]).toMatchObject({ kind: 'success', message: 'Bookmarked RSS 2027' })
    expect(toasts[0].undoCommandId).toBeDefined()
  })

  it('해제 후 Undo 하면 메모까지 복구된다', async () => {
    await service.toggle(UID, 'rss27', 'RSS 2027')
    const [added] = await repo.list(UID)
    await service.saveMemo(UID, added, 'Grasping paper', 'RSS 2027')
    const [withMemo] = await repo.list(UID)

    await service.toggle(UID, 'rss27', 'RSS 2027', withMemo)
    expect(await repo.list(UID)).toEqual([])

    const undoId = toasts.at(-1)!.undoCommandId!
    expect(await service.undo(undoId)).toBe(true)
    expect((await repo.list(UID))[0].memo).toBe('Grasping paper')
    expect(changes.at(-1)).toEqual({ confId: 'rss27', bookmark: expect.objectContaining({ memo: 'Grasping paper' }) })
    expect(toasts.at(-1)!.message).toBe('Undone: Removed RSS 2027 from bookmarks')
  })

  it('메모 수정 Undo 는 이전 메모로 되돌린다', async () => {
    await service.toggle(UID, 'icml27', 'ICML 2027')
    const [b] = await repo.list(UID)
    await service.saveMemo(UID, b, 'v1', 'ICML 2027')
    const [v1] = await repo.list(UID)
    await service.saveMemo(UID, v1, 'v2', 'ICML 2027')
    await service.undo(toasts.at(-1)!.undoCommandId!)
    expect((await repo.list(UID))[0].memo).toBe('v1')
  })

  it('저장 실패: 상태 변경 이벤트 없이 오류 알림만 (실패를 성공처럼 보이지 않음)', async () => {
    repo.failNext()
    expect(await service.toggle(UID, 'rss27', 'RSS 2027')).toBe(false)
    expect(changes).toEqual([])
    expect(toasts).toEqual([{ kind: 'error', message: "Couldn't save the bookmark. Please try again." }])
  })

  it('메모 입력 오류는 저장 요청 없이 메시지를 돌려준다', async () => {
    await service.toggle(UID, 'rss27', 'RSS 2027')
    const [b] = await repo.list(UID)
    const callsBefore = repo.calls.length
    expect(await service.saveMemo(UID, b, 'x'.repeat(201), 'RSS 2027')).toMatch(/200 characters/)
    expect(repo.calls.length).toBe(callsBefore)
  })

  it('바뀌지 않은 메모는 저장하지 않는다', async () => {
    await service.toggle(UID, 'rss27', 'RSS 2027')
    const [b] = await repo.list(UID)
    const callsBefore = repo.calls.length
    expect(await service.saveMemo(UID, b, '  ', 'RSS 2027')).toBeNull()
    expect(repo.calls.length).toBe(callsBefore)
  })

  it('메모 저장 실패는 화면이 직접 표시하도록 메시지로 돌려주고, 알림은 띄우지 않는다', async () => {
    await service.toggle(UID, 'rss27', 'RSS 2027')
    const [b] = await repo.list(UID)
    toasts.length = 0
    repo.failNext()
    expect(await service.saveMemo(UID, b, 'new', 'RSS 2027')).toMatch(/Couldn't save the note/)
    expect(toasts).toEqual([])
  })

  it('Undo 실패: 오류 알림, 이력에 남아 다시 시도할 수 있다', async () => {
    await service.toggle(UID, 'rss27', 'RSS 2027')
    const id = toasts[0].undoCommandId!
    repo.failNext()
    expect(await service.undo(id)).toBe(false)
    expect(toasts.at(-1)).toEqual({ kind: 'error', message: "Couldn't undo. Please try again." })
    expect(service.canUndo(id)).toBe(true)
    expect(await service.undo(id)).toBe(true)
    expect(await repo.list(UID)).toEqual([])
  })
})
