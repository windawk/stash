package cc.ccwu.stash.common.dal.daointerface;

import cc.ccwu.stash.common.dal.dataobject.TripTemplateDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface TripTemplateDAO {

    List<TripTemplateDO> selectBySpaceId(@Param("spaceId") String spaceId);

    TripTemplateDO selectByTemplateId(@Param("templateId") String templateId);

    int insert(TripTemplateDO row);

    int updateByTemplateIdAndSpace(TripTemplateDO row);

    int softDeleteBySpaceAndTemplateId(@Param("spaceId") String spaceId,
                                       @Param("templateId") String templateId,
                                       @Param("gmtModified") LocalDateTime gmtModified);

    int softDeleteBySpaceId(@Param("spaceId") String spaceId,
                            @Param("gmtModified") LocalDateTime gmtModified);
}
