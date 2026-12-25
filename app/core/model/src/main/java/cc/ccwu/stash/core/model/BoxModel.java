package cc.ccwu.stash.core.model;

import java.util.List;

public class BoxModel {
    public static final String CARRY_CONTAINER_TYPE = "carry";
    public static final String CARRY_BOX_CODE = "随身";
    public static final String CARRY_BOX_ID_PREFIX = "box_carry_";

    private String id;
    private String spaceId;
    private String code;
    private String name;
    private String containerType;
    private String roomId;
    private String status;
    private List<String> tags;
    private String note;
    private String photoUrl;
    private long createdAt;
    private long updatedAt;

    public static String carryBoxIdForSpace(String spaceId) {
        return CARRY_BOX_ID_PREFIX + spaceId;
    }

    public boolean isCarryBox() {
        return CARRY_CONTAINER_TYPE.equals(containerType)
                || (id != null && id.startsWith(CARRY_BOX_ID_PREFIX));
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

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getContainerType() {
        return containerType;
    }

    public void setContainerType(String containerType) {
        this.containerType = containerType;
    }

    public String getRoomId() {
        return roomId;
    }

    public void setRoomId(String roomId) {
        this.roomId = roomId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getPhotoUrl() {
        return photoUrl;
    }

    public void setPhotoUrl(String photoUrl) {
        this.photoUrl = photoUrl;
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
