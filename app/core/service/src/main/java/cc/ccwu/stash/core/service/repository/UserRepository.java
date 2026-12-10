package cc.ccwu.stash.core.service.repository;

import cc.ccwu.stash.common.dal.daointerface.UserDAO;
import cc.ccwu.stash.core.model.UserModel;
import cc.ccwu.stash.core.service.converter.UserDalConverter;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private final UserDAO userDAO;

    public UserRepository(UserDAO userDAO) {
        this.userDAO = userDAO;
    }

    public void ping() {
        userDAO.ping();
    }

    public UserModel findById(String userId) {
        return UserDalConverter.toModel(userDAO.selectByUserId(userId));
    }

    public UserModel findByUsernameLower(String usernameLower) {
        return UserDalConverter.toModel(userDAO.selectByUsernameLower(usernameLower));
    }

    public void create(UserModel user) {
        userDAO.insert(UserDalConverter.toDO(user));
    }

    public void updatePassword(String userId, String passwordHash, long updatedAt) {
        userDAO.updatePassword(userId, passwordHash, UserDalConverter.toUtcDateTime(updatedAt));
    }
}
