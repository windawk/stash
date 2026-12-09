package cc.ccwu.stash.common.service.facade.result;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class BaseResult {

    private boolean ok = true;

    public BaseResult() {
    }

    public BaseResult(boolean ok) {
        this.ok = ok;
    }

    public static BaseResult success() {
        return new BaseResult(true);
    }

    public boolean isOk() {
        return ok;
    }

    public void setOk(boolean ok) {
        this.ok = ok;
    }
}
