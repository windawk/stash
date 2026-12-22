package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class MoveItemResult extends BaseResult {

    private long updatedAt;
    private boolean merged;
    private boolean split;
    private int movedQty;
    private ItemDTO sourceItem;
    private ItemDTO targetItem;
    private String deletedItemId;

    public MoveItemResult() {
        super(true);
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }

    public boolean isMerged() {
        return merged;
    }

    public void setMerged(boolean merged) {
        this.merged = merged;
    }

    public boolean isSplit() {
        return split;
    }

    public void setSplit(boolean split) {
        this.split = split;
    }

    public int getMovedQty() {
        return movedQty;
    }

    public void setMovedQty(int movedQty) {
        this.movedQty = movedQty;
    }

    public ItemDTO getSourceItem() {
        return sourceItem;
    }

    public void setSourceItem(ItemDTO sourceItem) {
        this.sourceItem = sourceItem;
    }

    public ItemDTO getTargetItem() {
        return targetItem;
    }

    public void setTargetItem(ItemDTO targetItem) {
        this.targetItem = targetItem;
    }

    public String getDeletedItemId() {
        return deletedItemId;
    }

    public void setDeletedItemId(String deletedItemId) {
        this.deletedItemId = deletedItemId;
    }
}
