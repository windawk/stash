package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceBundleDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class AuthSessionResult extends BaseResult {

    private String token;
    private AuthUserDTO user;
    private List<SpaceSummaryDTO> spaces;
    private SpaceBundleDTO activeBundle;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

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

    public SpaceBundleDTO getActiveBundle() {
        return activeBundle;
    }

    public void setActiveBundle(SpaceBundleDTO activeBundle) {
        this.activeBundle = activeBundle;
    }
}
