package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.UserDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

@Mapper
public interface UserDAO {
    int ping();

    UserDO selectByUserId(@Param("userId") String userId);

    UserDO selectByUsernameLower(@Param("usernameLower") String usernameLower);

    int insert(UserDO user);

    int updatePassword(@Param("userId") String userId,
                       @Param("passwordHash") String passwordHash,
                       @Param("gmtModified") LocalDateTime gmtModified);
}
