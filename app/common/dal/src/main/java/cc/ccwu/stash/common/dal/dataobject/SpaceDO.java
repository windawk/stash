package cc.ccwu.stash.common.dal.dataobject;

public class SpaceDO {
    private String id;
    private String code;
    private String name;
    private String roomsJson;
    private String containerTypesJson;
    private int isSample;
    private String ownerUserId;
    private String ownerUsername;
    private int shareEnabled;
    private long version;
    private long createdAt;
    private long updatedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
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

    public String getRoomsJson() {
        return roomsJson;
    }

    public void setRoomsJson(String roomsJson) {
        this.roomsJson = roomsJson;
    }

    public String getContainerTypesJson() {
        return containerTypesJson;
    }

    public void setContainerTypesJson(String containerTypesJson) {
        this.containerTypesJson = containerTypesJson;
    }

    public int getIsSample() {
        return isSample;
    }

    public void setIsSample(int isSample) {
        this.isSample = isSample;
    }

    public String getOwnerUserId() {
        return ownerUserId;
    }

    public void setOwnerUserId(String ownerUserId) {
        this.ownerUserId = ownerUserId;
    }

    public String getOwnerUsername() {
        return ownerUsername;
    }

    public void setOwnerUsername(String ownerUsername) {
        this.ownerUsername = ownerUsername;
    }

    public int getShareEnabled() {
        return shareEnabled;
    }

    public void setShareEnabled(int shareEnabled) {
        this.shareEnabled = shareEnabled;
    }

    public long getVersion() {
        return version;
    }

    public void setVersion(long version) {
        this.version = version;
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
