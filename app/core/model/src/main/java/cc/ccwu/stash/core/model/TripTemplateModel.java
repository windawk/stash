package cc.ccwu.stash.core.model;

import java.util.Collections;
import java.util.List;

public class TripTemplateModel {
    private String id;
    private String spaceId;
    private String name;
    private String emoji;
    private List<String> bagBoxIds = Collections.emptyList();
    private List<TripTemplateItemModel> items = Collections.emptyList();
    private long createdAt;
    private long updatedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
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
        this.bagBoxIds = bagBoxIds != null ? bagBoxIds : Collections.emptyList();
    }

    public List<TripTemplateItemModel> getItems() {
        return items;
    }

    public void setItems(List<TripTemplateItemModel> items) {
        this.items = items != null ? items : Collections.emptyList();
    }

    public long getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(long createdAt) {
        this.createdAt = createdAt;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
