package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.TripTemplateItemDTO;

import java.util.List;

public class CreateTripRequest {
    private String templateId;
    private String name;
    private String emoji;
    private List<String> bagBoxIds;
    private List<TripTemplateItemDTO> items;

    public String getTemplateId() {
        return templateId;
    }

    public void setTemplateId(String templateId) {
        this.templateId = templateId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmoji() {
        return emoji;
    }

    public void setEmoji(String emoji) {
        this.emoji = emoji;
    }

    public List<String> getBagBoxIds() {
        return bagBoxIds;
    }

    public void setBagBoxIds(List<String> bagBoxIds) {
        this.bagBoxIds = bagBoxIds;
    }

    public List<TripTemplateItemDTO> getItems() {
        return items;
    }

    public void setItems(List<TripTemplateItemDTO> items) {
        this.items = items;
    }
}
