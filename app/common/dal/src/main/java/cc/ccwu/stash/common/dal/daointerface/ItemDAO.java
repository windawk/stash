package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.ItemDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface ItemDAO {
    List<ItemDO> selectBySpaceId(@Param("spaceId") String spaceId);

    List<ItemDO> selectBySpaceAndBoxId(@Param("spaceId") String spaceId,
                                       @Param("boxId") String boxId);

    ItemDO selectByItemId(@Param("itemId") String itemId);

    int insert(ItemDO item);

    int updateByItemIdAndSpace(ItemDO item);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("deletedAt") long deletedAt,
                            @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceAndBoxId(@Param("spaceId") String spaceId,
                                  @Param("boxId") String boxId,
                                  @Param("deletedAt") long deletedAt,
                                  @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceAndItemId(@Param("spaceId") String spaceId,
                                   @Param("itemId") String itemId,
                                   @Param("deletedAt") long deletedAt,
                                   @Param("gmtModified") LocalDateTime gmtModified);
}
