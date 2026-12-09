package cc.ccwu.stash.core.model;

import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;

import java.util.List;

public class SpaceModel {
    private String id;
    private String code;
    private String name;
    private List<RoomModel> rooms;
    private List<ContainerTypeModel> containerTypes;
    private boolean sample;
    private String ownerUserId;
    private String ownerUsername;
    private boolean shareEnabled;
    private long version;
    private long createdAt;
    private long updatedAt;

    public boolean hasOwner() {
        return ownerUserId != null && !ownerUserId.isBlank();
    }

    public boolean isOwnedBy(String userId, SpaceMemberModel membership) {
        if (!hasOwner()) {
            return true;
        }
        if (userId == null) {
            return false;
        }
        if (ownerUserId.equals(userId)) {
            return true;
        }
        return membership != null && membership.getRole() == SpaceRoleEnum.OWNER;
    }

    public boolean canAccess(String userId, SpaceMemberModel membership) {
        if (membership != null) {
            return true;
        }
        if (hasOwner() && userId != null && ownerUserId.equals(userId)) {
            return true;
        }
        return shareEnabled;
    }

    public SpaceRoleEnum resolveRole(String userId, SpaceMemberModel membership) {
        if (membership != null) {
            return membership.getRole();
        }
        if (isOwnedBy(userId, null) && hasOwner()) {
            return SpaceRoleEnum.OWNER;
        }
        return SpaceRoleEnum.GUEST;
    }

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

    public List<RoomModel> getRooms() {
        return rooms;
    }

    public void setRooms(List<RoomModel> rooms) {
        this.rooms = rooms;
    }

    public List<ContainerTypeModel> getContainerTypes() {
        return containerTypes;
    }

    public void setContainerTypes(List<ContainerTypeModel> containerTypes) {
        this.containerTypes = containerTypes;
    }

    public boolean isSample() {
        return sample;
    }

    public void setSample(boolean sample) {
        this.sample = sample;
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

    public boolean isShareEnabled() {
        return shareEnabled;
    }

    public void setShareEnabled(boolean shareEnabled) {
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
