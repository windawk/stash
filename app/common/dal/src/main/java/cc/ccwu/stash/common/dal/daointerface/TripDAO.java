package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.TripDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface TripDAO {

    List<TripDO> selectBySpaceId(@Param("spaceId") String spaceId);

    TripDO selectByTripId(@Param("tripId") String tripId);

    int insert(TripDO row);

    int updateByTripIdAndSpace(TripDO row);

    int softDeleteBySpaceAndTripId(@Param("spaceId") String spaceId,
                                   @Param("tripId") String tripId,
                                   @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("gmtModified") LocalDateTime gmtModified);
}
