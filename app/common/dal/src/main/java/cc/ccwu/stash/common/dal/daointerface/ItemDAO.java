package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.ItemDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ItemDAO {
    List<ItemDO> selectBySpaceId(@Param("spaceId") String spaceId);

    ItemDO selectById(@Param("id") String id);

    int insert(ItemDO item);

    int updateByIdAndSpace(ItemDO item);

    int deleteBySpaceId(@Param("spaceId") String spaceId);

    int deleteBySpaceAndBoxId(@Param("spaceId") String spaceId, @Param("boxId") String boxId);

    int deleteBySpaceAndId(@Param("spaceId") String spaceId, @Param("id") String id);
}
