package cc.ccwu.stash.biz.shared.security;

import cc.ccwu.stash.common.util.security.PasswordHasher;
import cc.ccwu.stash.core.model.SessionModel;
import cc.ccwu.stash.core.service.repository.SessionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * 会话管理器：Redis 缓存 + MySQL 持久化双写（Cache-Aside），
 * 当 Redis 不可用或单测环境下自动降级回源数据库，保障可用性。
 */
@Component
public class SessionManager {

    private static final Logger LOG = LoggerFactory.getLogger(SessionManager.class);
    private static final long SESSION_TTL_MS = 90L * 24 * 60 * 60 * 1000;
    private static final Duration REDIS_CACHE_TTL = Duration.ofHours(24);
    private static final String REDIS_KEY_PREFIX = "stash:session:";

    private final SessionRepository sessionRepository;
    private final StringRedisTemplate redisTemplate;

    public SessionManager(SessionRepository sessionRepository,
                          @Autowired(required = false) StringRedisTemplate redisTemplate) {
        this.sessionRepository = sessionRepository;
        this.redisTemplate = redisTemplate;
    }

    public String createSession(String userId, String username, long now) {
        String token = PasswordHasher.generateUrlSafeToken(32);
        String tokenHash = PasswordHasher.sha256Hex(token);
        long expiresAt = now + SESSION_TTL_MS;

        sessionRepository.deleteExpiredByUserId(userId, now);
        SessionModel session = new SessionModel();
        session.setTokenHash(tokenHash);
        session.setUserId(userId);
        session.setUsername(username);
        session.setCreatedAt(now);
        session.setExpiresAt(expiresAt);
        sessionRepository.create(session);

        cacheSession(tokenHash, userId, username);
        return token;
    }

    public AuthenticatedUser resolveUser(String rawBearerToken) {
        if (rawBearerToken == null || rawBearerToken.isBlank()) {
            return null;
        }
        String tokenHash = PasswordHasher.sha256Hex(rawBearerToken);

        AuthenticatedUser cached = readFromCache(tokenHash);
        if (cached != null) {
            return cached;
        }

        SessionModel session = sessionRepository.findByTokenHash(tokenHash);
        if (session == null) {
            return null;
        }
        if (session.isExpired(System.currentTimeMillis())) {
            sessionRepository.deleteByTokenHash(tokenHash);
            evictCache(tokenHash);
            return null;
        }

        cacheSession(tokenHash, session.getUserId(), session.getUsername());
        return new AuthenticatedUser(session.getUserId(), session.getUsername());
    }

    public void revoke(String rawBearerToken) {
        if (rawBearerToken == null || rawBearerToken.isBlank()) {
            return;
        }
        String tokenHash = PasswordHasher.sha256Hex(rawBearerToken);
        sessionRepository.deleteByTokenHash(tokenHash);
        evictCache(tokenHash);
    }

    private void cacheSession(String tokenHash, String userId, String username) {
        if (redisTemplate == null) {
            return;
        }
        try {
            redisTemplate.opsForValue().set(REDIS_KEY_PREFIX + tokenHash, userId + ":" + username, REDIS_CACHE_TTL);
        } catch (Exception ex) {
            LOG.debug("Redis cacheSession skipped: {}", ex.getMessage());
        }
    }

    private AuthenticatedUser readFromCache(String tokenHash) {
        if (redisTemplate == null) {
            return null;
        }
        try {
            String value = redisTemplate.opsForValue().get(REDIS_KEY_PREFIX + tokenHash);
            if (value == null) {
                return null;
            }
            int idx = value.indexOf(':');
            if (idx <= 0) {
                return null;
            }
            return new AuthenticatedUser(value.substring(0, idx), value.substring(idx + 1));
        } catch (Exception ex) {
            LOG.debug("Redis readFromCache fallback to DB: {}", ex.getMessage());
            return null;
        }
    }

    private void evictCache(String tokenHash) {
        if (redisTemplate == null) {
            return;
        }
        try {
            redisTemplate.delete(REDIS_KEY_PREFIX + tokenHash);
        } catch (Exception ex) {
            LOG.debug("Redis evictCache skipped: {}", ex.getMessage());
        }
    }

    public record AuthenticatedUser(String userId, String username) {
    }
}
