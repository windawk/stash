package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class MutationResult extends BaseResult {

    private long updatedAt;
    private String code;
    private Boolean merged;
    private ItemDTO item;
    private String deletedItemId;
    private List<ItemDTO> items;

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

    public Boolean getMerged() {
        return merged;
    }

    public void setMerged(Boolean merged) {
        this.merged = merged;
    }

    public ItemDTO getItem() {
        return item;
    }

    public void setItem(ItemDTO item) {
        this.item = item;
    }

    public String getDeletedItemId() {
        return deletedItemId;
    }

    public void setDeletedItemId(String deletedItemId) {
        this.deletedItemId = deletedItemId;
    }

    public List<ItemDTO> getItems() {
        return items;
    }

    public void setItems(List<ItemDTO> items) {
        this.items = items;
    }
}
