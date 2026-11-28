# 디자인 패턴 적용 목록 (10종)

전·후 비교 기준: 태그 `before-patterns` (패턴 6종 적용 전) ↔ `main`
비교 명령: `git diff before-patterns main -- src scripts`

| # | 패턴 | 적용 기능 | 참여 요소 (역할) | 위치 | 테스트 |
|---|---|---|---|---|---|
| 1 | Adapter | 데이터 소스 형식 통일, Firebase 인증 | `CcfddlAdapter`·`OverrideAdapter`·`GuidelineAdapter` (Adapter) → `ConferencePatch` (Target) / `FirebaseAuthAdapter` → `AuthService` | `scripts/sync/adapters/`, `src/infra/auth/FirebaseAuthAdapter.ts` | `sync.test.ts`, `guideline.test.ts`, `auth.test.ts` |
| 2 | Template Method | 학회 데이터 동기화 순서 | `SourceJob.run()` (템플릿: fetch → parse → transform → validate) / `CcfddlSource`·`GuidelineSource`·`OverrideSource` (단계 구현) | `scripts/sync/SourceJob.ts`, `scripts/sync/sources/` | `sync.test.ts` |
| 3 | Strategy | 목록 정렬, 시간대 표시 | `ConferenceSortStrategy` (마감 임박순·이름순·분야순), `TimeDisplayStrategy` (KST·AoE) / 목록 화면 (Context) | `src/domain/conferenceList.ts` | `conferenceList.test.ts` |
| 4 | Repository | 화면과 Firestore 분리 | `ConferenceRepository`·`BookmarkRepository` (인터페이스) / Firestore 구현 / `InMemoryBookmarkRepository` (테스트용 교체) | `src/data/` | `bookmarkService.test.ts` |
| 5 | Observer | 저장 결과 알림, 목록 상태 갱신 | `EventBus` (Subject) / `useBookmarks`·`ToastHost` (Observer) / `BookmarkService` (발행자) | `src/infra/events/EventBus.ts`, `src/services/events.ts`, `src/ui/components/ToastHost.tsx` | `bookmarkService.test.ts` |
| 6 | Command | 즐겨찾기 추가·해제·메모 수정 + Undo | `AddBookmarkCommand`·`RemoveBookmarkCommand`·`UpdateMemoCommand` (Command) / `CommandHistory` (Invoker) / `BookmarkRepository` (Receiver) | `src/services/bookmarks/commands.ts` | `bookmarkService.test.ts` |
| 7 | Facade | 즐겨찾기 기능 단일 진입점 | `BookmarkService` (검증 → 명령 생성 → 실행·이력 → 이벤트) / 화면은 `toggle`·`saveMemo`·`undo` 만 호출 | `src/services/bookmarks/BookmarkService.ts` | `bookmarkService.test.ts` |
| 8 | Decorator | 학회 데이터 캐시 | `ConferenceRepository` (Component) / `FirestoreConferenceRepository` (ConcreteComponent) / `CachedConferenceRepository` (Decorator) | `src/data/decorators/CachedConferenceRepository.ts`, 조립: `src/main.tsx` | `cachedRepository.test.ts` |
| 9 | Composite | 학회 필터 조건 조합 | `ConferenceSpec` (Component) / `FieldIs`·`TextMatches`·`HasOpenDeadline`·`IsBookmarked` (Leaf) / `AllOf`·`AnyOf` (Composite) | `src/domain/filters.ts` | `conferenceList.test.ts` |
| 10 | Chain of Responsibility | 동기화 데이터 최종 검증 | `ValidationHandler` (Handler) / `RequiredFields → FieldValues → Link → Deadlines → Guideline` (처리자) / `SyncPipeline` (Client) | `scripts/sync/validation/ValidationChain.ts` | `validationChain.test.ts` |

## 패턴별 개선 전·후 요약

| 패턴 | 개선 전 (`before-patterns`) | 개선 후 |
|---|---|---|
| Observer·Command·Facade | `useBookmarks` 훅 하나가 입력 검사, 저장 요청, 화면 상태, 오류 메시지를 모두 처리. 되돌리기 없음. 규칙을 화면 없이 테스트할 수 없음 | 훅은 화면 상태만, 서비스가 흐름을 조율, 명령 객체로 Undo, 이벤트로 상태·알림 갱신. 메모리 저장소로 서비스 단위 테스트 |
| Decorator | 목록 화면에 들어올 때마다 Firestore 문서 20개를 다시 읽음 | 메모리 → localStorage → Firestore 순서, TTL 1시간. 기존 코드 변경 없이 `main.tsx` 에서 감싸기만 함 |
| Composite | `matchesFilter` 안에 필터 종류마다 if 문 | 조건 트리. 새 필터는 Leaf 클래스 추가만. `describe()` 로 현재 필터를 화면에 표시 |
| Chain of Responsibility | `validateConference` 안에 if 문이 이어짐 | 처리자 체인. 필수 항목 누락 시 중단, 그 외 여러 문제를 한 번에 보고. 검사 추가·순서 변경 쉬움 |

## 복잡해진 부분·한계

- 클래스·파일 수가 늘어 처음 읽는 사람이 흐름을 따라가려면 `main.tsx`(조립 지점)부터 봐야 한다.
- Undo 는 브라우저 세션 안에서만 가능하다(명령 이력을 저장하지 않음). 해제 후 Undo 하면 즐겨찾기 생성 시각은 새 시각이 된다(보안 규칙이 `createdAt == request.time` 을 요구).
- 캐시 TTL(1시간) 동안은 동기화로 바뀐 학회 정보가 늦게 보일 수 있다.
