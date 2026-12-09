package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SpaceMemberDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface SpaceMemberDAO {
    SpaceMemberDO selectByUserAndSpace(@Param("userId") String userId, @Param("spaceId") String spaceId);

    int insert(SpaceMemberDO member);

    int deleteByUserAndSpace(@Param("userId") String userId, @Param("spaceId") String spaceId);

    int deleteBySpaceId(@Param("spaceId") String spaceId);
}
