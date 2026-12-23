package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.TripDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class TripDetailResult extends BaseResult {

    private TripDTO trip;
    private List<ItemDTO> spaceItems;
    private Integer restoredCount;
    private long updatedAt;

    public TripDetailResult() {
        super(true);
    }

    public TripDTO getTrip() {
        return trip;
    }

    public void setTrip(TripDTO trip) {
        this.trip = trip;
    }

    public List<ItemDTO> getSpaceItems() {
        return spaceItems;
    }

    public void setSpaceItems(List<ItemDTO> spaceItems) {
        this.spaceItems = spaceItems;
    }

    public Integer getRestoredCount() {
        return restoredCount;
    }

    public void setRestoredCount(Integer restoredCount) {
        this.restoredCount = restoredCount;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
