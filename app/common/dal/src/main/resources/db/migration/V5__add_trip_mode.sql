-- V5: Trip Mode (Templates, Trips, Trip Checklist Items) — Ant Group Standard Schema + Soft Delete

CREATE TABLE IF NOT EXISTS stash_trip_template (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  template_id VARCHAR(64) NOT NULL COMMENT '业务出行模板ID',
  space_id VARCHAR(64) NOT NULL COMMENT '所属业务空间ID',
  name VARCHAR(64) NOT NULL COMMENT '模板名称(如出差、回益阳)',
  emoji VARCHAR(16) NOT NULL DEFAULT '🧳' COMMENT '模板图标',
  bag_box_ids_json TEXT NOT NULL COMMENT '默认随行收纳位ID列表JSON',
  items_json TEXT NOT NULL COMMENT '模板预设物品清单JSON',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_trip_tpl_id_del (template_id, delete_version),
  KEY idx_stash_trip_tpl_space_del (space_id, is_deleted)
) COMMENT='出行模板表';

CREATE TABLE IF NOT EXISTS stash_trip (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  trip_id VARCHAR(64) NOT NULL COMMENT '业务出行ID',
  space_id VARCHAR(64) NOT NULL COMMENT '所属业务空间ID',
  template_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '来源模板ID(空白发起为空)',
  name VARCHAR(64) NOT NULL COMMENT '本次出行名称',
  emoji VARCHAR(16) NOT NULL DEFAULT '🧳' COMMENT '出行图标',
  phase VARCHAR(16) NOT NULL DEFAULT 'packing' COMMENT '出行阶段: packing出发收拾, returning返程清点, completed已结束',
  bag_box_ids_json TEXT NOT NULL COMMENT '本次随行收纳位ID列表JSON',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_trip_id_del (trip_id, delete_version),
  KEY idx_stash_trip_space_phase_del (space_id, phase, is_deleted)
) COMMENT='出行记录表';

CREATE TABLE IF NOT EXISTS stash_trip_item (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  trip_item_id VARCHAR(64) NOT NULL COMMENT '业务清单条目ID',
  trip_id VARCHAR(64) NOT NULL COMMENT '所属业务出行ID',
  space_id VARCHAR(64) NOT NULL COMMENT '所属业务空间ID',
  name VARCHAR(255) NOT NULL COMMENT '物品名称',
  qty INT NOT NULL DEFAULT 1 COMMENT '计划携带数量',
  note VARCHAR(255) NOT NULL DEFAULT '' COMMENT '物品备注',
  target_box_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '目标随行收纳位ID(如书包/行李箱)',
  origin_box_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '出发前原收纳位ID(用于回家一键归位)',
  packed_qty INT NOT NULL DEFAULT 0 COMMENT '本次从原位置移入的数量(用于撤回与回家归位)',
  is_skipped TINYINT NOT NULL DEFAULT 0 COMMENT '本次出行是否不带: 0携带, 1本次不带',
  return_status VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT '返程状态: pending待收回, packed已收回, consumed已消耗/留当地',
  sort_order INT NOT NULL DEFAULT 0 COMMENT '清单排序序号',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_stash_trip_item_id_del (trip_item_id, delete_version),
  KEY idx_stash_trip_item_trip_del (trip_id, is_deleted),
  KEY idx_stash_trip_item_space_del (space_id, is_deleted)
) COMMENT='出行清单条目表';
