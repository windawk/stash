-- V4: Optional photo_url on stash_box & stash_item + Ant-standard stash_audit_log table

ALTER TABLE stash_box
  ADD COLUMN photo_url VARCHAR(255) NOT NULL DEFAULT '' COMMENT '收纳位实拍照片URL';

ALTER TABLE stash_item
  ADD COLUMN photo_url VARCHAR(255) NOT NULL DEFAULT '' COMMENT '物品实拍照片URL';

CREATE TABLE IF NOT EXISTS stash_audit_log (
  id BIGINT NOT NULL AUTO_INCREMENT COMMENT '自增主键ID',
  trace_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '全链路追踪TraceId',
  user_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '操作人业务用户ID',
  username VARCHAR(64) NOT NULL DEFAULT '' COMMENT '操作人用户名',
  space_code VARCHAR(16) NOT NULL DEFAULT '' COMMENT '关联空间分享码',
  action VARCHAR(64) NOT NULL COMMENT '操作类型(如box.upsert/item.delete/space.rename)',
  target_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '目标业务对象ID',
  detail VARCHAR(500) NOT NULL DEFAULT '' COMMENT '变更摘要说明',
  is_deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除标记: 0正常, 1已删除',
  delete_version BIGINT NOT NULL DEFAULT 0 COMMENT '逻辑删除防冲突版本: 0正常, 删除时置为主键id',
  gmt_create DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作时间',
  gmt_modified DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  KEY idx_audit_space_time (space_code, gmt_create),
  KEY idx_audit_user_time (user_id, gmt_create),
  KEY idx_audit_trace (trace_id)
) COMMENT='操作审计日志表';
