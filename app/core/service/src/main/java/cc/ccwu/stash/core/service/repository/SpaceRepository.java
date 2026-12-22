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
import cc.ccwu.stash.core.service.converter.UserDalConverter;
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

    public SpaceModel findByCode(String shareCode) {
        return converter.toModel(spaceDAO.selectByShareCode(shareCode));
    }

    public boolean existsByCode(String shareCode) {
        return spaceDAO.selectSpaceIdByShareCode(shareCode) != null;
    }

    public List<SpaceSummaryModel> findSummariesByUserId(String userId) {
        List<UserSpaceSummaryDO> rows = spaceDAO.selectUserSpaces(userId);
        return rows.stream().map(converter::toSummaryModel).toList();
    }

    public void createSpace(SpaceModel space) {
        spaceDAO.insert(converter.toDO(space));
    }

    public void updateOwner(String spaceId, String ownerUserId, long updatedAt) {
        spaceDAO.updateOwner(spaceId, ownerUserId, UserDalConverter.toUtcDateTime(updatedAt));
    }

    public void updateName(String spaceId, String name, long updatedAt) {
        spaceDAO.updateName(spaceId, name, UserDalConverter.toUtcDateTime(updatedAt));
    }

    public void updateShare(String spaceId, String shareCode, boolean shareEnabled, long updatedAt) {
        spaceDAO.updateShare(spaceId, shareCode, shareEnabled ? 1 : 0, UserDalConverter.toUtcDateTime(updatedAt));
    }

    public void updateRooms(String spaceId, List<RoomModel> rooms, long updatedAt) {
        spaceDAO.updateRooms(spaceId, converter.serializeRooms(rooms), UserDalConverter.toUtcDateTime(updatedAt));
    }

    public void updateContainerTypes(String spaceId, List<ContainerTypeModel> types, long updatedAt) {
        spaceDAO.updateContainerTypes(spaceId, converter.serializeContainerTypes(types), UserDalConverter.toUtcDateTime(updatedAt));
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
                UserDalConverter.toUtcDateTime(updatedAt),
                expectedVersion
        );
        return rows > 0;
    }

    public void touchSpace(String spaceId, boolean clearSample, long updatedAt) {
        spaceDAO.touchSpace(spaceId, clearSample, UserDalConverter.toUtcDateTime(updatedAt));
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
        long now = System.currentTimeMillis();
        spaceMemberDAO.softDeleteByUserAndSpace(userId, spaceId, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteMembershipsBySpaceId(String spaceId) {
        long now = System.currentTimeMillis();
        spaceMemberDAO.softDeleteBySpaceId(spaceId, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteSpaceById(String spaceId) {
        long now = System.currentTimeMillis();
        spaceDAO.softDeleteBySpaceId(spaceId, now, UserDalConverter.toUtcDateTime(now));
    }

    public List<BoxModel> findBoxesBySpaceId(String spaceId) {
        List<BoxDO> rows = boxDAO.selectBySpaceId(spaceId);
        return rows.stream().map(converter::toModel).toList();
    }

    public BoxModel findBoxById(String boxId) {
        return converter.toModel(boxDAO.selectByBoxId(boxId));
    }

    public void insertBox(BoxModel box) {
        boxDAO.insert(converter.toDO(box));
    }

    public void updateBox(BoxModel box) {
        boxDAO.updateByBoxIdAndSpace(converter.toDO(box));
    }

    public void touchBox(String spaceId, String boxId, long updatedAt) {
        boxDAO.touchBox(spaceId, boxId, UserDalConverter.toUtcDateTime(updatedAt));
    }

    public void deleteBoxesBySpaceId(String spaceId) {
        long now = System.currentTimeMillis();
        boxDAO.softDeleteBySpaceId(spaceId, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteBoxBySpaceAndId(String spaceId, String boxId) {
        long now = System.currentTimeMillis();
        boxDAO.softDeleteBySpaceAndBoxId(spaceId, boxId, now, UserDalConverter.toUtcDateTime(now));
    }

    public List<ItemModel> findItemsBySpaceId(String spaceId) {
        List<ItemDO> rows = itemDAO.selectBySpaceId(spaceId);
        return rows.stream().map(converter::toModel).toList();
    }

    public List<ItemModel> findItemsBySpaceAndBoxId(String spaceId, String boxId) {
        List<ItemDO> rows = itemDAO.selectBySpaceAndBoxId(spaceId, boxId);
        return rows.stream().map(converter::toModel).toList();
    }

    public ItemModel findItemById(String itemId) {
        return converter.toModel(itemDAO.selectByItemId(itemId));
    }

    public void insertItem(ItemModel item) {
        itemDAO.insert(converter.toDO(item));
    }

    public void updateItem(ItemModel item) {
        itemDAO.updateByItemIdAndSpace(converter.toDO(item));
    }

    public void deleteItemsBySpaceId(String spaceId) {
        long now = System.currentTimeMillis();
        itemDAO.softDeleteBySpaceId(spaceId, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteItemsBySpaceAndBoxId(String spaceId, String boxId) {
        long now = System.currentTimeMillis();
        itemDAO.softDeleteBySpaceAndBoxId(spaceId, boxId, now, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteItemBySpaceAndId(String spaceId, String itemId) {
        long now = System.currentTimeMillis();
        itemDAO.softDeleteBySpaceAndItemId(spaceId, itemId, now, UserDalConverter.toUtcDateTime(now));
    }
}
