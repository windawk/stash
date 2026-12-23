package cc.ccwu.stash.common.service.facade.request;

import java.util.List;

public class CompleteTripRequest {
    private List<String> restoreTripItemIds;

    public List<String> getRestoreTripItemIds() {
        return restoreTripItemIds;
    }

    public void setRestoreTripItemIds(List<String> restoreTripItemIds) {
        this.restoreTripItemIds = restoreTripItemIds;
    }
}
