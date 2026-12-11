# ConfTrack 학회 마감 관리 서비스

2026학년도 2학기 초급프로젝트 Term Project 보고서

| 항목 | 내용 |
|---|---|
| 이름 / 학번 | 김희연 / 202312655 |
| 진행 방식 | 개인 |
| GitHub 저장소 | https://github.com/RitteAnnti818/before-aoe |
| 제출 기준 커밋 | `8c0c2877b161b5128a47eedfaff62d07d2dfa0c8` (태그 `v1.0.0`) |
| 배포 주소 (JCloud) | http://s.jedutools.io:22121/ |
| 보조 배포 주소 (GitHub Pages) | https://ritteannti818.github.io/before-aoe/ |
| 시연 영상 | https://youtu.be/dGNNhgzOLGU |
| 테스트 계정 | LMS 제출란에 따로 적음 |

## 01 서비스 소개

### 만들게 된 이유

논문을 낼 학회를 고르다 보면 마감일을 확인하는 데 생각보다 시간이 많이 든다. 학회마다 마감 기준 시간대가 달라서 AoE(UTC-12)를 쓰는 곳도 있고 미국 서부 시간이나 UTC를 쓰는 곳도 있다. 그래서 "한국 시간으로 언제까지인지"를 매번 따로 계산해야 했다.

심사 방식도 학회마다 다르다. RSS 2027은 먼저 extended abstract를 받고, Decision Stage 1과 Rebuttal, Decision Stage 2를 거친 뒤에 최종 논문을 받는다. WACV는 Round 1과 Round 2로 나뉘고, ICML 2027은 중간에 1차 탈락 통보가 있다. 이런 정보는 학회 홈페이지마다 흩어져 있어서 한눈에 비교하기 어렵다.

ConfTrack은 이 두 가지를 한 화면에서 볼 수 있게 만든 서비스다. Vision, AI/ML, Robotics, Graphics 분야 학회 20개를 골라 넣었고, 이 분야에 논문을 준비하는 학부연구생과 대학원생을 사용자로 생각했다.

### 주요 기능

로그인은 Firebase Authentication의 이메일/비밀번호 방식을 사용했다. 로그인하지 않은 상태로 목록 주소에 들어가면 로그인 화면으로 이동한다.

학회 목록에는 각 학회의 가장 최근 회차와 논문 마감일, D-day가 나온다. 마감이 7일 안으로 남으면 빨간색, 30일 안이면 주황색으로 표시해서 급한 학회가 눈에 띄게 했다. 시간은 KST와 AoE 중에서 골라 볼 수 있다. 분야별로 거르거나 이름과 장소로 검색할 수 있고, 마감 임박순, 이름순, 분야순으로 정렬할 수 있다.

아직 마감일이 발표되지 않은 학회도 있다. 이럴 때 빈칸으로 두기보다 지난 회차 날짜를 기준으로 예상 날짜를 보여 주는 게 더 쓸모 있다고 생각했다. 예를 들어 ICCV 2027은 ICCV 2025 마감일에서 연도만 바꿔 보여 주고, 실제 날짜와 헷갈리지 않게 `(est.)`를 붙였다.

카드의 More 버튼을 누르면 그 학회의 공식 일정표와 투고 규정이 나온다. 일정 단계 이름은 학회 홈페이지에 적힌 그대로 썼다. 처음에는 "1차, 2차"처럼 통일하려고 했는데, 학회마다 Stage, Round처럼 부르는 이름이 달라서 바꿔 부르면 오히려 공식 홈페이지와 대조하기 어려웠다. 이미 지난 일정은 흐리게, 다음 일정은 강조해서 보여 주고, 페이지 제한과 심사 방식, 출처 링크도 함께 넣었다.

사용자 데이터로는 즐겨찾기와 메모를 저장한다. 별을 눌러 즐겨찾기에 추가하거나 해제할 수 있고, 즐겨찾기한 학회에는 200자까지 메모를 남길 수 있다. 실수로 해제했을 때를 대비해 알림에 Undo 버튼을 넣었다. 해제를 되돌리면 메모도 같이 돌아온다.

학회 데이터는 GitHub Actions가 매주 월요일 새벽에 갱신한다. 공개 데이터(ccf-deadlines)와 직접 정리한 규정 파일을 합쳐 Firestore에 저장하는 방식이다.

### 진행 중에 바꾼 것

