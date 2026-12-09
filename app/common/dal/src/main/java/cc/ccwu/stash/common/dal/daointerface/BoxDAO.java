package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.BoxDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface BoxDAO {
    List<BoxDO> selectBySpaceId(@Param("spaceId") String spaceId);

    BoxDO selectById(@Param("id") String id);

    int insert(BoxDO box);

    int updateByIdAndSpace(BoxDO box);

    int touchBox(@Param("spaceId") String spaceId, @Param("id") String id, @Param("updatedAt") long updatedAt);

    int deleteBySpaceId(@Param("spaceId") String spaceId);

    int deleteBySpaceAndId(@Param("spaceId") String spaceId, @Param("id") String id);
}
