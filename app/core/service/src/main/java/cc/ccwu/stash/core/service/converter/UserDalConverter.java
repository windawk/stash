package cc.ccwu.stash.core.service.converter;

import cc.ccwu.stash.common.dal.dataobject.SessionDO;
import cc.ccwu.stash.common.dal.dataobject.UserDO;
import cc.ccwu.stash.core.model.SessionModel;
import cc.ccwu.stash.core.model.UserModel;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

public final class UserDalConverter {

    private UserDalConverter() {
    }

    public static LocalDateTime toUtcDateTime(long epochMs) {
        long safeMs = epochMs > 0 ? epochMs : System.currentTimeMillis();
        return Instant.ofEpochMilli(safeMs).atOffset(ZoneOffset.UTC).toLocalDateTime();
    }

    public static long toEpochMillis(LocalDateTime dateTime) {
        return dateTime == null ? System.currentTimeMillis() : dateTime.toInstant(ZoneOffset.UTC).toEpochMilli();
    }

    public static UserModel toModel(UserDO row) {
        if (row == null) {
            return null;
        }
        UserModel model = new UserModel();
        model.setId(row.getUserId());
        model.setUsername(row.getUsername());
        model.setUsernameLower(row.getUsernameLower());
        model.setPasswordHash(row.getPasswordHash());
        model.setCreatedAt(toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(toEpochMillis(row.getGmtModified()));
        return model;
    }

    public static UserDO toDO(UserModel model) {
        if (model == null) {
            return null;
        }
        UserDO row = new UserDO();
        row.setUserId(model.getId());
        row.setUsername(model.getUsername());
        row.setUsernameLower(model.getUsernameLower());
        row.setPasswordHash(model.getPasswordHash());
        row.setGmtCreate(toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(toUtcDateTime(model.getUpdatedAt()));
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
        model.setCreatedAt(toEpochMillis(row.getGmtCreate()));
        model.setExpiresAt(toEpochMillis(row.getExpiresAt()));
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
        LocalDateTime created = toUtcDateTime(model.getCreatedAt());
        row.setGmtCreate(created);
        row.setGmtModified(created);
        row.setExpiresAt(toUtcDateTime(model.getExpiresAt()));
        return row;
    }
}
