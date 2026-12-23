package cc.ccwu.stash.common.service.facade.request;

public class PackTripItemRequest {
    private String sourceItemId;
    private String targetBoxId;

    public String getSourceItemId() {
        return sourceItemId;
    }

    public void setSourceItemId(String sourceItemId) {
        this.sourceItemId = sourceItemId;
    }

    public String getTargetBoxId() {
        return targetBoxId;
    }

    public void setTargetBoxId(String targetBoxId) {
        this.targetBoxId = targetBoxId;
    }
}
