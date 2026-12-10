package cc.ccwu.stash.core.service.repository;

import cc.ccwu.stash.common.dal.daointerface.AuditLogDAO;
import cc.ccwu.stash.common.dal.dataobject.AuditLogDO;
import cc.ccwu.stash.core.service.converter.UserDalConverter;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public class AuditLogRepository {

    private final AuditLogDAO auditLogDAO;

    public AuditLogRepository(AuditLogDAO auditLogDAO) {
        this.auditLogDAO = auditLogDAO;
    }

    public void save(String traceId,
                     String userId,
                     String username,
                     String spaceCode,
                     String action,
                     String targetId,
                     String detail,
                     long nowMs) {
        AuditLogDO row = new AuditLogDO();
        row.setTraceId(traceId != null ? traceId : "");
        row.setUserId(userId != null ? userId : "");
        row.setUsername(username != null ? username : "");
        row.setSpaceCode(spaceCode != null ? spaceCode : "");
        row.setAction(action != null ? action : "");
        row.setTargetId(targetId != null ? targetId : "");
        row.setDetail(detail != null ? detail : "");
        LocalDateTime now = UserDalConverter.toUtcDateTime(nowMs);
        row.setGmtCreate(now);
        row.setGmtModified(now);
        auditLogDAO.insert(row);
    }
}
