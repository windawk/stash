package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class LeaveSpaceResult extends BaseResult {

    private List<SpaceSummaryDTO> spaces;

    public List<SpaceSummaryDTO> getSpaces() {
        return spaces;
    }

    public void setSpaces(List<SpaceSummaryDTO> spaces) {
        this.spaces = spaces;
    }
}
