package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.UserDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface UserDAO {
    int ping();

    UserDO selectById(@Param("id") String id);

    UserDO selectByUsernameLower(@Param("usernameLower") String usernameLower);

    int insert(UserDO user);

    int updatePassword(@Param("id") String id, @Param("passwordHash") String passwordHash, @Param("updatedAt") long updatedAt);
}
