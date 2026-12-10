package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.BoxDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface BoxDAO {
    List<BoxDO> selectBySpaceId(@Param("spaceId") String spaceId);

    BoxDO selectByBoxId(@Param("boxId") String boxId);

    int insert(BoxDO box);

    int updateByBoxIdAndSpace(BoxDO box);

    int touchBox(@Param("spaceId") String spaceId,
                 @Param("boxId") String boxId,
                 @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("deletedAt") long deletedAt,
                            @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceAndBoxId(@Param("spaceId") String spaceId,
                                  @Param("boxId") String boxId,
                                  @Param("deletedAt") long deletedAt,
                                  @Param("gmtModified") LocalDateTime gmtModified);
}
