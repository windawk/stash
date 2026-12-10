package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SessionDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

@Mapper
public interface SessionDAO {
    SessionDO selectWithUserByTokenHash(@Param("tokenHash") String tokenHash);

    int insert(SessionDO session);

    int softDeleteByTokenHash(@Param("tokenHash") String tokenHash,
                              @Param("deletedAt") long deletedAt,
                              @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteExpiredByUserId(@Param("userId") String userId,
                                  @Param("nowTime") LocalDateTime nowTime,
                                  @Param("deletedAt") long deletedAt);
}
