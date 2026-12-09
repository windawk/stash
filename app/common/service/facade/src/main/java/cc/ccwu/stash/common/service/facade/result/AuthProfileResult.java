package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class AuthProfileResult extends BaseResult {

    private AuthUserDTO user;
    private List<SpaceSummaryDTO> spaces;

    public AuthUserDTO getUser() {
        return user;
    }

    public void setUser(AuthUserDTO user) {
        this.user = user;
    }

    public List<SpaceSummaryDTO> getSpaces() {
        return spaces;
    }

    public void setSpaces(List<SpaceSummaryDTO> spaces) {
        this.spaces = spaces;
    }
}
