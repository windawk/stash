package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.TripItemDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface TripItemDAO {

    List<TripItemDO> selectByTripId(@Param("tripId") String tripId);

    TripItemDO selectByTripItemId(@Param("tripItemId") String tripItemId);

    int insert(TripItemDO row);

    int updateByTripItemIdAndSpace(TripItemDO row);

    int softDeleteBySpaceAndTripItemId(@Param("spaceId") String spaceId,
                                       @Param("tripItemId") String tripItemId,
                                       @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceAndTripId(@Param("spaceId") String spaceId,
                                   @Param("tripId") String tripId,
                                   @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("gmtModified") LocalDateTime gmtModified);
}
