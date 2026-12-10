package cc.ccwu.stash.common.dal.dataobject;

import java.time.LocalDateTime;

public class SpaceDO {
    private Long id;
    private String spaceId;
    private String shareCode;
    private String name;
    private String ownerUserId;
    private String ownerUsername;
    private String roomsJson;
    private String containerTypesJson;
    private int isShareEnabled;
    private int isSample;
    private long version;
    private int isDeleted;
    private long deleteVersion;
    private LocalDateTime gmtCreate;
    private LocalDateTime gmtModified;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
    }

    public String getShareCode() {
        return shareCode;
    }

    public void setShareCode(String shareCode) {
        this.shareCode = shareCode;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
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

    public int getIsShareEnabled() {
        return isShareEnabled;
    }

    public void setIsShareEnabled(int isShareEnabled) {
        this.isShareEnabled = isShareEnabled;
    }

    public int getIsSample() {
        return isSample;
    }

    public void setIsSample(int isSample) {
        this.isSample = isSample;
    }

    public long getVersion() {
        return version;
    }

    public void setVersion(long version) {
        this.version = version;
    }

    public int getIsDeleted() {
        return isDeleted;
    }

    public void setIsDeleted(int isDeleted) {
        this.isDeleted = isDeleted;
    }

    public long getDeleteVersion() {
        return deleteVersion;
    }

    public void setDeleteVersion(long deleteVersion) {
        this.deleteVersion = deleteVersion;
    }

    public LocalDateTime getGmtCreate() {
        return gmtCreate;
    }

    public void setGmtCreate(LocalDateTime gmtCreate) {
        this.gmtCreate = gmtCreate;
    }

    public LocalDateTime getGmtModified() {
        return gmtModified;
    }

    public void setGmtModified(LocalDateTime gmtModified) {
        this.gmtModified = gmtModified;
    }
}
