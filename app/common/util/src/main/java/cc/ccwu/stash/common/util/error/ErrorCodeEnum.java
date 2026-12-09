package cc.ccwu.stash.common.util.error;

/**
 * 统一业务错误码（规范：业务码 + HTTP 状态码 + 国际化 Message Key）
 */
public enum ErrorCodeEnum {

    SUCCESS("STASH_0000", 200, "error.success", "成功"),
    PARAM_INVALID("STASH_4000", 400, "error.param_invalid", "参数校验失败"),
    UNAUTHORIZED("STASH_4010", 401, "error.unauthorized", "未登录或登录已过期"),
    INVALID_CREDENTIALS("STASH_4011", 401, "error.invalid_credentials", "用户名或密码错误"),
    FORBIDDEN("STASH_4030", 403, "error.forbidden", "无权访问该资源"),
    NOT_FOUND("STASH_4040", 404, "error.not_found", "资源不存在"),
    METHOD_NOT_ALLOWED("STASH_4050", 405, "error.method_not_allowed", "不支持的接口路径或方法"),
    USERNAME_EXISTS("STASH_4090", 409, "error.username_exists", "该用户名已被注册，请换一个或直接登录"),
    VERSION_CONFLICT("STASH_4091", 409, "error.version_conflict", "数据已被其他设备更新，请刷新后重试"),
    IDEMPOTENT_IN_PROGRESS("STASH_4092", 409, "error.idempotent_in_progress", "重复请求正在处理中，请稍候"),
    PAYLOAD_TOO_LARGE("STASH_4130", 413, "error.payload_too_large", "请求体过大"),
    SYSTEM_ERROR("STASH_5000", 500, "error.system_error", "服务端异常");

    private final String code;
    private final int httpStatus;
    private final String messageKey;
    private final String defaultMessage;

    ErrorCodeEnum(String code, int httpStatus, String messageKey, String defaultMessage) {
        this.code = code;
        this.httpStatus = httpStatus;
        this.messageKey = messageKey;
        this.defaultMessage = defaultMessage;
    }

    public String getCode() {
        return code;
    }

    public int getHttpStatus() {
        return httpStatus;
    }

    public String getMessageKey() {
        return messageKey;
    }

    public String getDefaultMessage() {
        return defaultMessage;
    }
}
