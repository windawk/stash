package cc.ccwu.stash.common.util.exception;

import cc.ccwu.stash.common.util.error.ErrorCodeEnum;

public class BizException extends RuntimeException {

    private final ErrorCodeEnum errorCode;
    private final String customMessage;

    public BizException(ErrorCodeEnum errorCode) {
        super(errorCode.getDefaultMessage());
        this.errorCode = errorCode;
        this.customMessage = null;
    }

    public BizException(ErrorCodeEnum errorCode, String customMessage) {
        super(customMessage != null ? customMessage : errorCode.getDefaultMessage());
        this.errorCode = errorCode;
        this.customMessage = customMessage;
    }

    public ErrorCodeEnum getErrorCode() {
        return errorCode;
    }

    public String getCustomMessage() {
        return customMessage;
    }
}
