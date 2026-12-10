-- V3: Ant Group / Alibaba Standard Database Schema + Full Soft Delete
-- 1. Every table has a surrogate auto-increment BIGINT primary key `id`
-- 2. Every table has standard audit columns `gmt_create`, `gmt_modified` (DATETIME(3))
-- 3. Every table has soft-delete columns `is_deleted` (0=active, 1=deleted) and `deleted_at` (0=active, epoch ms when deleted)
-- 4. No physical FOREIGN KEY / ON DELETE CASCADE; referential integrity & cascading soft-deletes are managed in app transactions
-- 5. Singular table names with `stash_` prefix, `is_` prefix for booleans, Chinese COMMENT on every table and column

CREATE TABLE IF NOT EXISTS stash_user (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  user_id VARCHAR(64) NOT NULL COMMENT '业务用户ID(UUID)',
  username VARCHAR(64) NOT NULL COMMENT '用户名(原始大小写)',
  username_lower VARCHAR(64) NOT NULL COMMENT '用户名小写(唯一登录标识)',
  password_hash VARCHAR(255) NOT NULL COMMENT 'PBKDF2密码哈希',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_user_uid (user_id),
  UNIQUE KEY uk_stash_user_name_del (username_lower, delete_version),
  KEY idx_stash_user_deleted (is_deleted)
) COMMENT='用户表';

CREATE TABLE IF NOT EXISTS stash_session (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  token_hash VARCHAR(128) NOT NULL COMMENT '会话Token的SHA-256哈希',
  user_id VARCHAR(64) NOT NULL COMMENT '关联业务用户ID',
  expires_at DATETIME(3) NOT NULL COMMENT '会话过期时间',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除/注销标记: 0有效, 1已注销',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 注销时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_session_token (token_hash),
  KEY idx_stash_session_user_del (user_id, is_deleted),
  KEY idx_stash_session_expires (expires_at)
) COMMENT='登录会话表';

CREATE TABLE IF NOT EXISTS stash_space (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  space_id VARCHAR(64) NOT NULL COMMENT '业务空间ID(UUID)',
  share_code VARCHAR(16) NOT NULL COMMENT '分享链接标识码',
  name VARCHAR(64) NOT NULL DEFAULT '我的收纳' COMMENT '空间名称',
  owner_user_id VARCHAR(64) NULL COMMENT '空间拥有者业务用户ID',
  rooms_json TEXT NOT NULL COMMENT '区域列表配置JSON',
  container_types_json TEXT NULL COMMENT '容器类型列表配置JSON',
  is_share_enabled TINYINT NOT NULL DEFAULT 1 COMMENT '是否开启只读分享: 0关闭, 1开启',
  is_sample TINYINT NOT NULL DEFAULT 0 COMMENT '是否示例空间: 0否, 1是',
  version BIGINT NOT NULL DEFAULT 0 COMMENT '乐观锁版本号',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_space_sid (space_id),
  UNIQUE KEY uk_stash_space_code_del (share_code, delete_version),
  KEY idx_stash_space_owner_del (owner_user_id, is_deleted)
) COMMENT='收纳空间表';

CREATE TABLE IF NOT EXISTS stash_space_member (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  user_id VARCHAR(64) NOT NULL COMMENT '业务用户ID',
  space_id VARCHAR(64) NOT NULL COMMENT '业务空间ID',
  role VARCHAR(16) NOT NULL DEFAULT 'owner' COMMENT '成员角色: owner拥有者, viewer只读访客',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已移除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '加入时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_member_user_space_del (user_id, space_id, delete_version),
  KEY idx_stash_member_space_del (space_id, is_deleted)
) COMMENT='空间成员关联表';

CREATE TABLE IF NOT EXISTS stash_box (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  box_id VARCHAR(64) NOT NULL COMMENT '业务收纳位ID',
  space_id VARCHAR(64) NOT NULL COMMENT '所属业务空间ID',
  code VARCHAR(32) NOT NULL COMMENT '收纳位编号(自动递增)',
  container_type VARCHAR(32) NOT NULL DEFAULT 'box' COMMENT '容器类型ID',
  room_id VARCHAR(64) NOT NULL DEFAULT 'room_free' COMMENT '所属区域ID',
  location_note VARCHAR(255) NOT NULL DEFAULT '' COMMENT '位置备注(用于区分同类容器)',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_box_bid_del (box_id, delete_version),
  KEY idx_stash_box_space_del (space_id, is_deleted),
  KEY idx_stash_box_space_room_del (space_id, room_id, is_deleted)
) COMMENT='收纳位表';

CREATE TABLE IF NOT EXISTS stash_item (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  item_id VARCHAR(64) NOT NULL COMMENT '业务物品ID',
  space_id VARCHAR(64) NOT NULL COMMENT '所属业务空间ID',
  box_id VARCHAR(64) NOT NULL COMMENT '所属业务收纳位ID',
  name VARCHAR(255) NOT NULL COMMENT '物品名称',
  qty INT NOT NULL DEFAULT 1 COMMENT '物品数量',
  note VARCHAR(255) NOT NULL DEFAULT '' COMMENT '物品备注',
  is_unpacked TINYINT NOT NULL DEFAULT 0 COMMENT '是否已取出: 0在位, 1已取出',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_item_iid_del (item_id, delete_version),
  KEY idx_stash_item_space_del (space_id, is_deleted),
  KEY idx_stash_item_box_del (box_id, is_deleted)
) COMMENT='物品表';

-- Migrate existing data cleanly from legacy V1/V2 tables
INSERT INTO stash_user (user_id, username, username_lower, password_hash, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT id, username, username_lower, password_hash, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM users;

INSERT INTO stash_session (token_hash, user_id, expires_at, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT token_hash, user_id, TIMESTAMPADD(DAY, 30, CURRENT_TIMESTAMP(3)), 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM sessions;

INSERT INTO stash_space (space_id, share_code, name, owner_user_id, rooms_json, container_types_json, is_share_enabled, is_sample, version, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT id, code, name, owner_user_id, rooms_json, container_types_json, share_enabled, is_sample, version, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM spaces;

INSERT INTO stash_space_member (user_id, space_id, role, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT user_id, space_id, role, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM space_members;

INSERT INTO stash_box (box_id, space_id, code, container_type, room_id, location_note, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT id, space_id, code, container_type, room_id, note, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM boxes;

INSERT INTO stash_item (item_id, space_id, box_id, name, qty, note, is_unpacked, is_deleted, delete_version, gmt_create, gmt_modified)
SELECT id, space_id, box_id, name, qty, note, unpacked, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM items;

-- Drop legacy tables in child-to-parent order
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS boxes;
DROP TABLE IF EXISTS space_members;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS spaces;
DROP TABLE IF EXISTS users;
