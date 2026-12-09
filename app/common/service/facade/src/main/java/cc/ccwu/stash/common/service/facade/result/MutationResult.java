package cc.ccwu.stash.common.service.facade.result;

public class MutationResult extends BaseResult {

    private long updatedAt;

    public MutationResult() {
        super(true);
    }

    public MutationResult(long updatedAt) {
        super(true);
        this.updatedAt = updatedAt;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
