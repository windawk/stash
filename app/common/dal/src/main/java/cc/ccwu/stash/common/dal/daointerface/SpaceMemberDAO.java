package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SpaceMemberDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

@Mapper
public interface SpaceMemberDAO {
    SpaceMemberDO selectByUserAndSpace(@Param("userId") String userId, @Param("spaceId") String spaceId);

    int insert(SpaceMemberDO member);

    int softDeleteByUserAndSpace(@Param("userId") String userId,
                                 @Param("spaceId") String spaceId,
                                 @Param("deletedAt") long deletedAt,
                                 @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("deletedAt") long deletedAt,
                            @Param("gmtModified") LocalDateTime gmtModified);
}
