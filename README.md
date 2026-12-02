# 데이터베이스 연구실 홈페이지

| 메뉴 | 하위 메뉴 |
| --- | --- |
| 소개 | 연구실 소개 · 연구 분야 · 오시는 길 |
| 구성원 | 지도교수 · 멤버 · 졸업생 (멤버 클릭 → 참여 프로젝트 → 프로젝트 게시판) |
| 프로젝트 | 전체 · 진행 중 · 완료 (분류·검색·멤버별 필터) |
| 커뮤니티 | 공지사항 · 갤러리(랩실 사진 앨범) · 랩원 모집 |

- 메인: 메인 비주얼 → 연구 분야 → 최근 소식(공지 + 최근 프로젝트) → 프로젝트 분야 → 랩원 모집 배너
- 회원 관리: 회원가입 / 로그인 / 로그아웃 / 프로필 / 회원정보 수정 / 탈퇴
- 관리자 페이지: 회원 권한, 멤버 추가·수정·계정 연결

## 구성

| 구분 | 기술 | 위치 |
| --- | --- | --- |
| 클라이언트 | React 19 + Vite, react-router, framer-motion, SCSS | `src/` |
| 서버 | Node.js + Express 5 (JWT httpOnly 쿠키 인증) | `server/` |
| 데이터베이스 | MySQL 8 | `server/db/schema.sql` |

개발 중에는 Vite(3000)가 `/api` 요청을 Express(4000)로 프록시합니다.

## 처음 실행하기

```bash
# 1) 의존성 설치
npm install
npm run server:install

# 2) 서버 환경 변수 설정
#    server/.env.example 을 server/.env 로 복사한 뒤 DB_PASSWORD, JWT_SECRET, ADMIN_* 값을 수정
cp server/.env.example server/.env

# 3) DB 생성 + 테이블 + 최초 관리자 계정 + 멤버 초기 데이터(src/data/members.json)
npm run db:init

# 4) 클라이언트 + 서버 동시 실행
npm run dev:all
```

- 관리자 계정: `.env` 의 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 로 로그인 후 비밀번호를 변경하세요.
- `npm run db:init` 은 여러 번 실행해도 기존 데이터를 지우지 않습니다.

## 권한

| 기능 | 비로그인 · 방문자(visitor) | 랩원(member) | 관리자(admin) |
| --- | :---: | :---: | :---: |
| 구성원·프로젝트·공지사항·갤러리 보기 | ✔ | ✔ | ✔ |
| 자기 계정 관리 (이름·비밀번호 변경, 탈퇴) | 방문자만 | ✔ | ✔ |
| 자기 멤버 정보 수정 (사진, 소개, 관심 분야, GitHub) | | 본인 | 전체 |
| 프로젝트 등록 | | ✔ | ✔ |
| 프로젝트 수정 | | 작성자·참여 멤버 | 전체 |
| 프로젝트 삭제 | | 작성자 | 전체 |
| 공지사항·갤러리 작성 | | ✔ | ✔ |
| 공지사항·갤러리 수정·삭제 | | 본인 글 | 전체 |
| 공지 상단 고정 | | | ✔ |
| 멤버 추가·삭제, 직책·공개 여부 변경, 계정 연결 | | | ✔ |
| 회원 권한 변경·삭제 | | | ✔ |

- 회원가입하면 **방문자**로 시작합니다. 랩원이 가입했다면 관리자 페이지에서 권한을 **랩원**으로 바꿔주세요.
- 회원가입 시 이메일이 기존 멤버의 이메일과 같으면 해당 멤버 프로필과 자동으로 연결됩니다.
  (방문자는 연결돼 있어도 수정할 수 없고, 랩원 권한을 받으면 바로 수정할 수 있습니다)

### 랩원 계정 일괄 생성

```bash
npm run db:member-accounts            # 초기 비밀번호 1234
npm run db:member-accounts -- 임시비번  # 초기 비밀번호 지정
```

members 테이블에서 이메일이 있고 계정이 연결되지 않은 멤버마다 같은 이메일로 **랩원** 계정을 만들고 연결합니다.
이렇게 만든 계정은 **초기 비밀번호를 바꾸기 전까지 읽기만 가능**하며, 로그인하면 비밀번호 변경 화면으로 이동합니다.

## DB 구조

