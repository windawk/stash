package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SpaceDO;
import cc.ccwu.stash.common.dal.dataobject.UserSpaceSummaryDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface SpaceDAO {
    SpaceDO selectByShareCode(@Param("shareCode") String shareCode);

    String selectSpaceIdByShareCode(@Param("shareCode") String shareCode);

    List<UserSpaceSummaryDO> selectUserSpaces(@Param("userId") String userId);

    int insert(SpaceDO space);

    int updateOwner(@Param("spaceId") String spaceId,
                    @Param("ownerUserId") String ownerUserId,
                    @Param("gmtModified") LocalDateTime gmtModified);

    int updateName(@Param("spaceId") String spaceId,
                   @Param("name") String name,
                   @Param("gmtModified") LocalDateTime gmtModified);

    int updateShare(@Param("spaceId") String spaceId,
                    @Param("shareCode") String shareCode,
                    @Param("isShareEnabled") int isShareEnabled,
                    @Param("gmtModified") LocalDateTime gmtModified);

    int updateRooms(@Param("spaceId") String spaceId,
                    @Param("roomsJson") String roomsJson,
                    @Param("gmtModified") LocalDateTime gmtModified);

    int updateContainerTypes(@Param("spaceId") String spaceId,
                             @Param("containerTypesJson") String containerTypesJson,
                             @Param("gmtModified") LocalDateTime gmtModified);

    int updateStateWithVersion(@Param("spaceId") String spaceId,
                               @Param("roomsJson") String roomsJson,
                               @Param("containerTypesJson") String containerTypesJson,
                               @Param("isSample") int isSample,
                               @Param("gmtModified") LocalDateTime gmtModified,
                               @Param("expectedVersion") Long expectedVersion);

    int touchSpace(@Param("spaceId") String spaceId,
                   @Param("clearSample") boolean clearSample,
                   @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("deletedAt") long deletedAt,
                            @Param("gmtModified") LocalDateTime gmtModified);
}
