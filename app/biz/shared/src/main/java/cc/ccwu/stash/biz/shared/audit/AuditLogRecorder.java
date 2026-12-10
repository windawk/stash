package cc.ccwu.stash.biz.shared.audit;

import cc.ccwu.stash.common.util.text.TextNormalizer;
import cc.ccwu.stash.core.service.repository.AuditLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

/**
 * 统一操作审计日志记录器：记录关键数据变更轨迹（traceId + 操作人 + 空间 + 动作 + 详情）。
 */
@Component
public class AuditLogRecorder {

    private static final Logger LOG = LoggerFactory.getLogger(AuditLogRecorder.class);
    private final AuditLogRepository auditLogRepository;

    public AuditLogRecorder(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(String userId,
                       String username,
                       String spaceCode,
                       String action,
                       String targetId,
                       String detail) {
        try {
            String traceId = MDC.get("traceId");
            auditLogRepository.save(
                    TextNormalizer.truncate(traceId != null ? traceId : "", 64),
                    TextNormalizer.truncate(userId != null ? userId : "", 64),
                    TextNormalizer.truncate(username != null ? username : "", 64),
                    TextNormalizer.truncate(spaceCode != null ? spaceCode : "", 16),
                    TextNormalizer.truncate(action != null ? action : "", 64),
                    TextNormalizer.truncate(targetId != null ? targetId : "", 64),
                    TextNormalizer.truncate(detail != null ? detail : "", 500),
                    System.currentTimeMillis()
            );
        } catch (Exception ex) {
            LOG.warn("Failed to record audit log action={} targetId={}", action, targetId, ex);
        }
    }
}
