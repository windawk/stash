package cc.ccwu.stash.common.service.facade.dto;

import java.util.List;

public class TripTemplateDTO {
    private String id;
    private String name;
    private String emoji;
    private List<String> bagBoxIds;
    private List<TripTemplateItemDTO> items;
    private Long createdAt;
    private Long updatedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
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

    public Long getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Long createdAt) {
        this.createdAt = createdAt;
    }

    public Long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
