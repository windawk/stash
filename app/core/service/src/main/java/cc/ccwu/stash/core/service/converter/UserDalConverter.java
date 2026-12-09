package cc.ccwu.stash.core.service.converter;

import cc.ccwu.stash.common.dal.dataobject.SessionDO;
import cc.ccwu.stash.common.dal.dataobject.UserDO;
import cc.ccwu.stash.core.model.SessionModel;
import cc.ccwu.stash.core.model.UserModel;

public final class UserDalConverter {

    private UserDalConverter() {
    }

    public static UserModel toModel(UserDO row) {
        if (row == null) {
            return null;
        }
        UserModel model = new UserModel();
        model.setId(row.getId());
        model.setUsername(row.getUsername());
        model.setUsernameLower(row.getUsernameLower());
        model.setPasswordHash(row.getPasswordHash());
        model.setCreatedAt(row.getCreatedAt());
        model.setUpdatedAt(row.getUpdatedAt());
        return model;
    }

    public static UserDO toDO(UserModel model) {
        if (model == null) {
            return null;
        }
        UserDO row = new UserDO();
        row.setId(model.getId());
        row.setUsername(model.getUsername());
        row.setUsernameLower(model.getUsernameLower());
        row.setPasswordHash(model.getPasswordHash());
        row.setCreatedAt(model.getCreatedAt());
        row.setUpdatedAt(model.getUpdatedAt());
        return row;
    }

    public static SessionModel toModel(SessionDO row) {
        if (row == null) {
            return null;
        }
        SessionModel model = new SessionModel();
        model.setTokenHash(row.getTokenHash());
        model.setUserId(row.getUserId());
        model.setUsername(row.getUsername());
        model.setCreatedAt(row.getCreatedAt());
        model.setExpiresAt(row.getExpiresAt());
        return model;
    }

    public static SessionDO toDO(SessionModel model) {
        if (model == null) {
            return null;
        }
        SessionDO row = new SessionDO();
        row.setTokenHash(model.getTokenHash());
        row.setUserId(model.getUserId());
        row.setUsername(model.getUsername());
        row.setCreatedAt(model.getCreatedAt());
        row.setExpiresAt(model.getExpiresAt());
        return row;
    }
}
