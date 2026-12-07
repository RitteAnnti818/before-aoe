# ConfTrack — 학회 마감·투고 규정 관리 서비스

2026학년도 2학기 초급프로젝트 Term Project 보고서

| 항목 | 내용 |
|---|---|
| 이름 / 학번 | 김희연 / 202312655 |
| 진행 방식 | 개인 |
| GitHub 저장소 | https://github.com/RitteAnnti818/before-aoe |
| 제출 기준 커밋 SHA | `8c0c2877b161b5128a47eedfaff62d07d2dfa0c8` (태그 `v1.0.0`, main) |
| JCloud 배포 주소 | http://s.jedutools.io:22121/ |
| 보조 배포 주소 (GitHub Pages) | https://ritteannti818.github.io/before-aoe/ |
| 시연 영상 | https://youtu.be/dGNNhgzOLGU (2분 56초) |
| 테스트 계정 | LMS 제출란에 별도 기재 (저장소에는 넣지 않음) |

---

## 01 서비스 소개

### 주제와 사용자

**ConfTrack**은 Vision · AI/ML · Robotics · Graphics 분야에 논문을 내는 학부연구생·대학원생을 위한 학회 마감 관리 서비스다.

### 해결할 문제

1. **마감 시각의 시간대가 제각각이다.** 학회마다 AoE(UTC−12), UTC−8, UTC+0 등 서로 다른 기준을 쓴다. 한국에서 "며칠 몇 시까지"인지, 남은 일수가 며칠인지 직접 계산해야 한다.
2. **학회마다 심사 절차와 투고 규정이 다르다.** 예를 들어 RSS 2027은 extended abstract(5+1쪽) → Decision Stage 1 → Rebuttal → Decision Stage 2 → 최종 논문(8쪽)의 2단계 심사를 한다. WACV는 Round 1·2, ICML 2027은 1차 탈락 통보가 있다. 이 정보가 각 학회 홈페이지에 흩어져 있다.
3. **관심 학회를 모아 보고 메모할 곳이 없다.**

### 구현 범위

| 기능 | 내용 |
|---|---|
| 로그인 | Firebase Authentication 이메일·비밀번호 회원가입·로그인·로그아웃. 로그인하지 않으면 로그인 화면으로 이동 |
| 학회 목록 | 20개 학회의 최신 회차, 논문 마감, D-day 배지(7일 이내 빨강, 30일 이내 주황). 분야 필터, 검색, 마감 남은 학회만, 즐겨찾기만 보기. 정렬 3종(마감 임박순·이름순·분야순). **KST·AoE 표시 전환** |
| 예상 마감 | 아직 발표되지 않은(TBD) 마감은 직전 회차 마감을 연도만 옮겨 "(est.)"로 표시 (예: ICCV 2027 ← ICCV 2025) |
| 공식 일정표·투고 규정 | 카드의 **More**에서 학회 공식 Important Dates 표를 원문 이름 그대로 표시(지난 일정 흐리게, 다음 일정 강조). 페이지 제한, 심사 방식, 유의 사항, 공식 출처 링크 |
| 즐겨찾기·메모 (본인 데이터 CRUD) | 별표로 추가(Create)·해제(Delete), 목록 조회(Read), 메모 작성·수정(Update, 200자). 새로고침·재로그인 후 유지 |
| 실행 취소 | 즐겨찾기 추가·해제·메모 수정 후 알림의 **Undo**로 되돌리기 (해제를 되돌리면 메모까지 복구) |
| 데이터 동기화 | GitHub Actions가 매주 공개 데이터(ccf-deadlines)와 직접 조사한 규정 파일을 합쳐 Firestore에 저장 |

### 제한사항

