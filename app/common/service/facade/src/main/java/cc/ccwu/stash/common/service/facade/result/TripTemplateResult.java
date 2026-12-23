package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.TripTemplateDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class TripTemplateResult extends BaseResult {

    private TripTemplateDTO template;
    private long updatedAt;

    public TripTemplateResult() {
        super(true);
    }

    public TripTemplateDTO getTemplate() {
        return template;
    }

    public void setTemplate(TripTemplateDTO template) {
        this.template = template;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
