package cc.ccwu.stash.core.service.repository;

import cc.ccwu.stash.common.dal.daointerface.SessionDAO;
import cc.ccwu.stash.core.model.SessionModel;
import cc.ccwu.stash.core.service.converter.UserDalConverter;
import org.springframework.stereotype.Repository;

@Repository
public class SessionRepository {

    private final SessionDAO sessionDAO;

    public SessionRepository(SessionDAO sessionDAO) {
        this.sessionDAO = sessionDAO;
    }

    public SessionModel findByTokenHash(String tokenHash) {
        return UserDalConverter.toModel(sessionDAO.selectWithUserByTokenHash(tokenHash));
    }

    public void create(SessionModel session) {
        sessionDAO.insert(UserDalConverter.toDO(session));
    }

    public void deleteByTokenHash(String tokenHash) {
        long now = System.currentTimeMillis();
        sessionDAO.softDeleteByTokenHash(tokenHash, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteExpiredByUserId(String userId, long now) {
        sessionDAO.softDeleteExpiredByUserId(userId, UserDalConverter.toUtcDateTime(now), now);
    }
}
