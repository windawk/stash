package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.TripTemplateItemDTO;

import java.util.List;

public class AddTripItemsRequest {
    private List<TripTemplateItemDTO> items;
    private Boolean packImmediately;

    public List<TripTemplateItemDTO> getItems() {
        return items;
    }

    public void setItems(List<TripTemplateItemDTO> items) {
        this.items = items;
    }

    public Boolean getPackImmediately() {
        return packImmediately;
    }

    public void setPackImmediately(Boolean packImmediately) {
        this.packImmediately = packImmediately;
    }
}
