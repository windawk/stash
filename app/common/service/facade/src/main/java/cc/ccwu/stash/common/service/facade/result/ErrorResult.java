package cc.ccwu.stash.common.service.facade.result;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class ErrorResult extends BaseResult {

    private String code;
    private String error;
    private String traceId;

    public ErrorResult() {
        super(false);
    }

    public ErrorResult(String code, String error, String traceId) {
        super(false);
        this.code = code;
        this.error = error;
        this.traceId = traceId;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getError() {
        return error;
    }

    public void setError(String error) {
        this.error = error;
    }

    public String getTraceId() {
        return traceId;
    }

    public void setTraceId(String traceId) {
        this.traceId = traceId;
    }
}
