package cc.ccwu.stash.core.model;

import java.util.Collections;
import java.util.List;

public class TripModel {
    public static final String PHASE_PACKING = "packing";
    public static final String PHASE_RETURNING = "returning";
    public static final String PHASE_COMPLETED = "completed";

    private String id;
    private String spaceId;
    private String templateId;
    private String name;
    private String emoji;
    private String phase;
    private List<String> bagBoxIds = Collections.emptyList();
    private List<TripItemModel> items = Collections.emptyList();
    private long createdAt;
    private long updatedAt;

    public boolean isActive() {
        return PHASE_PACKING.equals(phase) || PHASE_RETURNING.equals(phase);
    }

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

    public String getPhase() {
        return phase;
    }

    public void setPhase(String phase) {
        this.phase = phase;
    }

    public List<String> getBagBoxIds() {
        return bagBoxIds;
    }

    public void setBagBoxIds(List<String> bagBoxIds) {
        this.bagBoxIds = bagBoxIds != null ? bagBoxIds : Collections.emptyList();
    }

    public List<TripItemModel> getItems() {
        return items;
    }

    public void setItems(List<TripItemModel> items) {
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
