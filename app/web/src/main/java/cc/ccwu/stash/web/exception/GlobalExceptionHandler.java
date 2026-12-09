package cc.ccwu.stash.web.exception;

import cc.ccwu.stash.common.service.facade.result.ErrorResult;
import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final MessageSource messageSource;

    public GlobalExceptionHandler(MessageSource messageSource) {
        this.messageSource = messageSource;
    }

    @ExceptionHandler(BizException.class)
    public ResponseEntity<ErrorResult> handleBizException(BizException ex) {
        ErrorCodeEnum code = ex.getErrorCode();
        String msg = ex.getCustomMessage() != null ? ex.getCustomMessage() : resolveMessage(code);
        return buildError(code.getHttpStatus(), code.getCode(), msg);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResult> handleBadJson(HttpMessageNotReadableException ex) {
        return buildError(400, ErrorCodeEnum.PARAM_INVALID.getCode(), "JSON 格式无效");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResult> handleNotFound(NoResourceFoundException ex) {
        return buildError(404, ErrorCodeEnum.NOT_FOUND.getCode(), resolveMessage(ErrorCodeEnum.NOT_FOUND));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResult> handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex) {
        return buildError(405, ErrorCodeEnum.METHOD_NOT_ALLOWED.getCode(), resolveMessage(ErrorCodeEnum.METHOD_NOT_ALLOWED));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResult> handleUnexpected(Exception ex) {
        LOG.error("Unhandled API exception", ex);
        return buildError(500, ErrorCodeEnum.SYSTEM_ERROR.getCode(), resolveMessage(ErrorCodeEnum.SYSTEM_ERROR));
    }

    private String resolveMessage(ErrorCodeEnum code) {
        return messageSource.getMessage(
                code.getMessageKey(),
                null,
                code.getDefaultMessage(),
                LocaleContextHolder.getLocale()
        );
    }

    private ResponseEntity<ErrorResult> buildError(int status, String code, String message) {
        return ResponseEntity.status(status)
                .cacheControl(CacheControl.noStore())
                .body(new ErrorResult(code, message, MDC.get("traceId")));
    }
}
