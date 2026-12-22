package cc.ccwu.stash.common.service.facade.request;

public class MoveItemRequest {
    private String targetBoxId;
    private Integer qty;
    private String newItemId;

    public String getTargetBoxId() {
        return targetBoxId;
    }

    public void setTargetBoxId(String targetBoxId) {
        this.targetBoxId = targetBoxId;
    }

    public Integer getQty() {
        return qty;
    }

    public void setQty(Integer qty) {
        this.qty = qty;
    }

    public String getNewItemId() {
        return newItemId;
    }

    public void setNewItemId(String newItemId) {
        this.newItemId = newItemId;
    }
}
