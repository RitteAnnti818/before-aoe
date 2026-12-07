# ConfTrack (before-aoe)

학회 마감일과 내 투고 계획을 함께 관리하는 웹 서비스입니다.
Vision · AI/ML · Robotics · Graphics 분야 20개 학회의 마감일을 AoE/KST 기준 D-day로 보여 주고,
"논문 A → 학회 B" 투고 계획을 준비부터 결과까지 상태별로 관리합니다.

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프런트엔드 | React 19, TypeScript, Vite, React Router, Tailwind CSS |
| 인증·데이터 | Firebase Authentication, Cloud Firestore |
| 테스트 | Vitest |
| CI | GitHub Actions (lint → test → build) |
| 배포 | JCloud |

## 로컬 실행

Node.js 22 이상이 필요합니다 (`.nvmrc` 기준 26).

1. Firebase 콘솔에서 프로젝트를 만들고 **Authentication > 이메일/비밀번호**, **Firestore**를 활성화합니다.
2. `.env.example`을 `.env.local`로 복사한 뒤 웹 앱의 `firebaseConfig` 값을 채웁니다. (`.env.local`은 git에 올라가지 않습니다.)

```bash
npm install      # 의존성 설치
npm run dev      # 개발 서버 (http://localhost:5173)
npm test         # 단위 테스트
npm run test:rules  # Firestore 보안 규칙 테스트 (Firestore 에뮬레이터, Java 21 이상 필요)
npm run lint     # 린트
npm run build    # 프로덕션 빌드 (dist/)
```

## 배포

같은 빌드 결과물(`dist/`)을 두 곳에 배포합니다. 기본 경로만 다릅니다.

| 대상 | 주소 | 빌드 | 새로고침 404 대응 |
|---|---|---|---|
| JCloud (최종 제출) | http://s.jedutools.io:22121/ | `npm run build` | nginx `try_files $uri /index.html` |
| GitHub Pages (미리보기·백업) | `https://<user>.github.io/before-aoe/` | `BASE_PATH=/before-aoe/ npm run build` | `404.html` 복사 |

GitHub Pages 는 `main` 에 병합되면 `Deploy to GitHub Pages` 워크플로가 자동 배포합니다. 준비 사항:
- 저장소 **Settings → Pages → Source: GitHub Actions**
- 저장소 Secret `FIREBASE_WEB_ENV`: `.env.local` 내용 그대로
- Firebase 콘솔 **Authentication → 설정 → 승인된 도메인**에 `<user>.github.io` 추가

### JCloud

Ubuntu 24.04 인스턴스(micro) + nginx. JCloud 가 서버 내부 포트를 공용 주소 `s.jedutools.io` 의 포트로 연결해 줍니다.

| 서버 내부 | 외부 주소 | 용도 |
|---|---|---|
| 7777 (SSH) | `s.jedutools.io:12121` | 배포용 접속 (`ubuntu` 계정, 키 페어 로그인) |
| 80 (nginx) | `http://s.jedutools.io:22121/` | 서비스 주소 |

배포는 로컬 Git Bash 에서 한 줄로 합니다. `.env.local` 로 빌드한 `dist/` 를 올리고 nginx 설정([deploy/nginx/conftrack.conf](deploy/nginx/conftrack.conf))을 적용합니다.

```bash
bash deploy/deploy-jcloud.sh   # 키: ~/.ssh/conftrack-key.pem (저장소에 넣지 않음)
```

서버 최초 준비는 `sudo apt-get install -y nginx` 한 번입니다. Firebase 콘솔 **승인된 도메인**에 `s.jedutools.io` 를 추가해야 로그인이 됩니다.

## 학회 데이터 동기화

학회 20개(`seed/catalog.yml`)의 마감 정보를 공개 데이터에서 받아 Firestore `conferences` 컬렉션에 저장합니다.
브라우저는 이 컬렉션을 읽기만 하고, 쓰기는 이 스크립트(Admin SDK)만 합니다.

```
ccf-deadlines YAML  ─┐
seed/guidelines.yml ─┼─ 수집 → 파싱 → 공통 형식 변환 → 검증 ─→ 우선순위 병합 → Firestore
seed/overrides.yml  ─┘                (소스마다 동일한 순서)      (보정 파일 > 규정 > ccf)
```

- `seed/guidelines.yml`: 학회별 투고 규정(페이지 제한, 심사 단계, 유의 사항). 공개 데이터가 없어 각 학회 공식 CFP를 직접 확인해 출처 URL과 확인 날짜를 함께 기록합니다. 공식 출처로 확인하지 못한 학회(IROS)는 넣지 않습니다.

```bash
npm run sync:dry   # 미리보기: out/conferences.json 생성 (Firebase 불필요)
npm run sync       # Firestore 저장: 환경 변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON) 필요
```

- GitHub Actions `Sync conferences` 워크플로가 매주 월요일 03:00(KST)에 실행합니다. 수동 실행도 가능합니다.
- 저장소 Secrets에 `FIREBASE_SERVICE_ACCOUNT`를 등록해야 합니다.
- 공개 데이터가 공식 사이트와 다르면 `seed/overrides.yml`에 공식 값을 적습니다. 이 값이 가장 우선합니다.
- 목록에서 빠진 예전 회차는 삭제하지 않고 `active: false`로 비활성화합니다. 투고 계획이 참조할 수 있기 때문입니다.

## 폴더 구조

```
src/
  domain/     도메인 규칙 (마감일·시간대, 투고 상태)
  services/   서비스 계층 (투고 처리, 명령, 검증)
  data/       저장소 (Firestore / InMemory)
  infra/      Firebase 인증 어댑터, 이벤트 버스
  ui/         화면 (pages, components, hooks)
scripts/sync/ 학회 데이터 동기화 (GitHub Actions에서 실행)
tests/unit/   단위 테스트
```

## 외부 자료 및 출처

| 항목 | 출처 | 라이선스 | 사용 방식 |
|---|---|---|---|
| 프로젝트 초기 뼈대 | [create-vite](https://github.com/vitejs/vite/tree/main/packages/create-vite) `react-ts` 템플릿 | MIT | 생성 후 데모 코드 제거 |
| 학회 마감 데이터 | [ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) | MIT | 1순위 데이터 소스. 동기화 스크립트가 받아 변환 (테스트에 형식 일부 인용) |
| 학회 보조 정보 | [huggingface/ai-deadlines](https://github.com/huggingface/ai-deadlines) | MIT | 장소·회의 기간 보조 (예정) |
| 투고 규정 | 각 학회 공식 Call for Papers / Author Guidelines (`seed/guidelines.yml` 의 `source`) | — | 사실 정보를 요약해 기록, 항목마다 출처 링크 표시 |
