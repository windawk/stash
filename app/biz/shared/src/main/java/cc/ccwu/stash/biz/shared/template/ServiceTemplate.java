package cc.ccwu.stash.biz.shared.template;

import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

import java.util.function.Supplier;

/**
 * 业务执行模板（对应蚂蚁经典 ServiceTemplate）：
 * 统一收口执行耗时统计、结构化摘要日志（STASH_SERVICE_DIGEST）与异常分类。
 */
@Component
public class ServiceTemplate {

    private static final Logger DIGEST_LOG = LoggerFactory.getLogger("STASH_SERVICE_DIGEST");
    private static final Logger LOG = LoggerFactory.getLogger(ServiceTemplate.class);

    public <T> T execute(String action, Supplier<T> bizLogic) {
        long startNs = System.nanoTime();
        String resultCode = ErrorCodeEnum.SUCCESS.getCode();
        boolean success = true;
        try {
            return bizLogic.get();
        } catch (BizException ex) {
            success = false;
            resultCode = ex.getErrorCode().getCode();
            throw ex;
        } catch (Exception ex) {
            success = false;
            resultCode = ErrorCodeEnum.SYSTEM_ERROR.getCode();
            LOG.error("Unexpected error in action={}", action, ex);
            throw ex;
        } finally {
            long costMs = (System.nanoTime() - startNs) / 1_000_000L;
            String traceId = MDC.get("traceId");
            DIGEST_LOG.info("action={},traceId={},success={},code={},costMs={}",
                    action, traceId == null ? "-" : traceId, success, resultCode, costMs);
        }
    }

    public void executeVoid(String action, Runnable bizLogic) {
        execute(action, () -> {
            bizLogic.run();
            return null;
        });
    }
}
