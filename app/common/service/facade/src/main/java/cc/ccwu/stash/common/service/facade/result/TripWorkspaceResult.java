package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.TripDTO;
import cc.ccwu.stash.common.service.facade.dto.TripTemplateDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class TripWorkspaceResult extends BaseResult {

    private List<TripTemplateDTO> templates;
    private TripDTO activeTrip;
    private List<TripDTO> recentTrips;

    public TripWorkspaceResult() {
        super(true);
    }

    public List<TripTemplateDTO> getTemplates() {
        return templates;
    }

    public void setTemplates(List<TripTemplateDTO> templates) {
        this.templates = templates;
    }

    public TripDTO getActiveTrip() {
        return activeTrip;
    }

    public void setActiveTrip(TripDTO activeTrip) {
        this.activeTrip = activeTrip;
    }

    public List<TripDTO> getRecentTrips() {
        return recentTrips;
    }

    public void setRecentTrips(List<TripDTO> recentTrips) {
        this.recentTrips = recentTrips;
    }
}