처음 계획에서는 "내 투고 계획" 기능이 중심이었다. 논문마다 어느 학회에 낼지 정해 두고, 준비부터 심사 결과까지 상태를 바꿔 가며 관리하는 기능이다. 시제품을 만들어 써 봤는데 기대만큼 쓸모 있지 않았다. 그보다는 학회마다 몇 페이지까지 낼 수 있는지, 심사를 몇 단계로 하는지 같은 정보가 더 필요하다고 생각했다. 그래서 투고 계획 기능은 빼고, 그 자리에 공식 일정표와 투고 규정을 넣었다(PR #9, #10).

### 제한사항

- 학회 데이터는 일주일에 한 번 갱신하고 브라우저 캐시도 1시간 유지한다. 그래서 공식 발표가 앱에 반영되기까지 시간이 걸릴 수 있다.
- 투고 규정과 일정표는 2026년 11월 28일에 공식 홈페이지를 확인해서 적은 내용이다. IROS 2027은 아직 CFP가 나오지 않아 규정 대신 확인된 사실만 메모로 남겼다. CoRL 2026은 일정표가 이미지로만 올라와 있어서 확인할 수 있는 행만 넣었다.
- Undo 기록은 새로고침하면 사라진다.

## 02 설계

### 전체 구성

별도의 백엔드 서버는 두지 않았다. 화면은 정적 파일로 배포하고, 로그인과 데이터 저장은 Firebase를 사용했다. 학회 데이터를 서버에서 주기적으로 갱신하려면 Cloud Functions가 필요한데, 유료 요금제여야 해서 대신 GitHub Actions의 예약 실행을 사용했다.

화면은 JCloud 웹서버에 최종 배포했고, 같은 빌드를 GitHub Pages에도 올려 두었다. 동기화 작업은 ccf-deadlines 공개 데이터와 저장소의 seed 폴더에 있는 규정, 보정 파일을 읽어 Admin SDK로 Firestore에 저장한다.

브라우저에서는 학회 데이터를 읽기만 할 수 있다. 학회 데이터를 쓰는 건 동기화 스크립트뿐이고, 사용자가 쓸 수 있는 데이터는 자기 즐겨찾기밖에 없다.

### 화면 흐름

화면은 로그인 화면과 학회 목록 화면 두 개다. 로그인하지 않은 상태로 목록 주소에 들어오면 로그인 화면으로 보내고, 로그인하거나 회원가입하면 학회 목록으로 넘어간다. 목록에서는 카드의 More를 눌러 공식 일정표와 투고 규정을 펼쳐 볼 수 있다. 별을 누르면 즐겨찾기에 추가되거나 해제되고, 그때마다 화면 아래에 Undo 버튼이 있는 알림이 뜬다. 즐겨찾기한 카드에는 메모를 적을 수 있다. 오른쪽 위 Sign out을 누르면 다시 로그인 화면으로 돌아간다.

### 코드 구조

코드는 역할에 따라 폴더를 나눴다.

```
src/
  domain/     시간대 계산, D-day, 정렬, 필터, 입력 검사 같은 규칙 (React, Firebase와 무관)
  services/   즐겨찾기 처리 흐름, Undo 명령, 이벤트
  data/       저장소 인터페이스와 구현 (Firestore, 메모리, 캐시)
  infra/      Firebase 초기화, 인증 어댑터, 이벤트 버스
  ui/         화면 (페이지, 컴포넌트, 훅)
  main.tsx    실제로 어떤 구현을 쓸지 연결하는 곳
scripts/sync/ 학회 데이터 동기화 (GitHub Actions에서 실행)
```

화면 코드는 Firestore를 직접 부르지 않고 저장소 인터페이스만 사용한다. Firestore 구현을 고르는 건 `main.tsx` 한 곳에서만 한다. 이렇게 나눠 둔 덕분에 테스트할 때는 Firestore 대신 메모리 저장소를 넣을 수 있었다.

### 데이터 구조

| 경로 | 주요 필드 | 쓰는 쪽 |
|---|---|---|
| `conferences/{id}` (예: `rss27`) | 학회 이름, 연도, 분야, 마감 목록, 원래 시간대, 링크, 개최 장소, 투고 규정과 일정표, 활성 여부 | 동기화 스크립트 |
| `users/{uid}` | 프로필 | 본인 |
| `users/{uid}/bookmarks/{confId}` | `memo` (200자 이하), `createdAt` (서버 시각) | 본인 |

마감 시각은 모두 UTC로 저장하고 화면에서 고른 시간대로 바꿔 보여 준다. 즐겨찾기 문서 ID를 학회 ID와 같게 해서 같은 학회가 두 번 들어가지 않도록 했다.

새 회차가 나오면 예전 회차(예: `cvpr26`)는 지우지 않고 `active: false`로만 바꾼다. 누군가 예전 회차를 즐겨찾기해 둔 경우를 생각했기 때문이다.

### 접근 권한

| 데이터 | 로그인 안 함 | 본인 | 다른 사용자 |
|---|---|---|---|
| 학회 읽기 | 거절 | 허용 | 허용 |
| 학회 쓰기 | 거절 | 거절 | 거절 |
| 사용자 프로필 읽기, 쓰기 | 거절 | 허용 | 거절 |
| 즐겨찾기 읽기, 삭제 | 거절 | 허용 | 거절 |
| 즐겨찾기 생성 | 거절 | 조건부 허용 (1) | 거절 |
| 즐겨찾기 수정 | 거절 | 조건부 허용 (2) | 거절 |
| 그 밖의 경로 | 거절 | 거절 | 거절 |

(1) 실제로 있는 학회만 즐겨찾기할 수 있다. 필드는 `memo`와 `createdAt`만 허용하고, 메모는 200자 이하 문자열, `createdAt`은 서버 시각이어야 한다.
(2) 메모만 바꿀 수 있고 200자 이하 문자열이어야 한다.

이 조건은 화면에서만 막는 게 아니라 [firestore.rules](../firestore.rules)로 Firestore 서버에서 검사한다. 그래서 브라우저 개발자 도구로 요청을 직접 보내도 거절된다.

```
match /conferences/{confId} {
  allow read: if signedIn();
  allow write: if false;                     // 쓰기는 동기화 스크립트(Admin SDK)만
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

### 서비스 규칙

구현하면서 지키기로 정한 규칙은 다음과 같다.

**S1. D-day는 선택한 시간대의 날짜를 기준으로 센다.** 마감 시각은 UTC로 저장한다. AoE, UTC-7, UTC+5:30처럼 출처마다 다른 표기를 모두 해석할 수 있게 했다. 같은 순간이라도 KST로는 D-1이고 AoE로는 D-Day일 수 있어서, 시간대를 바꾸면 D-day도 같이 바뀐다. 마감 시각 정각까지는 아직 마감되지 않은 것으로 본다. (`src/domain/deadline.ts`, 테스트 50개)

**S2. 마감이 발표되지 않았으면 지난 회차로 추정하고 `(est.)`로 표시한다.** 2월 29일처럼 다음 해에 없는 날짜는 2월 28일로 맞춘다. 공식 마감이 나오면 다음 동기화 때 실제 값으로 바뀐다. (`scripts/sync/adapters/CcfddlAdapter.ts`)

**S3. 공식 일정표에 없는 내용은 만들어 넣지 않는다.** 시각까지 적힌 일정만 시각으로 바꾸고, 날짜만 있으면 날짜만, "TBA"처럼 정해지지 않은 건 원문 그대로 보여 준다. 날짜만 있는 일정은 그날이 AoE 기준으로 끝날 때까지 지나지 않은 것으로 본다. (`src/domain/guideline.ts`)

**S4. 즐겨찾기 조건은 앱과 서버 규칙 양쪽에서 검사한다.** 있는 학회만, 메모 200자 이하, 생성 시각은 서버 시각, 수정은 메모만 가능하다.

**S5. 저장이 끝난 다음에 화면을 바꾼다.** 저장에 실패하면 오류 알림만 띄우고 화면 상태는 그대로 둔다. 실패했는데 성공한 것처럼 보이면 안 된다고 생각했다. (`BookmarkService`)

**S6. 동기화 데이터는 저장 전에 검사하고, 다운로드에 실패한 학회는 건드리지 않는다.** (`ValidationChain.ts`, `staleConferences.ts`)

## 03 디자인 패턴

### 적용한 패턴

모두 10가지 패턴을 적용했다.

| # | 패턴 | 어디에 썼는지 | 주요 파일 |
|---|---|---|---|
| 1 | Adapter | 데이터 출처 형식 통일, Firebase 인증 | `scripts/sync/adapters/`, `src/infra/auth/FirebaseAuthAdapter.ts` |
| 2 | Template Method | 동기화 처리 순서 | `scripts/sync/SourceJob.ts` |
| 3 | Strategy | 정렬 기준, 시간대 표시 | `src/domain/conferenceList.ts` |
| 4 | Repository | 화면과 Firestore 분리 | `src/data/` |
| 5 | Observer | 저장 결과 알림, 목록 갱신 | `src/infra/events/EventBus.ts` |
| 6 | Command | 즐겨찾기 변경과 Undo | `src/services/bookmarks/commands.ts` |
| 7 | Facade | 즐겨찾기 기능 진입점 | `src/services/bookmarks/BookmarkService.ts` |
| 8 | Decorator | 학회 데이터 캐시 | `src/data/decorators/CachedConferenceRepository.ts` |
| 9 | Composite | 필터 조건 조합 | `src/domain/filters.ts` |
| 10 | Chain of Responsibility | 동기화 데이터 검증 | `scripts/sync/validation/ValidationChain.ts` |

1번부터 4번은 처음 설계할 때부터 넣었다. 데이터 출처와 화면이 앞으로 늘어날 것이 보였기 때문이다. 그래서 이 네 패턴은 "적용 전 코드"가 따로 없고, 나중에 기능을 추가한 PR에서 기존 코드를 얼마나 고쳐야 했는지로 전후를 비교했다.

5번부터 10번은 기능을 먼저 만든 뒤 리팩터링하면서 적용했다. 리팩터링 전 상태에 `before-patterns` 태그를 붙여 두었으므로 아래 명령으로 바뀐 코드를 직접 비교할 수 있다. 리팩터링으로 19개 파일에서 839줄이 추가되고 119줄이 지워졌다.

```bash
git diff before-patterns main -- src scripts
```

### 1. Adapter

학회 정보를 가져오는 곳은 세 군데다. ccf-deadlines의 YAML 파일, 내가 직접 정리한 규정 파일, 공개 데이터가 틀렸을 때 고쳐 넣는 보정 파일이다. 세 파일은 형식이 전부 다르다. ccf-deadlines는 한 파일에 여러 해가 들어 있고, 마감이 없으면 `'TBD'`라는 문자열을 넣고, NeurIPS를 `nips`라고 부르기도 한다. 이런 차이를 화면이나 동기화 흐름에서 처리하면 출처가 바뀔 때마다 여러 곳을 고쳐야 한다.

그래서 출처마다 어댑터를 하나씩 두고 모두 앱 공통 형식인 `ConferencePatch`로 바꾸게 했다. Firebase 인증에도 같은 방법을 써서, `FirebaseAuthAdapter`가 Firebase 오류 코드를 앱의 `AuthError`로 바꾼다. 이때 "없는 계정"과 "틀린 비밀번호"를 같은 문구로 합쳐 어떤 이메일이 가입되어 있는지 드러나지 않게 했다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `scripts/sync/adapters/CcfddlAdapter.ts`, `GuidelineAdapter.ts`, `OverrideAdapter.ts`, `src/infra/auth/FirebaseAuthAdapter.ts`, `mapFirebaseAuthError.ts` |
| 전후 비교 | 처음부터 적용. PR #9에서 규정 파일이라는 새 출처를 추가할 때 `GuidelineAdapter`만 새로 만들었고, 기존 어댑터와 동기화 흐름(`SourceJob`, `SyncPipeline`)은 한 줄도 고치지 않았다. `run.ts`에 새 출처를 등록하는 2줄만 추가했다 |
| 검증 | `sync.test.ts` 21개 (실제 ccf-deadlines 형식 예제로 시간대, TBD, 라운드, 이름 변환 확인), `auth.test.ts` 20개 (오류 코드 변환) |

### 2. Template Method

출처가 무엇이든 동기화는 받기, 나누기, 변환, 검사 순서로 진행된다. 한 학회에서 오류가 나도 나머지 학회는 계속 처리해야 한다는 점도 같다. 이 흐름을 출처마다 따로 짜면 오류 처리 방식이 조금씩 달라질 수 있어서, 순서와 오류 처리는 부모 클래스 `SourceJob`에 두고 출처마다 다른 단계만 자식 클래스가 채우게 했다. `run()`은 항목 하나하나를 `try/catch`로 감싸서 실패한 항목은 경고로 남기고 다음으로 넘어간다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `scripts/sync/SourceJob.ts` (`run`), `scripts/sync/sources/CcfddlSource.ts`, `GuidelineSource.ts`, `OverrideSource.ts` |
| 전후 비교 | 처음부터 적용. PR #9에서 `GuidelineSource`는 `fetch`, `parse`, `transform` 세 단계만 구현했고(34줄), 순서와 오류 처리 코드는 새로 쓰지 않았다 |
| 검증 | `sync.test.ts`: 학회 하나는 다운로드를, 다른 하나는 변환을 일부러 실패시켰을 때 나머지 두 학회가 정상 처리되고 경고가 두 개 남는지 확인 |

### 3. Strategy

정렬 기준과 시간 표시 방식은 사용자가 고른다. 목록 컴포넌트 안에서 `if (sort === ...)`로 나누면 기준이 하나 늘 때마다 컴포넌트를 고쳐야 한다. 그래서 정렬 방법과 표시 방법을 각각 객체로 만들고, 화면은 어떤 객체를 쓸지만 고르게 했다. 마감 임박순은 남은 마감(예상 포함), 날짜 미정, 이미 지난 마감(최근 것부터) 순서로 정렬하고, 라운드가 여러 개인 학회는 다음 라운드 마감을 기준으로 한다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/domain/conferenceList.ts` (`ConferenceSortStrategy`, `sortByUpcomingDeadline`, `sortByTitle`, `sortByField`, `TimeDisplayStrategy`, `KST_DISPLAY`, `AOE_DISPLAY`), 사용: `src/ui/pages/ConferenceListPage.tsx` |
| 전후 비교 | 처음부터 적용. PR #10에서 공식 일정표 화면(`ConferenceMore.tsx`)을 만들 때 시간 표시 코드를 새로 쓰지 않고 목록에서 쓰던 `TimeDisplayStrategy`를 그대로 넘겨 KST/AoE 전환이 일정표에도 바로 적용됐다 |
| 검증 | `conferenceList.test.ts`: 세 가지 정렬 결과, 시간대별 표시와 D-day |

### 4. Repository

화면에서 Firestore를 직접 부르면 저장 방식이 코드 곳곳에 퍼지고, Firebase 없이는 테스트도 할 수 없다. 그래서 데이터 접근은 `BookmarkRepository`, `ConferenceRepository` 인터페이스를 통해서만 하도록 했다. Firestore의 `Timestamp`를 `Date`로 바꾸는 것 같은 일도 저장소 구현 안에서만 한다. 어떤 구현을 쓸지는 `main.tsx` 한 곳에서 정한다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/data/BookmarkRepository.ts`, `ConferenceRepository.ts`, `src/data/firestore/`, `src/data/memory/InMemoryBookmarkRepository.ts`, 조립: `src/main.tsx` |
| 전후 비교 | 처음부터 적용. 리팩터링 때 테스트용 `InMemoryBookmarkRepository`(58줄)를 추가했는데 Firestore 구현과 화면은 고치지 않았다. 8번 Decorator도 같은 인터페이스라서 기존 코드 수정 없이 끼울 수 있었다 |
| 검증 | `bookmarkService.test.ts` 12개가 모두 Firebase 없이 메모리 저장소로 실행된다. 다음 요청을 일부러 실패시키는 기능으로 저장 실패 상황도 테스트한다 |

### 5. Observer

리팩터링 전에는 `useBookmarks` 훅이 저장한 다음 목록 상태를 직접 바꾸고 오류 메시지도 직접 관리했다. 알림을 띄우고 Undo 결과를 목록에 반영하는 등 저장 결과에 반응해야 하는 곳이 늘어나면서 훅이 그걸 전부 알아야 했다. 그래서 이벤트 버스를 만들었다. 서비스는 이벤트만 보내고, 목록 훅과 알림 컴포넌트가 각자 필요한 이벤트를 구독한다. React Context나 상태 관리 라이브러리로도 할 수 있었지만 패턴의 구조가 코드에 보이도록 직접 구현했다.

```mermaid
classDiagram
  class EventBus~E~ { subscribe(type, handler) Unsubscribe; publish(type, payload) }
  BookmarkService --> EventBus : publish('bookmark.changed', 'toast')
  useBookmarks ..> EventBus : subscribe('bookmark.changed')
  ToastHost ..> EventBus : subscribe('toast')
```

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/infra/events/EventBus.ts`, 이벤트 정의: `src/services/events.ts`, 구독: `src/ui/hooks/useBookmarks.ts`, `src/ui/components/ToastHost.tsx` |
| 적용 전 | 훅이 저장 결과를 받아 목록 상태와 오류 메시지를 직접 바꿈. 알림 기능 없음. 훅을 거치지 않은 변경은 목록에 반영할 방법이 없음 |
| 적용 후 | 서비스가 `bookmark.changed`와 `toast` 이벤트를 보냄. Undo처럼 훅을 거치지 않은 변경도 목록에 자동 반영됨. 알림 컴포넌트는 누가 보냈는지 모름 |
| 검증 | `bookmarkService.test.ts`: 여러 구독자에게 전달, 구독 해제, 구독자 하나가 오류를 내도 다른 구독자에게 계속 전달 |

### 6. Command

즐겨찾기를 실수로 해제하면 거기 적어 둔 메모까지 사라진다. 되돌리려면 무엇을 어떤 값에서 바꿨는지 알아야 하는데, 단순히 함수를 호출하는 방식으로는 그 정보가 남지 않는다. Undo할 때 서버에서 이전 값을 다시 읽어 오는 방법도 있지만 이미 지운 메모는 서버에도 없어서 쓸 수 없다. 그래서 변경 하나하나를 명령 객체로 만들고, 되돌릴 때 필요한 이전 상태를 명령 객체가 갖고 있게 했다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/services/bookmarks/commands.ts` (`AddBookmarkCommand`, `RemoveBookmarkCommand`, `UpdateMemoCommand`, `CommandHistory`) |
| 적용 전 | 저장소 함수를 바로 호출. 되돌리기 기능 없음 |
| 적용 후 | 추가, 해제, 메모 수정 모두 Undo 가능. 해제를 되돌리면 메모도 복구됨. 실패한 명령은 기록하지 않고, 한 명령은 한 번만 되돌리며, 기록은 최근 20개까지 보관 |
| 검증 | `bookmarkService.test.ts`: 해제 후 Undo로 메모 복구, 메모 수정 후 Undo로 이전 메모 복원, 기록 한도, 실패 시 미기록. 배포한 사이트에서 해제 후 Undo로 별이 돌아오는 것을 직접 확인(04절) |

해제를 되돌리면 즐겨찾기 생성 시각은 되돌린 시각으로 바뀐다. 보안 규칙이 생성 시각을 서버 시각으로만 허용하기 때문이다.

### 7. Facade

리팩터링 전에는 `useBookmarks` 훅 하나가 메모 검사, 저장 요청, 화면 상태, 오류 메시지를 모두 처리해서 React 화면이 있어야만 이 흐름을 테스트할 수 있었다. 지금은 `BookmarkService`가 검사, 명령 생성, 기록, 저장, 이벤트 발행을 조율하고, 화면에서는 `toggle`, `saveMemo`, `undo` 세 메서드만 부른다.

```mermaid
flowchart LR
  UI[useBookmarks, 카드] -->|toggle, saveMemo, undo| F[BookmarkService]
  F --> V[validateMemo]
  F --> C[Command 생성]
  F --> H[CommandHistory]
  H --> R[BookmarkRepository]
  F --> E[EventBus]
```

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/services/bookmarks/BookmarkService.ts`, 사용: `src/ui/hooks/useBookmarks.ts` |
| 적용 전 | `useBookmarks.ts` 99줄에 입력 검사, 저장 요청, 상태 갱신, 오류 처리가 모두 들어 있음 |
| 적용 후 | `useBookmarks.ts` 73줄, 화면 상태(불러오는 중, 저장 중)만 남음. 흐름 규칙은 `BookmarkService.ts`(82줄)로 옮겨져 React 없이 테스트 가능 |
| 검증 | `bookmarkService.test.ts`: 저장 성공, 실패, 입력 오류, 메모가 바뀌지 않았을 때 저장 안 함, Undo 성공과 실패 |

### 8. Decorator

학회 데이터는 일주일에 한 번만 바뀌는데, 목록 화면에 들어올 때마다 Firestore에서 학회 문서 20개를 매번 새로 읽고 있었다. Firestore 저장소 안에 캐시 코드를 넣으면 저장 방식과 캐시 정책이 한 클래스에 섞이므로, 같은 인터페이스를 구현하는 `CachedConferenceRepository`로 기존 저장소를 감쌌다. 캐시는 메모리, localStorage, Firestore 순서로 찾고 1시간이 지나면 새로 읽는다.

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

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/data/decorators/CachedConferenceRepository.ts`, 조립: `src/main.tsx` |
| 적용 전 | `main.tsx`에서 `new FirestoreConferenceRepository(db)`를 그대로 사용. 목록 화면에 들어올 때마다 Firestore 문서 20개 읽기 |
| 적용 후 | `new CachedConferenceRepository(new FirestoreConferenceRepository(db), browserStorage())`로 한 줄만 바꿈. Firestore 구현과 화면 코드는 수정 없음. 1시간 안에는 다시 읽지 않음 |
| 검증 | `cachedRepository.test.ts` 6개: 캐시 만료, 새로고침 후 날짜 복원, 동시 요청을 한 번만 읽기, 깨진 캐시 무시, 실패 후 재시도, 캐시 비우기 |

1시간 동안은 새로 동기화된 내용이 늦게 보이는 단점이 있다.

### 9. Composite

리팩터링 전에는 `matchesFilter` 함수 하나에 분야, 검색어, 마감 남은 것만, 즐겨찾기만 보기 조건이 `if`문으로 이어져 있었다. 필터를 추가할 때마다 이 함수를 고쳐야 했고, 조건을 어떻게 조합하는지가 코드 속에 숨어 있었다. 그래서 조건 하나와 조건 묶음을 같은 인터페이스로 만들고 트리처럼 조합하게 바꿨다. 예를 들어 "Vision 또는 AI/ML 분야에서 'seoul'이 들어가고 마감이 남은 학회"는 `AllOf[AnyOf[FieldIs(vision), FieldIs(ml)], TextMatches('seoul'), HasOpenDeadline]`이 된다.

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

적용 전 코드(`before-patterns`의 `src/domain/conferenceList.ts`):

```ts
export function matchesFilter(c: Conference, f: ConferenceFilter, ctx: FilterContext): boolean {
  if (f.fields.length && !c.fields.some((x) => f.fields.includes(x))) return false
  const q = f.query.trim().toLowerCase()
  if (q && ![c.title, c.fullName, c.location ?? '', c.id].some((s) => s.toLowerCase().includes(q))) return false
  if (f.openOnly && !nextPaperDeadline(c, ctx.now)) return false
  if (f.bookmarkedOnly && !ctx.bookmarked.has(c.id)) return false
  return true
}
```

| 항목 | 내용 |
|---|---|
| 코드 위치 | `src/domain/filters.ts` (`ConferenceSpec`, `FieldIs`, `TextMatches`, `HasOpenDeadline`, `IsBookmarked`, `AllOf`, `AnyOf`, `specFromFilter`) |
| 적용 전 | 위의 `matchesFilter` 한 함수. 새 조건은 이 함수에 `if`를 추가해야 함. 현재 필터를 설명할 방법 없음 |
| 적용 후 | 새 조건은 클래스를 하나 추가하면 됨. 각 조건의 `describe()`로 현재 필터를 목록 위에 문장으로 표시 |
| 검증 | `conferenceList.test.ts`: 중첩 조합, 빈 묶음, 설명 문구. 테스트 안에서 연도 조건(`YearIs`)을 새로 만들어 기존 코드 수정 없이 조합되는 것을 확인 |

### 10. Chain of Responsibility

동기화한 데이터를 저장하기 전에 검사하는 `validateConference` 함수도 `if`문이 길게 이어져 있었다. 검사를 추가하거나 순서를 바꾸기 불편했고, 필수 항목이 빠진 데이터에도 나머지 검사가 다 실행됐다. 그래서 검사 하나를 처리자 하나로 나누고 사슬처럼 이었다. 각 처리자는 자기 검사를 한 뒤 다음 처리자로 넘길지 정한다. 필수 항목이 없으면 첫 처리자에서 멈추고, 나머지는 문제를 기록만 하고 넘겨서 여러 문제를 한 번에 보고한다.

```mermaid
flowchart LR
  P[SyncPipeline] --> R[필수 항목<br/>없으면 중단]
  R --> V[값 형식] --> L[링크] --> D[마감] --> G[규정]
```

적용 전 코드(`before-patterns`의 `scripts/sync/SyncPipeline.ts`):

```ts
export function validateConference(c: ConferencePatch): string[] {
  const errors: string[] = []
  if (!c.title) errors.push('title 없음')
  if (!c.series) errors.push('series 없음')
  if (!c.year || c.year < 2000 || c.year > 2100) errors.push('year 범위 오류')
  if (!c.fields?.length) errors.push('fields 없음')
  else if (c.fields.some((f) => !(RESEARCH_FIELDS as readonly string[]).includes(f))) errors.push('알 수 없는 field')
  if (!c.link || !/^https?:\/\//.test(c.link)) errors.push('link 오류')
  if (!c.sourceTimezone) errors.push('sourceTimezone 없음')
  if (!c.deadlines?.some((d) => d.type === 'paper')) errors.push('논문 마감 항목 없음')
  return errors
}
```

| 항목 | 내용 |
|---|---|
| 코드 위치 | `scripts/sync/validation/ValidationChain.ts` (`RequiredFields`, `FieldValues`, `Link`, `Deadlines`, `Guideline` 처리자, `defaultValidationChain`), 사용: `scripts/sync/SyncPipeline.ts` |
| 적용 전 | 위의 `validateConference` 한 함수. 필수 항목이 없어도 모든 검사를 실행. 검사 추가는 함수 수정 |
| 적용 후 | 필수 항목이 없으면 바로 중단. 검사 2개를 처리자로 새로 추가함(예상 마감인데 근거 회차가 빠진 경우, 학회 연도보다 나중 회차의 규정이 붙은 경우) |
| 검증 | `validationChain.test.ts` 8개: 정상 통과, 필수 누락 시 중단, 여러 문제 동시 보고, 새 처리자를 끼운 체인 |

### 패턴을 쓰고 나서 느낀 점

파일과 클래스가 많이 늘었다. 처음 코드를 보는 사람은 `main.tsx`부터 따라가야 전체 흐름이 보인다. 즐겨찾기 버튼 하나를 눌러도 서비스, 명령, 기록, 저장소, 이벤트 버스를 차례로 거치니 기능에 비해 단계가 많은 편이다. 대신 단계마다 따로 테스트할 수 있게 됐고, 규정 출처나 일정표를 추가할 때 기존 코드를 거의 건드리지 않아도 됐다.

## 04 검증 결과

### 자동 테스트

PR을 올릴 때마다 GitHub Actions에서 린트, 타입 검사, 단위 테스트, 빌드, 보안 규칙 테스트를 실행했다.

| 테스트 파일 | 개수 | 확인하는 내용 |
|---|---|---|
| `deadline.test.ts` | 50 | 시간대 해석, 실제 CVPR, ICRA, RSS 마감값 변환, 잘못된 날짜 거절, KST와 AoE의 D-day 차이, 연도 경계, 윤년 |
| `guideline.test.ts` | 27 | 페이지 규정 표시, 일정표 변환, 지난 일정과 다음 일정 판단, 실제 `seed/guidelines.yml` 전체 검사 |
| `sync.test.ts` | 21 | ccf 형식 변환, 최신 회차 선택, TBD, 예상 마감, 출처 우선순위, 다운로드 재시도, 일부 실패 |
| `auth.test.ts` | 20 | Firebase 오류 코드 변환, 이메일 형식, 비밀번호 6자, 비밀번호 확인 |
| `conferenceList.test.ts` | 16 | 정렬 3가지, 필터 조합, 즐겨찾기 필터 |
| `bookmarkService.test.ts` | 12 | 이벤트 버스, 명령 기록, 저장 성공과 실패, Undo |
| `validationChain.test.ts` | 8 | 검증 사슬, 비활성화 대상 판단 |
| `cachedRepository.test.ts` | 6 | 캐시 만료, 새로고침 후 복원, 동시 요청, 실패 |
| 합계 | 160 | 모두 통과 |

### 보안 규칙 테스트

`npm run test:rules`는 Firestore 에뮬레이터에 실제 `firestore.rules`를 올리고, 로그인 안 한 사용자, alice, bob 세 사람으로 요청을 보내 본다. 17개 모두 통과했다.

| 준비 | 해 본 것 | 예상 | 결과 |
|---|---|---|---|
| 학회 `rss27`, alice의 즐겨찾기(메모 "grasping") | 로그인 없이 학회 읽기 | 거절 | 거절 |
| 위와 같음 | alice, bob으로 학회 읽기 | 허용 | 허용 |
| 위와 같음 | alice로 학회 생성, 수정, 삭제 | 거절 | 거절 |
| 위와 같음 | alice가 자기 프로필 읽기, 쓰기 | 허용 | 허용 |
| 위와 같음 | bob이 alice 프로필 읽기, 쓰기 | 거절 | 거절 |
| 학회 `icml27` 있음 | alice가 즐겨찾기 생성 | 허용 | 허용 |
| 위와 같음 | 없는 학회, 추가 필드, 임의 생성 시각으로 생성 | 거절 | 거절 |
| alice 즐겨찾기 | alice가 메모를 200자로 수정 | 허용 | 허용 |
| 위와 같음 | 201자 메모, 숫자 메모, 생성 시각 변경 | 거절 | 거절 |
| 위와 같음 | bob이 alice 즐겨찾기 읽기, 목록, 수정, 삭제, 덮어쓰기 | 거절, 메모 유지 | 모두 거절, 메모 "grasping" 그대로 |
| 위와 같음 | 로그인 없이 읽기, 쓰기 | 거절 | 거절 |
| 없음 | 규칙에 없는 경로 읽기, 쓰기 | 거절 | 거절 |

테스트가 정말 규칙을 검사하고 있는지도 확인했다. 즐겨찾기 읽기 규칙을 일부러 "로그인한 사람 누구나"로 느슨하게 바꿔 봤다. 그러자 "bob은 alice의 즐겨찾기를 읽을 수 없다" 테스트가 실패했다. 확인한 뒤 규칙은 원래대로 돌려놓았다.

### 직접 확인한 것

배포한 사이트에서 테스트 계정 두 개(A, B)로 직접 확인했다.

| 확인한 것 | 한 일 | 기대한 결과 | 결과 |
|---|---|---|---|
| 회원가입과 로그인 (로컬) | 새 계정으로 가입 후 로그인 | 목록 화면으로 이동 | 확인 |
| GitHub Pages 배포 | 외부 주소로 접속해 로그인, 즐겨찾기 | 저장되고 표시됨 | 확인 |
| 새로고침 | 즐겨찾기 후 새로고침 | 별이 그대로 | 확인 |
| JCloud 배포 | `http://s.jedutools.io:22121/` 접속해 로그인, 즐겨찾기 | 정상 동작 | 확인 |
| 하위 주소 직접 접속 | Pages의 `/before-aoe/login`, JCloud의 `/login`을 주소창에 직접 입력 | 앱이 열림 | 확인 |
| 로그인 없이 접근 (JCloud) | 로그아웃 상태로 목록 주소 접속 | 로그인 화면으로 이동 | 확인 |
| 틀린 비밀번호 (JCloud) | 계정 A에 틀린 비밀번호 입력 | 오류 문구, 로그인 안 됨 | 확인 |
| 입력 오류 (JCloud) | 이메일 형식이 아닌 값, 짧은 비밀번호로 가입 | 오류 문구, 가입 안 됨 | 확인 |
| 다시 로그인 (JCloud) | 계정 A로 즐겨찾기 2~3개와 메모 1개 저장 후 로그아웃, 재로그인 | 별과 메모가 그대로 | 확인 |
| Undo (JCloud) | 별 해제 후 알림의 Undo | 별이 돌아옴 | 확인 |
| 다른 계정 (JCloud) | 계정 B로 로그인 | A의 별과 메모가 안 보임 | 확인 |

Undo로 메모까지 돌아오는지는 화면이 아니라 서비스 단위 테스트로 확인했다. 계정 B가 A의 문서를 직접 요청했을 때 거절되는지는 위의 보안 규칙 테스트로 확인했다.

### 만들면서 고친 문제

**다운로드에 한 번 실패한 학회가 목록에서 사라질 수 있었다.** 동기화할 때 이번 목록에 없는 학회를 모두 예전 회차로 보고 비활성화했기 때문이다. 같은 학회의 새 회차로 바뀐 경우에만 비활성화하도록 고쳤다. (커밋 `2948ee3`)

**규정이 없는 학회를 저장할 때 동기화 전체가 실패할 수 있었다.** 병합 옵션 없는 `set()`에 `FieldValue.delete()`를 넣은 게 원인이었다. 필드를 아예 빼는 방식으로 바꿨다. (커밋 `2948ee3`)

**보안 규칙 테스트가 CI에서만 실패했다.** 내 컴퓨터(Windows)에서는 통과했는데 GitHub Actions(Linux)에서는 `Unterminated quoted string` 오류가 났다. npm 스크립트를 등록하는 과정에서 따옴표가 깨진 것이었다. 스크립트를 직접 고치고 `sh -n`으로 문법을 확인했다. (커밋 `22bdd3c`, PR #12)

**로컬에서 동기화를 미리 돌리면 일부 학회가 빠졌다.** GitHub API를 로그인 없이 쓰면 시간당 60번까지만 호출할 수 있는데 그 한도를 넘었고, 일부 네트워크에서는 raw 주소가 막혀 있었다. 한도가 없는 주소를 먼저 쓰고 실패하면 API로 다시 시도하게 했다. GitHub Actions에서는 토큰을 써서 한도 문제가 없다. (커밋 `d5af322`)

**D-day 테스트의 기댓값이 틀렸다.** 연말 경계 사례에서 내가 계산한 기댓값이 틀렸는데, KST로는 이미 1월 1일이었다. 코드는 맞았기 때문에 테스트 기댓값만 고치고 이 사례는 경계 테스트로 남겨 두었다. (커밋 `ef89f1e`)

### 남은 한계

공개 데이터와 공식 홈페이지 값이 다를 때가 있다. 예를 들어 ICRA 2027 마감은 홈페이지 본문에는 9월 15일, 일정표에는 9월 16일로 적혀 있다. 보정 파일(`seed/overrides.yml`)에 공식 값을 적으면 그 값이 우선 적용되지만, 어느 쪽이 맞는지는 사람이 확인해야 한다. Pacific Graphics 2026처럼 공식 페이지에 날짜가 두 개씩 적힌 경우에도 어느 쪽이 맞는지 판단하지 않고 둘 다 보여 준다.

## 05 개발 과정

### GitHub 작업 이력

기능마다 브랜치를 만들고 Pull Request를 올렸다. CI가 통과한 것을 확인한 뒤 병합했다.

| PR | 브랜치 | 내용 |
|---|---|---|
| #1 | `chore/project-setup` | 프로젝트 뼈대, CI |
| #2 | `feat/deadline-domain` | 시간대 변환, D-day |
| #3 | `feat/auth` | 로그인, 회원가입, 로그아웃 |
| #4 | `feat/conference-sync` | 학회 데이터 동기화 |
| #5 | `feat/estimated-deadlines` | 예상 마감 |
| #6 | `feat/conference-list` | 학회 목록, 보안 규칙 |
| #7 | `feat/english-ui` | 화면 문구 영어로 통일 |
| #8 | `feat/bookmarks` | 즐겨찾기, 메모 |
| #9 | `feat/guidelines` | 투고 규정 |
| #10 | `feat/official-timelines` | 학회별 공식 일정표 |
| #11 | `refactor/patterns` | 패턴 6개 리팩터링, 동기화 버그 수정 |
| #12 | `test/firestore-rules` | 보안 규칙 테스트, CI 수정 |
| #13 | `feat/github-pages` | GitHub Pages 자동 배포 |
| #14 | `deploy/jcloud` | JCloud 배포 |
| #15 | `docs/readme` | README 정리 (Issue #16) |
| #19 | `docs/demo-video` | 시연 영상 링크 (Issue #17) |

GitHub Actions 워크플로는 세 개다. `ci.yml`은 PR마다 린트, 타입 검사, 테스트, 빌드, 보안 규칙 테스트를 돌린다. `sync.yml`은 매주 월요일 오전 3시(KST)에 학회 데이터를 갱신하고, 필요하면 직접 실행할 수도 있다. `deploy-pages.yml`은 main에 병합될 때마다 GitHub Pages에 배포한다.

### 배포

최종 배포는 JCloud에 했다. Ubuntu 24.04 인스턴스(micro)를 만들고 nginx를 설치해 빌드한 파일을 올렸다. JCloud는 인스턴스의 내부 포트를 공용 주소의 다른 포트로 연결해 주는데, 이 인스턴스는 웹(80번)이 `s.jedutools.io:22121`, SSH(7777번)가 `s.jedutools.io:12121`로 연결되어 있다.

React Router를 쓰기 때문에 `/login` 같은 주소로 바로 들어오면 nginx가 404를 낼 수 있다. 그래서 없는 경로는 `index.html`을 돌려주도록 `try_files`를 설정했다. 배포는 `deploy/deploy-jcloud.sh` 스크립트로 한다. 빌드한 파일을 올린 뒤 폴더를 한 번에 바꾸고, nginx 설정 검사가 통과하면 다시 불러온다. Firebase 로그인이 되도록 승인된 도메인에 `s.jedutools.io`를 추가했다.

### 내가 한 일

- 주제와 대상 사용자를 정하고, 넣을 학회 20개를 골랐다.
- 기능 방향을 정했다. 시제품을 써 보고 투고 계획 기능을 뺐고, 미발표 마감을 지난 회차로 예상해 `(est.)`로 보여 주자는 아이디어를 냈다. 학회별 공식 일정표와 규정을 More에 넣고 공식 단계 이름을 그대로 쓰자고 정했고, 화면 문구는 영어로 통일했다.
- Firebase 프로젝트를 만들고 설정했다(인증, Firestore, 보안 규칙 게시, 승인된 도메인). GitHub의 Secrets, Pages, Issue를 설정했고 JCloud 인스턴스를 만들었다.
- 모든 Pull Request를 검토하고 병합했다.
- 배포한 사이트에서 계정 두 개로 직접 동작을 확인했고 시연 영상을 녹화했다.

### 외부 자료와 AI 사용

| 구분 | 내용 | 사용한 방식 | 확인 방법 |
|---|---|---|---|
| 프로젝트 템플릿 | create-vite `react-ts` (MIT) | 생성된 뼈대만 쓰고 예제 코드는 지움 | 빌드, CI |
| 학회 마감 데이터 | [ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) (MIT) | 데이터만 사용. 변환, 병합, 검사 코드는 이 프로젝트에서 작성 | 단위 테스트, 공식 사이트와 대조 |
| 투고 규정, 일정표 | 각 학회 공식 CFP, Important Dates 페이지 | 사실 정보를 요약해 기록. 조사할 때 AI 도움을 받음 | 2026년 11월 28일 기준 공식 페이지에서 확인한 값만 기록. 항목마다 출처 주소와 확인 날짜를 남김 |
| 라이브러리 | React, React Router, Firebase SDK, Tailwind CSS, Vitest, yaml, firebase-admin, firebase-tools, @firebase/rules-unit-testing | 공개 API 사용 | |
| AI 도구 | Claude Code | 구현 계획과 설계 제안, 코드와 테스트 작성, 학회 공식 홈페이지 조사, 오류 원인 분석과 수정, 서버 배포 작업, README와 보고서 초안 작성에 사용. 기능 방향과 범위, 외부 서비스 설정, 병합 여부는 내가 결정함 | 모든 코드는 자동 테스트(단위 160개, 규칙 17개)와 CI를 통과한 뒤 직접 검토하고 병합. 화면 동작은 배포한 사이트에서 직접 확인. 보고서에는 실제로 확인한 것만 "확인"으로 적음 |

## 부록: 확인 방법

- 설치, 실행, 테스트 방법과 Firebase 설정은 [README.md](../README.md)에 있다.
- 디자인 패턴 요약표는 [docs/design-patterns.md](design-patterns.md)에 있다.
- 배포 주소에서 다음 순서로 확인하면 주요 기능을 볼 수 있다.
  1. 회원가입하거나 테스트 계정으로 로그인한다.
  2. 학회 목록에서 분야 필터, 검색, 정렬, KST/AoE 전환을 해 본다.
  3. RSS나 WACV 카드의 More를 눌러 공식 일정표와 투고 규정을 본다. ICCV 카드에서는 `(est.)` 예상 마감을 볼 수 있다.
  4. 별을 눌러 즐겨찾기하고 메모를 적은 뒤, 해제하고 알림의 Undo로 되돌린다.
  5. 새로고침하거나 로그아웃 후 다시 로그인해도 즐겨찾기와 메모가 남아 있는지 본다.
  6. 다른 계정으로 로그인하면 앞 계정의 즐겨찾기가 보이지 않는다.
