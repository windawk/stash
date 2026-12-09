package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.SpaceDO;
import cc.ccwu.stash.common.dal.dataobject.UserSpaceSummaryDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SpaceDAO {
    SpaceDO selectByCode(@Param("code") String code);

    String selectIdByCode(@Param("code") String code);

    List<UserSpaceSummaryDO> selectUserSpaces(@Param("userId") String userId);

    int insert(SpaceDO space);

    int updateOwner(@Param("id") String id, @Param("ownerUserId") String ownerUserId, @Param("updatedAt") long updatedAt);

    int updateName(@Param("id") String id, @Param("name") String name, @Param("updatedAt") long updatedAt);

    int updateShare(@Param("id") String id,
                    @Param("code") String code,
                    @Param("shareEnabled") int shareEnabled,
                    @Param("updatedAt") long updatedAt);

    int updateRooms(@Param("id") String id, @Param("roomsJson") String roomsJson, @Param("updatedAt") long updatedAt);

    int updateContainerTypes(@Param("id") String id,
                             @Param("containerTypesJson") String containerTypesJson,
                             @Param("updatedAt") long updatedAt);

    int updateStateWithVersion(@Param("id") String id,
                               @Param("roomsJson") String roomsJson,
                               @Param("containerTypesJson") String containerTypesJson,
                               @Param("isSample") int isSample,
                               @Param("updatedAt") long updatedAt,
                               @Param("expectedVersion") Long expectedVersion);

    int touchSpace(@Param("id") String id, @Param("clearSample") boolean clearSample, @Param("updatedAt") long updatedAt);

    int deleteById(@Param("id") String id);
}
