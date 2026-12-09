package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SessionDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface SessionDAO {
    SessionDO selectWithUserByTokenHash(@Param("tokenHash") String tokenHash);

    int insert(SessionDO session);

    int deleteByTokenHash(@Param("tokenHash") String tokenHash);

    int deleteExpiredByUserId(@Param("userId") String userId, @Param("now") long now);
}
