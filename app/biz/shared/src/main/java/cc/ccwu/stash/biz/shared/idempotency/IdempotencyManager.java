package cc.ccwu.stash.biz.shared.idempotency;

import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * 基于 Redis SET NX 的接口幂等防重组件（弱网重试保护）。
 */
@Component
public class IdempotencyManager {

    private static final Logger LOG = LoggerFactory.getLogger(IdempotencyManager.class);
    private static final String PREFIX = "stash:idem:";
    private static final Duration LOCK_TTL = Duration.ofSeconds(30);

    private final StringRedisTemplate redisTemplate;

    public IdempotencyManager(@Autowired(required = false) StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void acquireOrThrow(String scope, String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank() || redisTemplate == null) {
            return;
        }
        String key = PREFIX + scope + ":" + idempotencyKey.trim();
        try {
            Boolean acquired = redisTemplate.opsForValue().setIfAbsent(key, "1", LOCK_TTL);
            if (Boolean.FALSE.equals(acquired)) {
                throw new BizException(ErrorCodeEnum.IDEMPOTENT_IN_PROGRESS);
            }
        } catch (BizException ex) {
            throw ex;
        } catch (Exception ex) {
            LOG.debug("Idempotency Redis check degraded: {}", ex.getMessage());
        }
    }
}
