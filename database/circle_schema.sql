-- Circle database (MySQL 8 / MariaDB 10.4+). Normalized (3NF), InnoDB, utf8mb4, all relations as foreign keys.
-- Import:  mysql -u root -p < circle_schema.sql      (or run it in MySQL Workbench / phpMyAdmin)
--
-- users 1--N sessions | files | posts | messages(sender, recipient) | calls(caller, callee) | notifications(recipient, actor)
-- users N--N users  via friendships (stored in both directions) and friend_requests
-- posts N--N files  via post_files        | posts N--N users via post_likes and post_audience (selected friends)
-- messages N--N files via message_files   | notifications N--1 posts (like / post notifications)

CREATE DATABASE IF NOT EXISTS circle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE circle;

CREATE TABLE users (
  id             CHAR(36)     NOT NULL,
  name           VARCHAR(40)  NOT NULL,
  email          VARCHAR(190) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,              -- salted scrypt hash, never the password itself
  bio            VARCHAR(160) NOT NULL DEFAULT '',
  avatar_file_id CHAR(36)     NULL,                  -- FK added below (users and files reference each other)
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE files (
  id            CHAR(36)     NOT NULL,
  owner_id      CHAR(36)     NOT NULL,
  stored_name   VARCHAR(255) NOT NULL,               -- name on disk in /uploads
  original_name VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(127) NOT NULL,
  size_bytes    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_files_stored (stored_name),
  KEY ix_files_owner (owner_id),
  CONSTRAINT fk_files_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

ALTER TABLE users
  ADD CONSTRAINT fk_users_avatar FOREIGN KEY (avatar_file_id) REFERENCES files (id) ON DELETE SET NULL;

CREATE TABLE sessions (
  token_hash CHAR(64)    NOT NULL,                   -- SHA-256 of the cookie token
  user_id    CHAR(36)    NOT NULL,
  expires_at DATETIME    NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (token_hash),
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE friendships (                           -- one row per direction: (A,B) and (B,A)
  user_id    CHAR(36)    NOT NULL,
  friend_id  CHAR(36)    NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, friend_id),
  KEY ix_friendships_friend (friend_id),
  CONSTRAINT fk_friendships_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_friendships_friend FOREIGN KEY (friend_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT ck_friendships_self CHECK (user_id <> friend_id)
) ENGINE=InnoDB;

CREATE TABLE friend_requests (
  from_user_id CHAR(36)    NOT NULL,
  to_user_id   CHAR(36)    NOT NULL,
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (from_user_id, to_user_id),
  KEY ix_requests_to (to_user_id),
  CONSTRAINT fk_requests_from FOREIGN KEY (from_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_requests_to   FOREIGN KEY (to_user_id)   REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT ck_requests_self CHECK (from_user_id <> to_user_id)
) ENGINE=InnoDB;

CREATE TABLE posts (
  id         CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  body       TEXT        NOT NULL,
  visibility ENUM('public','friends','selected','only_me') NOT NULL DEFAULT 'public',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_posts_user_time (user_id, created_at),
  KEY ix_posts_time (created_at),
  CONSTRAINT fk_posts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE post_audience (                         -- who may see a post whose visibility is 'selected'
  post_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  PRIMARY KEY (post_id, user_id),
  KEY ix_audience_user (user_id),
  CONSTRAINT fk_audience_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
  CONSTRAINT fk_audience_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE post_files (
  post_id  CHAR(36) NOT NULL,
  file_id  CHAR(36) NOT NULL,
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, file_id),
  KEY ix_post_files_file (file_id),
  CONSTRAINT fk_post_files_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
  CONSTRAINT fk_post_files_file FOREIGN KEY (file_id) REFERENCES files (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE post_likes (
  post_id    CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (post_id, user_id),                    -- a user can like a post only once
  KEY ix_likes_user (user_id),
  CONSTRAINT fk_likes_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
  CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE messages (
  id           CHAR(36)    NOT NULL,
  sender_id    CHAR(36)    NOT NULL,
  recipient_id CHAR(36)    NOT NULL,
  body         TEXT        NOT NULL,
  is_read      TINYINT(1)  NOT NULL DEFAULT 0,
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_messages_pair (sender_id, recipient_id, created_at),
  KEY ix_messages_unread (recipient_id, is_read),
  CONSTRAINT fk_messages_sender    FOREIGN KEY (sender_id)    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_recipient FOREIGN KEY (recipient_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE message_files (
  message_id CHAR(36) NOT NULL,
  file_id    CHAR(36) NOT NULL,
  PRIMARY KEY (message_id, file_id),
  KEY ix_message_files_file (file_id),
  CONSTRAINT fk_message_files_message FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE,
  CONSTRAINT fk_message_files_file    FOREIGN KEY (file_id)    REFERENCES files (id)    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id         CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,                   -- who receives it
  actor_id   CHAR(36)    NOT NULL,                   -- who caused it
  kind       ENUM('request','accepted','post','avatar','profile','like') NOT NULL,
  post_id    CHAR(36)    NULL,
  is_read    TINYINT(1)  NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_notif_once (user_id, kind, post_id), -- one 'like' notification per post; its count is computed from post_likes
  KEY ix_notif_user (user_id, is_read, created_at),
  KEY ix_notif_actor (actor_id),
  KEY ix_notif_post (post_id),
  CONSTRAINT fk_notif_user  FOREIGN KEY (user_id)  REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_post  FOREIGN KEY (post_id)  REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE calls (
  id          CHAR(36)    NOT NULL,
  caller_id   CHAR(36)    NOT NULL,
  callee_id   CHAR(36)    NOT NULL,
  is_video    TINYINT(1)  NOT NULL DEFAULT 0,
  status      ENUM('ringing','connected','completed','missed','rejected','cancelled','failed') NOT NULL DEFAULT 'ringing',
  started_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  answered_at DATETIME(3) NULL,
  ended_at    DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY ix_calls_caller (caller_id, started_at),
  KEY ix_calls_callee (callee_id, started_at),
  KEY ix_calls_status (status, started_at),
  CONSTRAINT fk_calls_caller FOREIGN KEY (caller_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_calls_callee FOREIGN KEY (callee_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;
