package cc.ccwu.stash.core.service.repository;

import cc.ccwu.stash.common.dal.daointerface.BoxDAO;
import cc.ccwu.stash.common.dal.daointerface.ItemDAO;
import cc.ccwu.stash.common.dal.daointerface.SpaceDAO;
import cc.ccwu.stash.common.dal.daointerface.SpaceMemberDAO;
import cc.ccwu.stash.common.dal.dataobject.BoxDO;
import cc.ccwu.stash.common.dal.dataobject.ItemDO;
import cc.ccwu.stash.common.dal.dataobject.UserSpaceSummaryDO;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ContainerTypeModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.RoomModel;
import cc.ccwu.stash.core.model.SpaceMemberModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;
import cc.ccwu.stash.core.service.converter.SpaceDalConverter;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class SpaceRepository {

    private final SpaceDAO spaceDAO;
    private final SpaceMemberDAO spaceMemberDAO;
    private final BoxDAO boxDAO;
    private final ItemDAO itemDAO;
    private final SpaceDalConverter converter;

    public SpaceRepository(SpaceDAO spaceDAO,
                           SpaceMemberDAO spaceMemberDAO,
                           BoxDAO boxDAO,
                           ItemDAO itemDAO,
                           SpaceDalConverter converter) {
        this.spaceDAO = spaceDAO;
        this.spaceMemberDAO = spaceMemberDAO;
        this.boxDAO = boxDAO;
        this.itemDAO = itemDAO;
        this.converter = converter;
    }

    public SpaceModel findByCode(String code) {
        return converter.toModel(spaceDAO.selectByCode(code));
    }

    public boolean existsByCode(String code) {
        return spaceDAO.selectIdByCode(code) != null;
    }

    public List<SpaceSummaryModel> findSummariesByUserId(String userId) {
        List<UserSpaceSummaryDO> rows = spaceDAO.selectUserSpaces(userId);
        return rows.stream().map(converter::toSummaryModel).toList();
    }

    public void createSpace(SpaceModel space) {
        spaceDAO.insert(converter.toDO(space));
    }

    public void updateOwner(String spaceId, String ownerUserId, long updatedAt) {
        spaceDAO.updateOwner(spaceId, ownerUserId, updatedAt);
    }

    public void updateName(String spaceId, String name, long updatedAt) {
        spaceDAO.updateName(spaceId, name, updatedAt);
    }

    public void updateShare(String spaceId, String code, boolean shareEnabled, long updatedAt) {
        spaceDAO.updateShare(spaceId, code, shareEnabled ? 1 : 0, updatedAt);
    }

    public void updateRooms(String spaceId, List<RoomModel> rooms, long updatedAt) {
        spaceDAO.updateRooms(spaceId, converter.serializeRooms(rooms), updatedAt);
    }

    public void updateContainerTypes(String spaceId, List<ContainerTypeModel> types, long updatedAt) {
        spaceDAO.updateContainerTypes(spaceId, converter.serializeContainerTypes(types), updatedAt);
    }

    public boolean updateStateWithVersion(String spaceId,
                                          List<RoomModel> rooms,
                                          List<ContainerTypeModel> containerTypes,
                                          boolean isSample,
                                          long updatedAt,
                                          Long expectedVersion) {
        int rows = spaceDAO.updateStateWithVersion(
                spaceId,
                converter.serializeRooms(rooms),
                converter.serializeContainerTypes(containerTypes),
                isSample ? 1 : 0,
                updatedAt,
                expectedVersion
        );
        return rows > 0;
    }

    public void touchSpace(String spaceId, boolean clearSample, long updatedAt) {
        spaceDAO.touchSpace(spaceId, clearSample, updatedAt);
    }

    public SpaceMemberModel findMembership(String userId, String spaceId) {
        if (userId == null || spaceId == null) {
            return null;
        }
        return converter.toModel(spaceMemberDAO.selectByUserAndSpace(userId, spaceId));
    }

    public void saveMembershipIfAbsent(SpaceMemberModel member) {
        if (spaceMemberDAO.selectByUserAndSpace(member.getUserId(), member.getSpaceId()) == null) {
            spaceMemberDAO.insert(converter.toDO(member));
        }
    }

    public void deleteMembership(String userId, String spaceId) {
        spaceMemberDAO.deleteByUserAndSpace(userId, spaceId);
    }

    public void deleteMembershipsBySpaceId(String spaceId) {
        spaceMemberDAO.deleteBySpaceId(spaceId);
    }

    public void deleteSpaceById(String spaceId) {
        spaceDAO.deleteById(spaceId);
    }

    public List<BoxModel> findBoxesBySpaceId(String spaceId) {
        List<BoxDO> rows = boxDAO.selectBySpaceId(spaceId);
        return rows.stream().map(converter::toModel).toList();
    }

    public BoxModel findBoxById(String boxId) {
        return converter.toModel(boxDAO.selectById(boxId));
    }

    public void insertBox(BoxModel box) {
        boxDAO.insert(converter.toDO(box));
    }

    public void updateBox(BoxModel box) {
        boxDAO.updateByIdAndSpace(converter.toDO(box));
    }

    public void touchBox(String spaceId, String boxId, long updatedAt) {
        boxDAO.touchBox(spaceId, boxId, updatedAt);
    }

    public void deleteBoxesBySpaceId(String spaceId) {
        boxDAO.deleteBySpaceId(spaceId);
    }

    public void deleteBoxBySpaceAndId(String spaceId, String boxId) {
        boxDAO.deleteBySpaceAndId(spaceId, boxId);
    }

    public List<ItemModel> findItemsBySpaceId(String spaceId) {
        List<ItemDO> rows = itemDAO.selectBySpaceId(spaceId);
        return rows.stream().map(converter::toModel).toList();
    }

    public ItemModel findItemById(String itemId) {
        return converter.toModel(itemDAO.selectById(itemId));
    }

    public void insertItem(ItemModel item) {
        itemDAO.insert(converter.toDO(item));
    }

    public void updateItem(ItemModel item) {
        itemDAO.updateByIdAndSpace(converter.toDO(item));
    }

    public void deleteItemsBySpaceId(String spaceId) {
        itemDAO.deleteBySpaceId(spaceId);
    }

    public void deleteItemsBySpaceAndBoxId(String spaceId, String boxId) {
        itemDAO.deleteBySpaceAndBoxId(spaceId, boxId);
    }

    public void deleteItemBySpaceAndId(String spaceId, String itemId) {
        itemDAO.deleteBySpaceAndId(spaceId, itemId);
    }
}
