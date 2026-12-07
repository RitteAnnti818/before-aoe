# ConfTrack (before-aoe)

[![CI](https://github.com/RitteAnnti818/before-aoe/actions/workflows/ci.yml/badge.svg)](https://github.com/RitteAnnti818/before-aoe/actions/workflows/ci.yml)
[![Sync conferences](https://github.com/RitteAnnti818/before-aoe/actions/workflows/sync.yml/badge.svg)](https://github.com/RitteAnnti818/before-aoe/actions/workflows/sync.yml)

Vision · AI/ML · Robotics · Graphics 분야 **20개 학회의 논문 마감일**을 한곳에서 보는 웹 서비스입니다.
학회마다 다른 시간대(AoE 등)를 KST/AoE 로 맞춰 D-day 로 보여 주고, 학회별 **공식 심사 일정표와 투고 규정**을 함께 보여 줍니다.
관심 학회는 즐겨찾기하고 메모를 남길 수 있습니다.

| | 주소 |
|---|---|
| **서비스 (JCloud, 최종 제출)** | http://s.jedutools.io:22121/ |
| 미리보기·백업 (GitHub Pages) | https://ritteannti818.github.io/before-aoe/ |
| 시연 영상 (2분 56초) | https://youtu.be/dGNNhgzOLGU |

> 학회 목록은 로그인 후 볼 수 있습니다. 회원가입(이메일·비밀번호) 후 바로 사용할 수 있습니다.

## 주요 기능

| 기능 | 설명 |
|---|---|
| 마감 D-day | 7일 이내 빨강, 30일 이내 주황, 그 외 초록. 날짜 기준 D-day, 지난 마감은 `Closed`. KST ↔ AoE 표시 전환 |
| 예상 마감 | 아직 발표되지 않은 학회는 지난 회차 날짜로 1년 뒤를 추정해 `(est.)` 로 구분 표시 |
| 공식 일정표·규정 | 카드의 **More**: 학회 공식 용어 그대로의 단계별 일정(지난·다음·예정 표시), 페이지 제한, 심사 방식, 출처 링크와 확인 날짜 |
| 검색·필터·정렬 | 이름·장소 검색, 분야 필터, 마감 남은 학회만, 즐겨찾기만 / 마감 임박순·이름순·분야순 |
| 즐겨찾기·메모 (CRUD) | 별표로 추가·해제, 메모(200자) 작성·수정. 변경 직후 알림의 **Undo** 로 되돌리기 |
| 인증 | Firebase 이메일·비밀번호 회원가입·로그인·로그아웃, 비로그인 시 로그인 화면으로 이동 |
| 자동 동기화 | 매주 월요일 03:00 KST, GitHub Actions 가 공개 데이터와 공식 정보를 합쳐 Firestore 갱신 |

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프런트엔드 | React 19, TypeScript, Vite, React Router, Tailwind CSS |
| 인증·데이터 | Firebase Authentication, Cloud Firestore (Security Rules) |
| 테스트 | Vitest (단위 160개), Firestore 에뮬레이터 + `@firebase/rules-unit-testing` (보안 규칙 17개) |
| CI·자동화 | GitHub Actions: CI(lint → 타입 검사 → 테스트 → 빌드, 규칙 테스트), 주간 동기화, Pages 배포 |
| 배포 | JCloud (Ubuntu 24.04 + nginx), GitHub Pages |

## 디자인 패턴 (10종)

자세한 역할·위치·전후 비교는 [docs/design-patterns.md](docs/design-patterns.md) 에 있습니다. 적용 전 상태는 태그 `before-patterns` 입니다.

| 패턴 | 적용 위치 |
|---|---|
| Adapter | 데이터 소스별 형식 통일 (`scripts/sync/adapters/`), Firebase 인증 (`src/infra/auth/`) |
| Template Method | 동기화 순서 fetch → parse → transform → validate (`scripts/sync/SourceJob.ts`) |
| Strategy | 정렬·시간대 표시 (`src/domain/conferenceList.ts`) |
| Repository | 화면과 Firestore 분리 (`src/data/`) |
| Observer | 이벤트 버스로 즐겨찾기 상태·알림 갱신 (`src/infra/events/`) |
| Command | 즐겨찾기 추가·해제·메모 수정 + Undo (`src/services/bookmarks/commands.ts`) |
| Facade | 즐겨찾기 단일 진입점 `BookmarkService` |
| Decorator | 학회 데이터 캐시 `CachedConferenceRepository` |
| Composite | 필터 조건 조합 (`src/domain/filters.ts`) |
| Chain of Responsibility | 동기화 데이터 검증 (`scripts/sync/validation/`) |

## 데이터 접근 규칙

[firestore.rules](firestore.rules) 로 서버에서 강제하고, [tests/rules](tests/rules/firestore.rules.test.ts) 에서 비로그인·본인·다른 사용자 경우를 자동 검사합니다.

| 데이터 | 읽기 | 쓰기 |
|---|---|---|
| `conferences/{id}` 학회 | 로그인 사용자 | 불가 (동기화 스크립트의 Admin SDK 만) |
| `users/{uid}/bookmarks/{confId}` 즐겨찾기 | 본인만 | 본인만. 존재하는 학회만, 메모 200자 이하, 수정 시 메모만 변경 |
| 그 외 | 불가 | 불가 |

## 로컬 실행

Node.js 22 이상이 필요합니다 (`.nvmrc` 기준 26).

1. Firebase 콘솔에서 프로젝트를 만들고 **Authentication > 이메일/비밀번호**, **Firestore**를 활성화합니다.
2. `.env.example`을 `.env.local`로 복사한 뒤 웹 앱의 `firebaseConfig` 값을 채웁니다. (`.env.local`은 git에 올라가지 않습니다.)
3. [firestore.rules](firestore.rules) 를 Firebase 콘솔 **Firestore → 규칙**에 게시합니다.

```bash
npm install         # 의존성 설치
npm run dev         # 개발 서버 (http://localhost:5173)
npm test            # 단위 테스트
npm run test:rules  # Firestore 보안 규칙 테스트 (Firestore 에뮬레이터, Java 21 이상 필요)
npm run lint        # 린트
npm run build       # 프로덕션 빌드 (dist/)
```

## 배포

같은 빌드 결과물(`dist/`)을 두 곳에 배포합니다. 기본 경로만 다릅니다.

| 대상 | 주소 | 빌드 | 새로고침 404 대응 |
|---|---|---|---|
| JCloud (최종 제출) | http://s.jedutools.io:22121/ | `npm run build` | nginx `try_files $uri /index.html` |
| GitHub Pages (미리보기·백업) | https://ritteannti818.github.io/before-aoe/ | `BASE_PATH=/before-aoe/ npm run build` | `404.html` 복사 |

두 주소 모두 Firebase 콘솔 **Authentication → 설정 → 승인된 도메인**에 등록되어 있어야 로그인이 됩니다.

### JCloud

Ubuntu 24.04 인스턴스(micro) + nginx. JCloud 가 서버 내부 포트를 공용 주소 `s.jedutools.io` 의 포트로 연결해 줍니다.

| 서버 내부 | 외부 주소 | 용도 |
|---|---|---|
| 7777 (SSH) | `s.jedutools.io:12121` | 배포용 접속 (`ubuntu` 계정, 키 페어 로그인) |
| 80 (nginx) | http://s.jedutools.io:22121/ | 서비스 주소 |

배포는 로컬 Git Bash 에서 한 줄로 합니다. `.env.local` 로 빌드한 `dist/` 를 올리고 nginx 설정([deploy/nginx/conftrack.conf](deploy/nginx/conftrack.conf))을 적용합니다.

```bash
bash deploy/deploy-jcloud.sh   # 키: ~/.ssh/conftrack-key.pem (저장소에 넣지 않음)
```

서버 최초 준비는 `sudo apt-get install -y nginx` 한 번입니다.

### GitHub Pages

`main` 에 병합되면 `Deploy to GitHub Pages` 워크플로가 자동 배포합니다.
준비 사항: **Settings → Pages → Source: GitHub Actions**, 저장소 Secret `FIREBASE_WEB_ENV`(`.env.local` 내용).

## 학회 데이터 동기화

학회 20개(`seed/catalog.yml`)의 마감 정보를 받아 Firestore `conferences` 컬렉션에 저장합니다.
브라우저는 이 컬렉션을 읽기만 하고, 쓰기는 이 스크립트(Admin SDK)만 합니다.

```
ccf-deadlines YAML  ─┐
seed/guidelines.yml ─┼─ 수집 → 파싱 → 공통 형식 변환 → 검증 ─→ 우선순위 병합 → Firestore
seed/overrides.yml  ─┘                (소스마다 동일한 순서)      (보정 파일 > 규정 > ccf)
```

- `seed/guidelines.yml`: 학회별 공식 일정표(공식 단계 이름 그대로)와 투고 규정. 각 학회 공식 CFP 를 직접 확인해 출처 URL 과 확인 날짜를 함께 기록합니다. CFP 가 아직 없는 학회(IROS 2027)는 확인된 사실만 메모로 남깁니다.
- `seed/overrides.yml`: 공개 데이터가 공식 사이트와 다를 때 공식 값을 적습니다. 가장 우선합니다.

```bash
npm run sync:dry   # 미리보기: out/conferences.json 생성 (Firebase 불필요)
npm run sync       # Firestore 저장: 환경 변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON) 필요
```

- GitHub Actions `Sync conferences` 워크플로가 매주 월요일 03:00(KST)에 실행합니다. 수동 실행도 가능합니다(`dry_run` 선택).
- 저장소 Secret `FIREBASE_SERVICE_ACCOUNT` 가 필요합니다.
- 새 회차로 교체된 예전 회차 문서는 삭제하지 않고 `active: false` 로 비활성화합니다. 사용자의 즐겨찾기가 남아 있을 수 있기 때문입니다. 다운로드에 실패한 학회는 건드리지 않습니다.

## 폴더 구조

```
src/
  domain/     도메인 규칙 (마감일·시간대·D-day, 공식 일정표, 필터·정렬, 입력 검사)
  services/   서비스 계층 (즐겨찾기 Facade·Command, 이벤트 정의)
  data/       저장소 (Firestore / InMemory 구현, 캐시 Decorator)
  infra/      Firebase 초기화·인증 어댑터, 이벤트 버스
  ui/         화면 (pages, components, hooks, auth)
  main.tsx    조립 지점 (구현체 연결)
scripts/sync/ 학회 데이터 동기화 (GitHub Actions 에서 실행)
seed/         학회 목록, 공식 일정표·규정, 보정 값
tests/unit/   단위 테스트
tests/rules/  Firestore 보안 규칙 테스트
deploy/       JCloud nginx 설정, 배포 스크립트
docs/         디자인 패턴 정리
```

## 외부 자료 및 출처

| 항목 | 출처 | 라이선스 | 사용 방식 |
|---|---|---|---|
| 프로젝트 초기 뼈대 | [create-vite](https://github.com/vitejs/vite/tree/main/packages/create-vite) `react-ts` 템플릿 | MIT | 생성 후 데모 코드 제거 |
| 학회 마감 데이터 | [ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) | MIT | 1순위 데이터 소스. 동기화 스크립트가 받아 변환 (테스트에 형식 일부 인용) |
| 공식 일정표·투고 규정 | 각 학회 공식 Call for Papers / Author Guidelines (`seed/guidelines.yml` 의 `source`) | — | 사실 정보를 요약해 기록, 항목마다 출처 링크 표시 |
| AI 코딩 도우미 | Claude Code | — | 설계·코드·테스트 작성 보조. 모든 변경은 자동 테스트와 CI 통과 후 PR 로 병합, 화면 동작은 직접 확인 |
