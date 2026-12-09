package cc.ccwu.stash.core.model;

import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;

public class SpaceMemberModel {
    private String userId;
    private String spaceId;
    private SpaceRoleEnum role;
    private long joinedAt;

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
    }

    public SpaceRoleEnum getRole() {
        return role;
    }

    public void setRole(SpaceRoleEnum role) {
        this.role = role;
    }

    public long getJoinedAt() {
        return joinedAt;
    }

    public void setJoinedAt(long joinedAt) {
        this.joinedAt = joinedAt;
    }
}