- 학회 데이터는 주 1회 동기화되고, 브라우저 캐시는 1시간이라 공식 발표가 앱에 반영되기까지 시간이 걸린다.
- 투고 규정·일정표는 사람이 공식 홈페이지를 확인해 기록한다(2026-11-28 기준). IROS 2027은 공식 CFP가 아직 없어 규정을 표시하지 않는다. 일정표가 이미지로만 제공된 CoRL 2026은 일부 행만 기록했다.
- 실행 취소 이력은 브라우저 세션 안에서만 유지된다.
- **범위 변경:** 처음에는 "내 투고 계획(논문 → 학회, 준비 → 제출 → 심사 상태 관리)" 기능을 핵심으로 계획했다. 단일 컴포넌트 시제품(v0)을 만들어 사용해 본 뒤, 사용성이 낮다고 판단해 제외했다. 대신 실제 투고 준비에 더 필요한 **학회별 공식 일정표·투고 규정** 기능으로 바꿨다(PR #9, #10).

---

## 02 화면·데이터 설계

### 서비스 구성도

```mermaid
flowchart LR
  subgraph Host[정적 호스팅]
    J[JCloud 웹서버<br/>최종 배포]
    P[GitHub Pages<br/>보조 배포]
  end
  B[사용자 브라우저<br/>React 앱]
  subgraph FB[Firebase]
    A[Authentication]
    F[(Cloud Firestore<br/>+ Security Rules)]
  end
  subgraph GH[GitHub Actions]
    CI[CI: lint·typecheck·단위 테스트·규칙 테스트·빌드]
    S[Sync: 주 1회 학회 데이터 동기화]
  end
  CCF[(ccf-deadlines<br/>공개 YAML)]
  SEED[(seed/*.yml<br/>규정·보정 파일)]

  J -- 화면 제공 --> B
  P -- 화면 제공 --> B
  B -- 로그인 --> A
  B -- 읽기·쓰기<br/>(규칙 검사) --> F
  CCF --> S
  SEED --> S
  S -- Admin SDK 쓰기 --> F
```

- 별도 서버 없이 정적 호스팅과 Firebase만 사용한다. Cloud Functions는 유료 요금제가 필요해 쓰지 않았다. 학회 데이터 쓰기는 GitHub Actions의 Admin SDK가 맡는다.
- 브라우저는 학회 데이터를 **읽기만** 하고, 쓰기는 본인 즐겨찾기에만 할 수 있다.

### 주요 화면 흐름

```mermaid
flowchart LR
  L[로그인 / 회원가입] -->|성공| C[학회 목록]
  C -->|More| M[공식 일정표 · 투고 규정]
  C -->|☆| BM[즐겨찾기 추가 → 알림 + Undo]
  BM --> MEMO[메모 작성·수정]
  C -->|★| RM[해제 → 알림 + Undo]
  C -->|Sign out| L
  X[비로그인 상태로 보호된 주소 접근] -->|자동 이동| L
```

### 코드 구조 (역할 분리)

```
src/
  domain/     규칙과 계산 (시간대·D-day, 정렬 전략, 필터 조건, 규정 표시, 입력 검사) — React·Firebase 를 모름
  services/   흐름 조율 (BookmarkService, 명령, 이벤트)
  data/       저장소 인터페이스와 구현 (Firestore / 메모리 / 캐시 데코레이터)
  infra/      Firebase 초기화, 인증 어댑터, 이벤트 버스
  ui/         화면 (pages, components, hooks) — 서비스·저장소 인터페이스만 사용
  main.tsx    조립 지점: 구현체를 선택해 주입
scripts/sync/ 데이터 동기화 (GitHub Actions 에서 실행)
```

화면 → 서비스 → 도메인·저장소 방향으로만 의존한다. 구현체(Firestore 등)는 `main.tsx`에서만 선택한다.

### Firestore 데이터 구조

| 경로 | 주요 필드 | 쓰는 주체 |
|---|---|---|
| `conferences/{id}` (예: `rss27`) | `series`, `title`, `fullName`, `year`, `fields[]`, `deadlines[{type, at, round?, estimated?, note?}]`, `sourceTimezone`, `link`, `dates`, `location`, `sources[]`, `estimatedFrom?`, `guideline{edition, pages[], review?, notes[], source, checked, timeline{edition, source, entries[{event, date?, at?, timezone?, dateText?, detail?}]}}`, `active`, `syncedAt` | 동기화 스크립트(Admin SDK) |
| `users/{uid}` | 프로필 | 본인 |
| `users/{uid}/bookmarks/{confId}` | `memo`(≤200자), `createdAt`(서버 시각) | 본인 |

- 마감 시각은 모두 **UTC**로 저장하고, 화면에서 선택한 시간대(KST·AoE)로 바꿔 보여준다.
- 즐겨찾기 문서 ID를 학회 ID로 정해, 같은 학회를 두 번 즐겨찾기할 수 없게 했다.
- 새 회차가 나와 목록에서 빠진 예전 회차(예: `cvpr26`)는 **삭제하지 않고 `active: false`로 비활성화**한다. 사용자의 즐겨찾기가 예전 회차 문서를 가리키고 있을 수 있기 때문이다.

### 접근 권한

| 데이터 | 비로그인 | 본인 | 다른 사용자 |
|---|---|---|---|
| `conferences` 읽기 | 거절 | 허용 | 허용 |
| `conferences` 쓰기 | 거절 | 거절 | 거절 |
| `users/{uid}` 읽기·쓰기 | 거절 | 허용 | 거절 |
| `users/{uid}/bookmarks` 읽기·삭제 | 거절 | 허용 | 거절 |
| `users/{uid}/bookmarks` 생성 | 거절 | 조건부 허용 ¹ | 거절 |
| `users/{uid}/bookmarks` 수정 | 거절 | 조건부 허용 ² | 거절 |
| 그 밖의 경로 | 거절 | 거절 | 거절 |

¹ 존재하는 학회만, 필드는 `memo`·`createdAt`만, 메모는 200자 이하 문자열, `createdAt`은 서버 시각이어야 한다.
² `memo`만 바꿀 수 있고, 200자 이하 문자열이어야 한다.

### Security Rules 핵심 ([firestore.rules](../firestore.rules))

```
match /conferences/{confId} {
  allow read: if signedIn();
  allow write: if false;                     // 쓰기는 Admin SDK(동기화)만
}
match /users/{uid}/bookmarks/{confId} {
  allow read, delete: if isOwner(uid);
  allow create: if isOwner(uid)
    && exists(/databases/$(database)/documents/conferences/$(confId))
    && request.resource.data.keys().hasOnly(['memo', 'createdAt'])
    && validMemo()                           // 문자열, 200자 이하
    && request.resource.data.createdAt == request.time;
  allow update: if isOwner(uid)
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['memo'])
    && validMemo();
}
```

화면에서 버튼을 숨기는 것과 별개로, 허용되지 않은 요청은 저장 단계에서 거절된다. 검증 결과는 04절에 있다.

### 서비스 규칙

| # | 규칙 | 구현 위치 | 검증 |
|---|---|---|---|
| S1 | 마감 시각은 UTC로 저장한다. 출처마다 다른 시간대 표기(AoE, UTC±H, UTC+5:30 등)를 해석하고, 선택한 시간대의 **달력 날짜 기준**으로 D-day를 계산한다(같은 순간도 KST로는 D-1, AoE로는 D-Day일 수 있다). 마감 시각 정각까지는 "지나지 않음"으로 본다 | `src/domain/deadline.ts` | `deadline.test.ts` 50개 |
| S2 | 최신 회차 논문 마감이 미정이면 직전 회차 마감을 연도만 옮겨 추정하고 "(est.)"로 구분한다(윤년 2/29 → 평년 2/28 보정). 공식 마감이 나오면 실제 값으로 바뀐다 | `scripts/sync/adapters/CcfddlAdapter.ts`, `shiftLocalYears` | `sync.test.ts`, `deadline.test.ts` |
| S3 | 공식 일정표는 홈페이지 표기를 지어내지 않는다. 시각이 적힌 행만 정확한 시각으로 변환하고, 날짜만 있으면 날짜만, 날짜가 확정되지 않은 행은 원문(`dateText`)을 그대로 보여준다. 날짜만 있는 행은 가장 늦은 시간대(AoE)의 그날 끝까지 "지나지 않음"으로 판단한다 | `src/domain/guideline.ts` | `guideline.test.ts` |
| S4 | 즐겨찾기: 존재하는 학회만, 메모 200자, 생성 시각은 서버 시각, 수정은 메모만 | `src/domain/bookmark.ts`, `firestore.rules` | 단위 테스트 + 규칙 테스트 |
| S5 | 저장이 끝난 뒤에만 화면을 바꾼다. 실패하면 오류 알림만 띄우고 상태를 바꾸지 않는다(실패를 성공처럼 표시하지 않음) | `BookmarkService` | `bookmarkService.test.ts` |
| S6 | 동기화 데이터는 저장 전에 검증한다. 일시적인 다운로드 실패로 빠진 학회는 비활성화하지 않는다 | `ValidationChain.ts`, `staleConferences.ts` | `validationChain.test.ts` |

---

## 03 디자인 패턴 적용

### 적용 목록 (10종)

| # | 패턴 | 적용 기능 | 위치 (파일 · 클래스/함수) |
|---|---|---|---|
| 1 | Adapter | 데이터 출처 형식 통일, Firebase 인증 | `scripts/sync/adapters/CcfddlAdapter.ts`·`GuidelineAdapter.ts`·`OverrideAdapter.ts`, `src/infra/auth/FirebaseAuthAdapter.ts` |
| 2 | Template Method | 동기화 처리 순서 | `scripts/sync/SourceJob.ts` `run()` / `sources/*Source.ts` |
| 3 | Strategy | 정렬 기준, 시간대 표시 | `src/domain/conferenceList.ts` `ConferenceSortStrategy`, `TimeDisplayStrategy` |
| 4 | Repository | 화면과 Firestore 분리 | `src/data/ConferenceRepository.ts`·`BookmarkRepository.ts`, `data/firestore/*`, `data/memory/InMemoryBookmarkRepository.ts` |
| 5 | Observer | 저장 결과 알림, 목록 상태 갱신 | `src/infra/events/EventBus.ts`, `src/services/events.ts`, `ui/components/ToastHost.tsx`, `ui/hooks/useBookmarks.ts` |
| 6 | Command | 즐겨찾기 변경과 실행 취소 | `src/services/bookmarks/commands.ts` `AddBookmarkCommand`·`RemoveBookmarkCommand`·`UpdateMemoCommand`·`CommandHistory` |
| 7 | Facade | 즐겨찾기 기능 단일 진입점 | `src/services/bookmarks/BookmarkService.ts` |
| 8 | Decorator | 학회 데이터 캐시 | `src/data/decorators/CachedConferenceRepository.ts`, 조립 `src/main.tsx` |
| 9 | Composite | 필터 조건 조합 | `src/domain/filters.ts` `ConferenceSpec`, `AllOf`·`AnyOf`, Leaf 4종 |
| 10 | Chain of Responsibility | 동기화 데이터 최종 검증 | `scripts/sync/validation/ValidationChain.ts` |

**전·후 비교 방법:** 패턴 5~10은 기능을 먼저 구현한 뒤 리팩터링으로 적용했다. 적용 전 상태에 태그 `before-patterns`를 붙였다. 패턴 1~4는 데이터 출처·화면이 늘어날 것을 예상해 설계 단계부터 넣었다. 이 네 패턴의 효과는 실제로 기능이 추가된 PR에서 기존 코드를 얼마나 덜 고쳤는지로 보인다.

```bash
git diff before-patterns main -- src scripts   # 패턴 5~10 적용 전·후 코드 비교
```

---

### 3.1 Adapter

**문제.** 학회 정보 출처가 세 가지이고 형식이 모두 다르다. ccf-deadlines YAML(시리즈마다 여러 해, `deadline`·`decision_deadline` 키, `'TBD'` 문자열, 학회 ID `nips`), 직접 쓰는 규정 파일, 수동 보정 파일이다. Firebase Auth도 자기 `User` 타입과 `auth/invalid-credential` 같은 오류 코드를 쓴다. 이 형식이 화면까지 새어 나오면 출처가 바뀔 때마다 화면을 고쳐야 한다.

**선택 이유.** 바깥 형식(Adaptee)을 앱 공통 형식(Target)으로 바꾸는 책임을 한곳에 모은다. 대안인 "화면에서 출처별로 분기"는 출처가 늘 때마다 모든 화면을 고쳐야 한다.

```mermaid
classDiagram
  class ConferencePatch {
    <<Target>>
    id; deadlines; guideline ...
  }
  class CcfddlAdapter { adapt(series, entry) ConferencePatch }
  class GuidelineAdapter { adapt(id, entry) ConferencePatch }
  class OverrideAdapter { adapt(id, entry) ConferencePatch }
  class AuthService {
    <<Target>>
    signIn() signUp() signOut() onAuthStateChanged()
  }
  class FirebaseAuthAdapter
  CcfddlAdapter ..> ConferencePatch
  GuidelineAdapter ..> ConferencePatch
  OverrideAdapter ..> ConferencePatch
  AuthService <|.. FirebaseAuthAdapter
```

**핵심 코드.** `CcfddlAdapter.adapt()`는 최신 회차 선택, 마감 키 → `DeadlineType`, "로컬 시각 + 시간대" → UTC, `'TBD'` → `null`, `nips` → `neurips` 변환을 한다. `FirebaseAuthAdapter`는 Firebase 오류 코드를 한국어·영어 안내가 붙은 `AuthError`로 바꾼다. 이때 "없는 계정"과 "틀린 비밀번호"를 같은 코드로 합쳐 계정 존재 여부가 드러나지 않게 했다.

**효과·검증.** PR #9에서 규정 파일이라는 새 출처를 추가할 때 `GuidelineAdapter`만 새로 만들었고, 화면·파이프라인 코드는 고치지 않았다. `sync.test.ts`는 실제 ccf 형식 예제로 시간대·TBD·라운드 변환을 검증한다. `auth.test.ts`는 오류 코드 변환을 검증한다.

**한계.** 출처 형식이 바뀌면 Adapter가 예외를 던진다. 그 학회는 경고와 함께 건너뛰고, 사람이 Adapter를 고쳐야 한다.

---

### 3.2 Template Method

**문제.** 출처마다 "받기 → 나누기 → 변환 → 검증" 순서와 오류 처리(한 학회가 실패해도 나머지는 계속)가 똑같이 필요하다. 출처마다 이 흐름을 따로 쓰면 오류 처리가 출처마다 달라진다.

**선택 이유.** 순서와 오류 처리는 부모 클래스에 고정하고, 출처마다 다른 단계만 자식이 구현한다. 대안인 "출처마다 독립 함수"는 중복이 생기고, 실패 처리 규칙이 어긋나기 쉽다.

```mermaid
classDiagram
  class SourceJob~TRaw,TItem~ {
    +run(ctx) SourceResult  «template»
    #fetch(ctx)* TRaw
    #parse(raw)* TItem[]
    #transform(item, ctx)* ConferencePatch
    #validate(patch) string[]  «hook»
  }
  SourceJob <|-- CcfddlSource
  SourceJob <|-- GuidelineSource
  SourceJob <|-- OverrideSource
```

**핵심 코드.** `SourceJob.run()`은 항목마다 `transform`을 `try/catch`로 감싼다. 실패하면 `warn()`으로 기록하고 다음 항목으로 넘어간다. `CcfddlSource.fetch`는 학회 20개 파일을 받는데, 한도 없는 주소가 막히면 GitHub API로 재시도한다.

**효과·검증.** 규정 출처(PR #9)를 추가할 때 `GuidelineSource`가 단계 3개만 구현했다. 테스트는 "한 학회 다운로드 실패, 다른 학회 변환 실패에도 나머지 2개가 처리되고 경고 2개가 남는지"를 확인한다(`sync.test.ts`).

---

### 3.3 Strategy

**문제.** 목록 정렬 기준(마감 임박·이름·분야)과 시간 표시 방식(KST·AoE)을 사용자가 고른다. 목록 컴포넌트 안에서 `if (sort === ...)`로 나누면, 기준이 늘 때마다 컴포넌트를 고쳐야 한다.

**선택 이유.** 비교·표시 방법을 객체로 만들어 화면은 "어떤 전략을 쓸지"만 고르게 했다.

```mermaid
classDiagram
  class ConferenceSortStrategy {
    <<interface>>
    id; label; compare(a, b, now)
  }
  ConferenceSortStrategy <|.. sortByUpcomingDeadline
  ConferenceSortStrategy <|.. sortByTitle
  ConferenceSortStrategy <|.. sortByField
  class TimeDisplayStrategy {
    <<interface>>
    offset; format(at); dDay(at, now)
  }
  TimeDisplayStrategy <|.. KST_DISPLAY
  TimeDisplayStrategy <|.. AOE_DISPLAY
  ConferenceListPage --> ConferenceSortStrategy
  ConferenceListPage --> TimeDisplayStrategy
```

**핵심 규칙.** "마감 임박순"은 남은 마감(예상 포함) → 미정 → 지난 마감(최근 순)으로 정렬한다. 라운드가 여러 개면 다음 라운드를 기준으로 한다.

**효과·검증.** 일정표(PR #10)를 만들 때 시간 표시를 새로 짜지 않고 같은 `TimeDisplayStrategy`를 넘겨 KST/AoE 전환이 일정표에도 바로 적용됐다. `conferenceList.test.ts`가 세 정렬 결과와 시간대별 표시를 검증한다.

---

### 3.4 Repository

**문제.** 화면이 Firestore를 직접 부르면 저장 방식이 화면 곳곳에 퍼지고, Firebase 없이 규칙을 테스트할 수 없다.

**선택 이유.** 데이터 접근을 인터페이스 뒤에 숨긴다. 구현체는 `main.tsx`에서만 고른다.

```mermaid
classDiagram
  class BookmarkRepository {
    <<interface>>
    list() add() remove() updateMemo()
  }
  BookmarkRepository <|.. FirestoreBookmarkRepository
  BookmarkRepository <|.. InMemoryBookmarkRepository
  class ConferenceRepository {
    <<interface>>
    listActive()
  }
  ConferenceRepository <|.. FirestoreConferenceRepository
  ConferenceRepository <|.. CachedConferenceRepository
  BookmarkService --> BookmarkRepository
```

**효과·검증.** `InMemoryBookmarkRepository`(실패 주입 기능 포함)로 바꿔 끼워 `BookmarkService`를 Firebase 없이 테스트한다(`bookmarkService.test.ts` 12개). 아래 Decorator도 같은 인터페이스 덕분에 가능했다. Firestore의 `Timestamp` → `Date` 변환은 저장소 구현 안에만 있다.

---

### 3.5 Observer

**문제(개선 전).** `useBookmarks` 훅이 저장 후 목록 상태를 직접 바꾸고 오류 메시지 상태도 직접 관리했다. 알림, 목록 갱신, 실행 취소 결과 반영처럼 "저장 결과에 반응하는 곳"이 늘수록 훅이 모든 반응을 알아야 했다.

**선택 이유.** 발행자(서비스)는 이벤트만 보내고, 관심 있는 화면 요소가 각자 구독한다. React Context나 전역 상태 라이브러리도 대안이지만, 패턴의 역할(Subject·Observer)이 코드에 드러나도록 이벤트 버스를 직접 구현했다.

```mermaid
classDiagram
  class EventBus~E~ { subscribe(type, handler) Unsubscribe; publish(type, payload) }
  BookmarkService --> EventBus : publish('bookmark.changed', 'toast')
  useBookmarks ..> EventBus : subscribe('bookmark.changed')
  ToastHost ..> EventBus : subscribe('toast')
```

**핵심 코드.** `EventBus.publish`는 구독자 하나가 예외를 던져도 다른 구독자에게 계속 전달한다. 구독 해제 함수를 돌려줘 React `useEffect` 정리에 그대로 쓴다.

**전·후.** 개선 후에는 실행 취소처럼 훅을 거치지 않은 변경도 `bookmark.changed` 이벤트로 목록에 자동 반영된다. 알림 UI(`ToastHost`)는 어떤 서비스가 보냈는지 모른다.

**검증.** 다수 구독자 전달, 구독 해제, 예외 격리 (`bookmarkService.test.ts`).

---

### 3.6 Command

**문제.** 즐겨찾기를 실수로 해제하면 메모까지 사라진다. 되돌리려면 "무엇을, 어떤 값으로" 바꿨는지 기억해야 하는데, 함수 호출로는 이 정보가 남지 않는다.

**선택 이유.** 요청을 객체로 만들어 실행에 필요한 정보와 되돌리는 데 필요한 이전 상태를 함께 보관한다. 대안인 "Undo 때 서버에서 이전 상태를 다시 조회"는 이미 지워진 메모를 복구할 수 없다.

```mermaid
classDiagram
  class Command {
    <<interface>>
    id; label; execute() BookmarkState; undo() BookmarkState
  }
  Command <|.. AddBookmarkCommand
  Command <|.. RemoveBookmarkCommand : removed(메모 포함 이전 상태)
  Command <|.. UpdateMemoCommand : before(이전 메모)
  class CommandHistory {
    <<Invoker>>
    execute(cmd); undo(id); canUndo(id)
  }
  CommandHistory o-- Command
  Command --> BookmarkRepository : Receiver
```

**핵심 규칙.** 실패한 명령은 이력에 넣지 않는다. 한 명령은 한 번만 되돌린다. 실패한 Undo는 이력에 남아 다시 시도할 수 있다. 이력은 최근 20개까지 보관한다.

**검증.** 해제 → Undo로 메모 복구, 메모 수정 → Undo로 이전 메모 복원, 이력 한도, 실패 시 이력 미등록 (`bookmarkService.test.ts`).

**한계.** 해제를 Undo하면 즐겨찾기 생성 시각은 새 시각이 된다. 보안 규칙이 `createdAt == request.time`을 요구하기 때문이다. 이력은 새로고침하면 사라진다.

---

### 3.7 Facade

**문제(개선 전).** `useBookmarks` 훅 하나가 입력 검사(`validateMemo`), 저장 요청(Repository), 화면 상태 갱신, 오류 메시지를 모두 처리했다. 이 흐름은 React 없이 테스트할 수 없었다.

**선택 이유.** 하위 요소(검증, 명령 생성, 이력, 저장소, 이벤트 버스)의 협력을 한 클래스가 조율하고, 화면에는 단순한 메서드 3개(`toggle`, `saveMemo`, `undo`)만 보인다.

```mermaid
flowchart LR
  UI[useBookmarks / 카드] -->|toggle · saveMemo · undo| F[BookmarkService]
  F --> V[validateMemo]
  F --> C[Command 생성]
  F --> H[CommandHistory]
  H --> R[BookmarkRepository]
  F --> E[EventBus]
```

**전·후 코드 크기.** 개선 후 `useBookmarks`에는 화면 전용 상태(불러오기 상태, 저장 중 표시)만 남았다. 흐름 규칙("바뀌지 않은 메모는 저장하지 않음", "입력 오류면 저장 요청을 보내지 않음", "메모 저장 실패는 화면이 직접 표시")은 서비스에서 단위 테스트한다.

**검증.** `bookmarkService.test.ts` 8개 시나리오 (성공, 실패, 입력 오류, 변경 없음, Undo 성공·실패).

---

### 3.8 Decorator

**문제(개선 전).** 학회 데이터는 주 1회만 바뀌는데, 목록 화면에 들어올 때마다 Firestore 문서 20개를 다시 읽었다. 무료 요금제의 읽기 한도를 소모하고 첫 화면도 느렸다.

**선택 이유.** 기존 저장소와 같은 인터페이스를 구현하는 감싸개로 캐시 기능을 더한다. Firestore 구현과 화면 코드를 고치지 않는다. 대안인 "Firestore 저장소 안에 캐시 코드 추가"는 저장 방식과 캐시 정책이 한 클래스에 섞이고, 캐시만 따로 테스트하기 어렵다.

```mermaid
classDiagram
  class ConferenceRepository {
    <<Component>>
    listActive()
  }
  ConferenceRepository <|.. FirestoreConferenceRepository
  ConferenceRepository <|.. CachedConferenceRepository
  CachedConferenceRepository o-- ConferenceRepository : inner
```

```ts
// src/main.tsx — 바뀐 곳은 이 한 줄뿐
conferences: new CachedConferenceRepository(new FirestoreConferenceRepository(db), browserStorage()),
```

**동작.** 메모리 → localStorage → 안쪽 저장소 순서로 찾고 TTL은 1시간이다. 동시 요청은 한 번만 읽는다. 손상된 캐시는 무시하고, 읽기 실패는 캐시하지 않는다.

**검증.** `cachedRepository.test.ts` 6개 (TTL, 새로고침 후 Date 복원, 동시 요청, 손상 캐시, 실패 후 재시도, invalidate).

**한계.** TTL 동안은 새 동기화 결과가 늦게 보인다.

---

### 3.9 Composite

**문제(개선 전).** `matchesFilter` 함수 안에서 필터 종류(분야, 검색, 마감 남음, 즐겨찾기)마다 `if`가 이어졌다. 필터를 추가할 때마다 이 함수를 고쳐야 했고, "분야 중 하나 AND 검색어" 같은 조합 규칙이 코드에 숨어 있었다.

**선택 이유.** 조건 하나(Leaf)와 조건 묶음(AllOf·AnyOf)을 같은 인터페이스로 다뤄 트리로 조합한다.

```mermaid
classDiagram
  class ConferenceSpec {
    <<Component>>
    isSatisfiedBy(c, ctx); describe()
  }
  ConferenceSpec <|.. FieldIs
  ConferenceSpec <|.. TextMatches
  ConferenceSpec <|.. HasOpenDeadline
  ConferenceSpec <|.. IsBookmarked
  ConferenceSpec <|.. AllOf
  ConferenceSpec <|.. AnyOf
  AllOf o-- ConferenceSpec : children
  AnyOf o-- ConferenceSpec : children
```

예: 화면 필터 "Vision 또는 AI/ML, 'seoul' 검색, 마감 남은 것만"은
`AllOf[ AnyOf[FieldIs(vision), FieldIs(ml)], TextMatches('seoul'), HasOpenDeadline ]`가 된다.

**효과.** `describe()`로 조건 트리를 사람이 읽는 문구로 바꿔 목록 위에 현재 필터를 표시한다(예: `Vision or AI/ML · "seoul" · open deadlines`).

**검증.** `conferenceList.test.ts`: 중첩 조합, 빈 Composite, 설명 문구. 테스트 안에서 새 Leaf(`YearIs`)를 정의해 기존 코드 수정 없이 조합되는 것도 확인했다.

---

### 3.10 Chain of Responsibility

**문제(개선 전).** 동기화의 최종 검증 `validateConference` 안에 `if` 문이 이어졌다. 검사를 추가하거나 순서를 바꾸기 어려웠고, 필수 항목이 없는 데이터에도 뒤 검사가 의미 없이 실행됐다.

**선택 이유.** 검사 하나를 처리자 하나로 만들어 사슬로 잇는다. 처리자는 자기 검사를 하고, 다음 처리자에게 넘길지 스스로 정한다.

```mermaid
flowchart LR
  P[SyncPipeline] --> R[RequiredFields<br/>실패 시 중단]
  R --> V[FieldValues] --> L[Link] --> D[Deadlines] --> G[Guideline]
```

**동작.** 필수 항목이 빠지면 `RequiredFields`에서 사슬을 멈춘다(`stopOnFailure`). 나머지 처리자는 문제를 기록하고 다음으로 넘겨 여러 문제를 한 번에 보고한다. 리팩터링하면서 검사 2개를 추가했다. 하나는 "예상 마감에 근거 회차 누락", 다른 하나는 "학회 연도보다 늦은 회차의 규정·일정표를 붙이는 실수"다.

**검증.** `validationChain.test.ts`: 정상 통과, 필수 누락 시 중단, 여러 문제 동시 보고, 새 처리자를 끼운 사용자 정의 체인.

---

### 패턴 적용으로 복잡해진 부분

- 파일·클래스 수가 늘어, 처음 읽는 사람은 `main.tsx`(조립 지점)부터 따라가야 흐름이 보인다.
- 즐겨찾기 한 번에 Service → Command → History → Repository → EventBus를 거친다. 기능 대비 단계가 많다. 대신 각 단계를 따로 테스트할 수 있게 됐다.

---

## 04 검증 결과

### 자동화 테스트 (GitHub Actions에서 매 PR마다 실행)

| 테스트 파일 | 개수 | 검증 내용 |
|---|---|---|
| `deadline.test.ts` | 50 | 시간대 해석(AoE, UTC±H, UTC+5:30, 유니코드 마이너스), UTC 변환(실제 CVPR·ICRA·RSS 마감값), 잘못된 날짜 거절(2/30, TBD), KST/AoE별 D-day 차이, 연도 경계, 마감 정각 판단, 윤년 보정 |
| `guideline.test.ts` | 27 | 페이지 규정 표시, 일정표 변환(시각 있는 행만 UTC), 행별 시간대, 잘못된 값 거절, 지난/다음 일정 판단, **실제 `seed/guidelines.yml` 전체 검증**(20개 학회, 날짜순) |
| `sync.test.ts` | 21 | ccf 형식 변환, 최신 회차 선택, TBD, 라운드, 예상 마감, 소스 우선순위 병합, 다운로드 재시도, 부분 실패 |
| `auth.test.ts` | 20 | Firebase 오류 코드 변환, 입력 검사(이메일 형식, 비밀번호 6자, 확인 불일치) |
| `conferenceList.test.ts` | 16 | 정렬 전략 3종, 필터 조합(Composite), 즐겨찾기 필터, 메모 길이 |
| `bookmarkService.test.ts` | 12 | 이벤트 버스, 명령 이력, 서비스 성공·실패·Undo |
| `validationChain.test.ts` | 8 | 검증 체인, 예전 회차 비활성화 대상 |
| `cachedRepository.test.ts` | 6 | 캐시 TTL·복원·동시 요청·실패 |
| **합계** | **160** | 모두 통과 |

### Firestore 권한 검증 (에뮬레이터 + 실제 `firestore.rules`, 17개 모두 통과)

`npm run test:rules`는 Firestore 에뮬레이터에 실제 규칙을 올리고 같은 요청을 세 사용자로 보낸다.

| 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 |
|---|---|---|---|
| 학회 `rss27`, alice 의 즐겨찾기(메모 "grasping") | 비로그인으로 학회 읽기 | 거절 | 거절 ✅ |
| 〃 | alice·bob 으로 학회 읽기 | 허용 | 허용 ✅ |
| 〃 | alice 로 학회 생성·수정·삭제 | 거절 | 거절 ✅ |
| 〃 | alice 로 본인 프로필 읽기·쓰기 | 허용 | 허용 ✅ |
| 〃 | bob 으로 alice 프로필 읽기·쓰기 | 거절 | 거절 ✅ |
| 학회 `icml27` 존재 | alice 로 즐겨찾기 생성 | 허용 | 허용 ✅ |
| 〃 | 없는 학회 / 추가 필드 / 임의 생성 시각으로 생성 | 거절 | 거절 ✅ |
| alice 즐겨찾기 | alice 로 메모 200자 수정 | 허용 | 허용 ✅ |
| 〃 | 201자 / 숫자 메모 / createdAt 변경 | 거절 | 거절 ✅ |
| 〃 | **bob 으로 alice 즐겨찾기 읽기·목록·수정·삭제·덮어쓰기** | 거절, 원래 메모 유지 | 모두 거절, 메모 "grasping" 유지 ✅ |
| 〃 | 비로그인으로 읽기·쓰기 | 거절 | 거절 ✅ |
| — | 규칙에 없는 경로 읽기·쓰기 | 거절 | 거절 ✅ |

**테스트가 실제로 규칙을 검사하는지 확인했다.** 즐겨찾기 읽기 규칙을 일부러 "본인만" → "로그인 사용자 누구나"로 약화하자, "bob 이 alice 의 즐겨찾기를 읽을 수 없다" 테스트가 실패했다(17개 중 1개 실패). 확인 뒤 규칙은 원래대로 되돌렸다.

### 실제 화면 확인

| 상황 | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 |
|---|---|---|---|---|
| 정상 흐름 (로컬) | 계정 생성 | 회원가입 → 로그인 | 학회 목록 화면으로 이동 | 일치 ✅ |
| 정상 흐름 (GitHub Pages) | 기존 계정 | 외부 주소 접속 → 로그인 → 즐겨찾기 | 저장·표시 | 일치 ✅ |
| 데이터 유지 | 즐겨찾기 | 새로고침 | ★ 유지 | 일치 ✅ |
| 깊은 주소 직접 접속 (Pages) | — | `/before-aoe/login` 직접 요청 | 앱이 열림 | `404.html`로 앱 HTML 제공 확인 ✅ |
| JCloud 배포 | 인스턴스 + nginx | `http://s.jedutools.io:22121/` 외부 접속 → 로그인 → 즐겨찾기 | 정상 동작 | 일치 ✅ |
| 깊은 주소 직접 접속 (JCloud) | — | `/login`, 없는 경로 직접 요청 | 앱이 열림 | nginx `try_files`로 앱 HTML 제공(200) 확인 ✅ |
| 비로그인 접근 (JCloud) | 로그아웃 상태 | 보호된 주소 `/` 접근 | 로그인 화면으로 이동 | 일치 ✅ |
| 로그인 실패 (JCloud) | 계정 A | 틀린 비밀번호 | 오류 문구, 로그인 안 됨 | 일치 ✅ (오류 코드 변환은 단위 테스트로도 검증) |
| 입력 오류 (JCloud) | — | 이메일 형식 아님·짧은 비밀번호로 가입 | 오류 문구, 가입 안 됨 | 일치 ✅ (입력 검사는 단위 테스트로도 검증) |
| 재로그인 후 유지 (JCloud) | 계정 A, 즐겨찾기 2~3개 + 메모 1개 | 로그아웃 → 재로그인 | ★·메모 유지 | 일치 ✅ |
| Undo 화면 확인 (JCloud) | 계정 A 즐겨찾기 | ★ 해제 → 알림의 Undo | ★ 복구 | 일치 ✅ (메모 복구까지는 서비스 단위 테스트로 검증) |
| 다른 계정 실제 환경 (JCloud) | 계정 A 데이터 있음 | 계정 B 로그인 | 화면에 A의 ★·메모 없음 | 일치 ✅ (B가 A 문서를 직접 요청할 때 규칙이 거절하는 것은 에뮬레이터 테스트로 검증) |

### 발견하고 해결한 오류

| 오류 | 원인 | 해결 | 근거 |
|---|---|---|---|
| 동기화 중 다운로드가 한 번 실패한 학회가 앱에서 사라질 수 있음 | 이번 목록에 없는 학회를 모두 "예전 회차"로 보고 비활성화 | 같은 시리즈의 새 회차로 교체된 문서만 비활성화 | 커밋 `2948ee3`, 테스트 2개 |
| 규정이 없는 학회 저장 시 Firestore 가 동기화 전체를 거부할 수 있음 | 병합 없는 `set()`에 `FieldValue.delete()` 사용 | 필드 생략 | 커밋 `2948ee3` |
| CI 규칙 테스트 실패 (`Unterminated quoted string`) | npm 스크립트 등록 시 따옴표가 깨짐. Windows 에서는 통과, Linux 에서 문법 오류 | 스크립트 수정, `sh -n`으로 확인 | 커밋 `22bdd3c`, PR #12 |
| 로컬 동기화 미리보기에서 일부 학회 누락 | GitHub API 비로그인 호출 한도(시간당 60회) 소진, 일부 네트워크에서 raw 주소 차단 | 한도 없는 주소 우선, 실패 시 API로 재시도. Actions 에서는 토큰으로 한도 확보 | 커밋 `d5af322` |
| 테스트 기댓값 오류 (D-day 연도 경계) | 사람이 계산한 기댓값이 틀림(KST로는 이미 1/1) | 코드가 아닌 테스트 기댓값 수정, 경계 사례로 유지 | 커밋 `ef89f1e` |

### 알려진 한계

- 공개 데이터와 공식 홈페이지 값이 다를 수 있다(예: ICRA 2027 마감이 페이지 본문에서는 9/15, 일정표에서는 9/16). 공식 값을 `seed/overrides.yml`에 적으면 우선 적용되지만, 사람이 확인해야 한다.
- Pacific Graphics 2026 일부 행처럼 공식 페이지가 날짜를 두 개씩 적은 경우, 어느 쪽이 맞는지 판단하지 않고 원문 그대로 둘 다 표시한다.

---

## 05 개발 과정·기여

### GitHub 작업 근거

모든 기능은 브랜치 → 커밋 → Pull Request → CI 통과 → 병합 순서로 진행했다.

| PR | 브랜치 | 내용 |
|---|---|---|
| #1 | `chore/project-setup` | Vite·React·TS 뼈대, CI |
| #2 | `feat/deadline-domain` | 시간대 변환·D-day (S1) |
| #3 | `feat/auth` | 로그인·회원가입·로그아웃 (Adapter) |
| #4 | `feat/conference-sync` | 동기화 파이프라인 (Template Method, Adapter) |
| #5 | `feat/estimated-deadlines` | 예상 마감 (S2) |
| #6 | `feat/conference-list` | 학회 목록, 보안 규칙 (Strategy, Repository) |
| #7 | `feat/english-ui` | 화면 문구 영어 통일 |
| #8 | `feat/bookmarks` | 즐겨찾기·메모 CRUD |
| #9 | `feat/guidelines` | 투고 규정 |
| #10 | `feat/official-timelines` | 학회별 공식 일정표 원문 표시 (S3) |
| #11 | `refactor/patterns` | 패턴 6종 리팩터링, 동기화 버그 수정 |
| #12 | `test/firestore-rules` | 보안 규칙 자동 테스트, CI 수정 |
| #13 | `feat/github-pages` | GitHub Pages 자동 배포 |
| #14 | `deploy/jcloud` | JCloud 배포 (nginx 설정, 배포 스크립트) |

- **CI** (`.github/workflows/ci.yml`): lint, 타입 검사, 단위 테스트, 빌드 / Firestore 에뮬레이터 규칙 테스트(Java 21)
- **동기화** (`sync.yml`): 매주 월요일 03:00 KST, 수동 실행 가능
- **배포** (`deploy-pages.yml`): main 병합 시 GitHub Pages 배포
- **JCloud 배포** (`deploy/deploy-jcloud.sh`): Ubuntu 24.04 인스턴스(micro)의 nginx 로 정적 배포. 빌드 → 업로드 → 폴더 한 번에 교체 → `nginx -t` 통과 시 reload. JCloud 가 내부 80 포트를 `s.jedutools.io:22121`, SSH(7777)를 `:12121`로 연결한다. Firebase 승인된 도메인에 `s.jedutools.io` 추가
- **태그** `before-patterns`: 패턴 리팩터링 전 기준점

### 기여

개인 프로젝트로 모든 결정과 결과물은 본인 책임이다.

본인이 직접 한 일:

- **주제·범위:** 서비스 주제(학회 논문 마감 관리)와 대상 사용자(대학원생·연구자) 선정, 대상 학회 20개 선정
- **기능 방향 결정:** 초기 시제품의 투고 계획 기능 제외, 미발표 마감을 지난 회차로 추정해 `(est.)`로 표시하는 아이디어, 학회별 공식 일정표·투고 규정을 More 에 넣고 학회 공식 단계 이름을 그대로 유지하는 방식, 화면 문구 영어 통일
- **외부 서비스 설정:** Firebase 프로젝트 생성(Authentication, Firestore, 보안 규칙 게시, 승인된 도메인), GitHub 설정(Secrets, Pages, Issue), JCloud 인스턴스 생성
- **검토·병합:** 모든 Pull Request 검토 후 병합
- **검증:** JCloud 배포본에서 계정 A·B로 실제 화면 6개 항목 확인(04절), 시연 영상 녹화

### 기존 코드·외부 자료·AI 활용과 검증

| 구분 | 내용 | 가져온 부분 / 직접 구현한 부분 | 검증 방법 |
|---|---|---|---|
| 프로젝트 템플릿 | create-vite `react-ts` (MIT) | 생성 뼈대만 사용, 데모 코드 삭제 | 빌드·CI |
| 학회 마감 데이터 | [ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) (MIT) | 데이터만 사용. 변환·병합·검증 코드는 이 프로젝트에서 작성 | 단위 테스트, 공식 사이트 대조 |
| 투고 규정·일정표 | 각 학회 공식 CFP·Important Dates 페이지 (항목마다 `source` URL) | 사실 정보를 요약·기록 (조사는 AI 보조) | 2026-11-28 기준 공식 페이지에서 확인한 값만 기록. 항목마다 출처 URL·확인 날짜를 남겨 다시 대조할 수 있게 함 |
| 라이브러리 | React, React Router, Firebase SDK, Tailwind CSS, Vitest, yaml, firebase-admin, firebase-tools, @firebase/rules-unit-testing | 공개 API 사용 | — |
| AI 도구 | Claude Code (AI 코딩 도우미) | 구현 계획·설계 제안, 코드·테스트 작성, 학회 공식 홈페이지 조사 보조, 오류 원인 분석·수정, 서버 배포 작업(nginx 설치, 배포 스크립트), README·보고서 초안 작성. 기능 방향·범위 결정과 외부 서비스 설정, 병합 여부 판단은 본인이 함 | 모든 코드는 자동 테스트(단위 160 + 규칙 17)와 CI 를 통과한 뒤 본인이 PR 을 검토해 병합. 화면 동작은 배포본에서 직접 확인(04절). 보고서의 검증 결과는 실제로 확인한 항목만 ✅ 로 표시 |

---

## 부록: 채점용 실행 안내

- 설치·실행·테스트 명령, Firebase 설정 재현 방법: [README.md](../README.md)
- 디자인 패턴 요약표: [docs/design-patterns.md](design-patterns.md)
- 기능 확인 순서 (배포 주소에서):
  1. 회원가입 또는 테스트 계정으로 로그인
  2. 학회 목록에서 분야 필터·검색·정렬, **KST/AoE** 전환
  3. RSS·WACV 카드의 **More** → 공식 일정표·투고 규정, ICCV 카드의 "(est.)" 예상 마감
  4. ☆ 즐겨찾기 → 메모 작성 → 해제 → 알림의 **Undo**로 복구
  5. 새로고침·로그아웃 후 재로그인 → 즐겨찾기·메모 유지
  6. (권한) 계정 B로 로그인 → 계정 A의 즐겨찾기가 보이지 않음
