package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class ShareUpdateResult extends BaseResult {

    private String code;
    private boolean shareEnabled;
    private long updatedAt;
    private List<SpaceSummaryDTO> spaces;

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public boolean isShareEnabled() {
        return shareEnabled;
    }

    public void setShareEnabled(boolean shareEnabled) {
        this.shareEnabled = shareEnabled;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<SpaceSummaryDTO> getSpaces() {
        return spaces;
    }

    public void setSpaces(List<SpaceSummaryDTO> spaces) {
        this.spaces = spaces;
    }
}
