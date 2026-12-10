package cc.ccwu.stash.common.service.facade.result;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class MutationResult extends BaseResult {

    private long updatedAt;
    private String code;

    public MutationResult() {
        super(true);
    }

    public MutationResult(long updatedAt) {
        super(true);
        this.updatedAt = updatedAt;
    }

    public MutationResult(long updatedAt, String code) {
        super(true);
        this.updatedAt = updatedAt;
        this.code = code;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }
}