- `users` — 로그인 계정 (`role`: `user` | `admin`)
- `members` — 멤버 페이지 프로필 (`user_id` 로 계정과 1:1 연결)
- `projects` — 프로젝트 게시글 (`categories`: web, game, ai, database, etc 중 여러 개 — MySQL `SET`)
- `project_members` — 프로젝트 ↔ 참여 멤버 (N:M)
- `notices` — 공지사항 (`is_pinned` 상단 고정)
- `gallery_posts` / `gallery_photos` — 갤러리 앨범(제목) / 앨범 사진(순서, 첫 사진이 대표). 사진은 `images` 에 원본(최대 1920px)과 목록용 축소본(최대 720px, `variant_of`)으로 저장
- `images` — 업로드 이미지 (MEDIUMBLOB). 업로드 시 `sharp` 로 프로필 400×400 / 대표 이미지 최대 1280px webp 로 줄여 저장하고,
  `members.photo`·`projects.thumbnail` 에는 `/api/images/:id` 주소를 저장합니다.
  사진을 바꾸거나 삭제하면 이전 이미지도 지워지고, 업로드만 하고 저장하지 않은 이미지는 하루 뒤 자동 정리됩니다.
  기본 프로필 이미지 등 고정 이미지는 `public/images` 에 둡니다. DB 백업 하나로 사진까지 함께 백업됩니다.
- `attachments` — 프로젝트 첨부파일 **정보**(원래 이름, 저장 이름, 크기, 순서, 다운로드 수). 파일 자체는 `server/storage/attachments/`
  (`ATTACHMENT_DIR` 로 변경 가능, git 제외)에 UUID 이름으로 저장합니다. 파일당 50MB, 프로젝트당 10개, 허용 형식만 업로드 가능.
  프로젝트에서 빼거나 프로젝트를 삭제하면 파일도 지워지고, 저장하지 않은 임시 파일은 하루 뒤 자동 정리됩니다.
  **백업 시 DB 와 함께 `server/storage/` 폴더도 백업하세요.**

## 로그인 유지 시간

- 로그인하면 **1시간** 동안 유지되며(`JWT_EXPIRES_IN`, 기본 `1h`), 시간이 지나면 알림 없이 로그아웃됩니다.
- 헤더의 `MM:SS` 버튼에 남은 시간이 표시되고, 누르면 다시 1시간으로 초기화됩니다. (5분 이하로 남으면 빨간색)
- 같은 브라우저의 다른 탭과 연장·로그아웃 상태가 함께 맞춰집니다.

## API 요약

| Method | Path | 설명 |
| --- | --- | --- |
| POST | `/api/auth/signup` · `/login` · `/logout` | 회원가입 / 로그인 / 로그아웃 |
| GET | `/api/auth/me` | 현재 로그인 사용자 + 만료까지 남은 시간(`expiresIn`, ms) |
| POST | `/api/auth/refresh` | 로그인 시간 연장 (지금부터 다시 1시간) |
| GET | `/api/users/me/profile` | 프로필 (계정 + 멤버 + 내 프로젝트) |
| PATCH | `/api/users/me` · `/api/users/me/password` | 회원정보 / 비밀번호 수정 |
| DELETE | `/api/users/me` | 회원 탈퇴 |
| GET | `/api/members` · `/api/members/:id` | 멤버 목록 / 상세(+참여 프로젝트) |
| PATCH | `/api/members/:id` | 멤버 정보 수정 (본인·관리자) |
| POST · DELETE | `/api/members` · `/api/members/:id` | 멤버 추가 / 삭제 (관리자) |
| GET | `/api/projects?category=&status=&q=&member=&page=` | 프로젝트 목록 (`category`: 해당 분류가 포함된 프로젝트, `status`: ongoing / completed) |
| GET · POST · PUT · DELETE | `/api/projects/:id` | 프로젝트 상세 / 등록 / 수정 / 삭제 — 분류는 `categories: ['web', 'ai']` (1개 이상), 첨부파일은 `attachmentIds: [id, …]` (순서대로) |
| POST | `/api/attachments` | 첨부파일 업로드 (랩원 이상, 필드명 `file`) → `{ attachment: { id, name, size } }` |
| GET | `/api/attachments/:id/download` | 첨부파일 다운로드 (원래 파일명으로 내려받기) |
| GET | `/api/notices?q=&page=` · `/api/notices/:id` | 공지 목록 / 상세(+이전·다음 글) |
| POST · PUT · DELETE | `/api/notices` · `/api/notices/:id` | 공지 작성 / 수정 / 삭제 (랩원: 본인 글, 관리자: 전체) |
| GET | `/api/gallery?q=&page=` · `/api/gallery/:id` | 갤러리 목록(대표 사진·사진 수) / 상세(사진 전체) |
| POST · PUT · DELETE | `/api/gallery` · `/api/gallery/:id` | 앨범 등록 / 수정 / 삭제 — `{ title, images: ['/api/images/:id', …] }` (최대 30장) |
| POST | `/api/uploads?purpose=profile\|thumbnail\|gallery` | 이미지 업로드 (10MB, jpg·png·gif·webp) → 크기 축소·webp 변환 후 DB 저장 |
| GET | `/api/images/:id` | DB 이미지 조회 (1년 브라우저 캐시, ETag) |
| GET · PATCH · DELETE | `/api/admin/users…` | 회원 목록 / 권한 변경 / 삭제 (관리자) |

## 배포

```bash
npm run build                      # dist/ 생성
NODE_ENV=production npm start      # Express 가 API 와 dist 를 함께 서빙
```
