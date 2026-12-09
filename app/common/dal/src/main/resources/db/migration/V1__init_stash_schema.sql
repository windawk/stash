-- Stash MySQL 8 / OceanBase Compatible Schema
-- Managed by Flyway (also compatible with H2 MySQL mode in integration tests)

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL,
  username VARCHAR(64) NOT NULL,
  username_lower VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_username_lower (username_lower)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash VARCHAR(128) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (token_hash),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS spaces (
  id VARCHAR(64) NOT NULL,
  code VARCHAR(16) NOT NULL,
  name VARCHAR(64) NOT NULL DEFAULT 'Stash 物品收纳',
  rooms_json TEXT NOT NULL,
  is_sample TINYINT NOT NULL DEFAULT 0,
  owner_user_id VARCHAR(64) NULL,
  share_enabled TINYINT NOT NULL DEFAULT 1,
  version BIGINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_spaces_code (code),
  KEY idx_spaces_owner (owner_user_id)
);

CREATE TABLE IF NOT EXISTS space_members (
  user_id VARCHAR(64) NOT NULL,
  space_id VARCHAR(64) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'owner',
  joined_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, space_id),
  KEY idx_space_members_space (space_id),
  CONSTRAINT fk_space_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_space_members_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS boxes (
  id VARCHAR(64) NOT NULL,
  space_id VARCHAR(64) NOT NULL,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(128) NOT NULL DEFAULT '',
  container_type VARCHAR(32) NOT NULL DEFAULT 'box',
  room_id VARCHAR(64) NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  tags_json TEXT NOT NULL,
  note VARCHAR(255) NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY idx_boxes_space (space_id),
  CONSTRAINT fk_boxes_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS items (
  id VARCHAR(64) NOT NULL,
  space_id VARCHAR(64) NOT NULL,
  box_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  note VARCHAR(255) NOT NULL DEFAULT '',
  unpacked TINYINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_space (space_id),
  KEY idx_items_box (box_id),
  CONSTRAINT fk_items_space FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_box FOREIGN KEY (box_id) REFERENCES boxes(id) ON DELETE CASCADE
);
