-- Database Lab 홈페이지 스키마 (MySQL 8.0)
-- npm run db:init 으로 실행하거나, 직접 실행 시 먼저 데이터베이스를 선택하세요.

-- 회원 계정 (로그인 단위). role 로 사용자/관리자 권한을 구분합니다.
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name          VARCHAR(50)  NOT NULL,
    role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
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
    category    ENUM('web', 'game', 'ai', 'database', 'etc') NOT NULL DEFAULT 'etc',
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
    KEY idx_projects_category (category),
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
