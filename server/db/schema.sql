-- Database Lab 홈페이지 스키마 (MySQL 8.0)
-- npm run db:init 으로 실행하거나, 직접 실행 시 먼저 데이터베이스를 선택하세요.

-- 회원 계정 (로그인 단위). role 로 권한을 구분합니다.
--   admin   : 모든 정보 생성·수정·삭제 (마스터 관리자)
--   member  : 랩원·졸업생. 본인 멤버 정보·프로젝트·게시글만 생성·수정·삭제
--   visitor : 방문자(회원가입 기본값). 게시글은 읽기만 가능, 댓글·좋아요·스크랩은 가능
-- must_change_password : 기본 비밀번호로 만든 계정. 비밀번호를 바꾸기 전에는 쓰기 요청이 막힙니다.
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name          VARCHAR(50)  NOT NULL,
    role          ENUM('visitor', 'member', 'admin') NOT NULL DEFAULT 'visitor',
    must_change_password TINYINT(1) NOT NULL DEFAULT 0,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 업로드 이미지 (프로필 사진·프로젝트 대표 이미지).
-- 업로드 시 서버에서 크기를 줄여 webp 로 변환한 뒤 BLOB 으로 저장하고, GET /api/images/:id 로 제공합니다.
-- members.photo / projects.thumbnail 에는 '/api/images/:id' 주소가 저장됩니다.
-- (기본 프로필 이미지 등 고정 이미지는 public/images 에 그대로 둡니다)
CREATE TABLE IF NOT EXISTS images (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    uploader_id INT UNSIGNED NULL,
    purpose     ENUM('profile', 'thumbnail', 'gallery') NOT NULL,
    variant_of  INT UNSIGNED NULL,            -- 축소본(갤러리 목록용)이면 원본 이미지 id. 원본을 지우면 함께 삭제
    mime        VARCHAR(30)  NOT NULL,
    width       SMALLINT UNSIGNED NOT NULL,
    height      SMALLINT UNSIGNED NOT NULL,
    size        INT UNSIGNED NOT NULL,
    data        MEDIUMBLOB   NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_images_created (created_at),
    KEY idx_images_variant (variant_of),
    CONSTRAINT fk_images_uploader FOREIGN KEY (uploader_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_images_variant FOREIGN KEY (variant_of) REFERENCES images (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 멤버 페이지에 노출되는 연구실 멤버 프로필.
-- user_id 로 회원 계정과 1:1 연결되며, 연결된 회원은 자기 멤버 정보를 수정할 수 있습니다.
CREATE TABLE IF NOT EXISTS members (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     INT UNSIGNED NULL,
    name        VARCHAR(50)  NOT NULL,
    position    VARCHAR(30)  NOT NULL DEFAULT '랩원',
    email       VARCHAR(255) NULL,
    photo       VARCHAR(500) NULL,
    bio         VARCHAR(500) NULL,
    interests   VARCHAR(255) NULL,
    github_url  VARCHAR(500) NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_visible  TINYINT(1)   NOT NULL DEFAULT 1,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_members_user (user_id),
    KEY idx_members_email (email),
    CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 프로젝트 게시판
CREATE TABLE IF NOT EXISTS projects (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title       VARCHAR(200) NOT NULL,
    summary     VARCHAR(300) NULL,
    content     MEDIUMTEXT   NULL,
    categories  SET('web', 'game', 'ai', 'database', 'etc') NOT NULL DEFAULT 'etc',   -- 분류 (여러 개 선택, 예: 'web,ai')
    tech_stack  VARCHAR(300) NULL,
    github_url  VARCHAR(500) NULL,
    demo_url    VARCHAR(500) NULL,
    thumbnail   VARCHAR(500) NULL,
    start_date  DATE NULL,
    end_date    DATE NULL,
    author_id   INT UNSIGNED NULL,
    view_count  INT UNSIGNED NOT NULL DEFAULT 0,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_projects_author (author_id),
    CONSTRAINT fk_projects_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 프로젝트 참여 멤버 (N:M)
CREATE TABLE IF NOT EXISTS project_members (
    project_id INT UNSIGNED NOT NULL,
    member_id  INT UNSIGNED NOT NULL,
    PRIMARY KEY (project_id, member_id),
    KEY idx_pm_member (member_id),
    CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_pm_member  FOREIGN KEY (member_id)  REFERENCES members (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 프로젝트 첨부파일. 파일 자체는 서버 폴더(server/storage/attachments, ATTACHMENT_DIR)에 저장하고
-- DB 에는 파일 정보만 저장합니다. 저장 파일명은 임의의 UUID 이며, 다운로드 시 original_name 으로 내려줍니다.
-- 업로드 직후에는 project_id 가 NULL(임시)이고, 프로젝트를 저장하면 연결됩니다. 하루 지난 임시 파일은 자동 정리.
CREATE TABLE IF NOT EXISTS attachments (
    id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_id     INT UNSIGNED NULL,
    uploader_id    INT UNSIGNED NULL,
    original_name  VARCHAR(255) NOT NULL,
    stored_name    VARCHAR(64)  NOT NULL,
    mime           VARCHAR(100) NOT NULL,
    size           INT UNSIGNED NOT NULL,
    sort_order     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    download_count INT UNSIGNED NOT NULL DEFAULT 0,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_attachments_stored (stored_name),
    KEY idx_attachments_project (project_id, sort_order),
    CONSTRAINT fk_attachments_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_attachments_uploader FOREIGN KEY (uploader_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 공지사항 (관리자 작성, 누구나 열람). is_pinned 글은 목록 상단에 고정됩니다.
CREATE TABLE IF NOT EXISTS notices (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title       VARCHAR(200) NOT NULL,
    content     MEDIUMTEXT   NOT NULL,
    is_pinned   TINYINT(1)   NOT NULL DEFAULT 0,
    author_id   INT UNSIGNED NULL,
    view_count  INT UNSIGNED NOT NULL DEFAULT 0,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_notices_list (is_pinned, created_at),
    CONSTRAINT fk_notices_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 갤러리 (랩실 생활 사진 앨범). 게시글 하나에 사진 여러 장, 첫 번째 사진이 대표 이미지입니다.
CREATE TABLE IF NOT EXISTS gallery_posts (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title       VARCHAR(200) NOT NULL,
    author_id   INT UNSIGNED NULL,
    view_count  INT UNSIGNED NOT NULL DEFAULT 0,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_gallery_created (created_at),
    CONSTRAINT fk_gallery_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gallery_photos (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    post_id     INT UNSIGNED NOT NULL,
    image_id    INT UNSIGNED NOT NULL,     -- images.id (원본). 목록용 축소본은 images.variant_of 로 찾습니다.
    sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uq_gallery_image (image_id),
    KEY idx_gallery_photos_post (post_id, sort_order),
    CONSTRAINT fk_gallery_photos_post FOREIGN KEY (post_id) REFERENCES gallery_posts (id) ON DELETE CASCADE,
    CONSTRAINT fk_gallery_photos_image FOREIGN KEY (image_id) REFERENCES images (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 댓글·대댓글 (공지사항·프로젝트·갤러리 공통). target_type + target_id 로 게시글을 가리킵니다.
-- parent_id 가 있으면 대댓글이며, 대댓글에는 다시 답글을 달 수 없습니다. (한 단계)
-- 대댓글이 달린 댓글을 지우면 내용을 비우고 is_deleted = 1 로 남겨 '삭제된 댓글입니다.' 로 표시합니다.
-- 게시글을 지우면 댓글·좋아요·스크랩도 함께 지웁니다. (services/interactions.js)
CREATE TABLE IF NOT EXISTS comments (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    target_type ENUM('notice', 'project', 'gallery') NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    parent_id   INT UNSIGNED NULL,
    author_id   INT UNSIGNED NULL,          -- 탈퇴하면 NULL ('탈퇴한 회원'으로 표시)
    content     TEXT         NOT NULL,
    is_deleted  TINYINT(1)   NOT NULL DEFAULT 0,
    edited_at   DATETIME NULL,              -- 내용을 수정한 시각 ('수정됨' 표시)
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_comments_target (target_type, target_id, created_at),
    KEY idx_comments_parent (parent_id),
    KEY idx_comments_created (created_at),
    CONSTRAINT fk_comments_parent FOREIGN KEY (parent_id) REFERENCES comments (id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 게시글 좋아요 (회원 1명당 게시글 1번)
CREATE TABLE IF NOT EXISTS post_likes (
    user_id     INT UNSIGNED NOT NULL,
    target_type ENUM('notice', 'project', 'gallery') NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, target_type, target_id),
    KEY idx_likes_target (target_type, target_id),
    CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 게시글 스크랩 (내 프로필의 '내 스크랩'에서 모아 봅니다)
CREATE TABLE IF NOT EXISTS post_scraps (
    user_id     INT UNSIGNED NOT NULL,
    target_type ENUM('notice', 'project', 'gallery') NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, target_type, target_id),
    KEY idx_scraps_target (target_type, target_id),
    KEY idx_scraps_user (user_id, created_at),
    CONSTRAINT fk_scraps_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
