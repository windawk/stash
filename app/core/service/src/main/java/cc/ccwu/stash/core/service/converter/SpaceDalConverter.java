package cc.ccwu.stash.core.service.converter;

import cc.ccwu.stash.common.dal.dataobject.BoxDO;
import cc.ccwu.stash.common.dal.dataobject.ItemDO;
import cc.ccwu.stash.common.dal.dataobject.SpaceDO;
import cc.ccwu.stash.common.dal.dataobject.SpaceMemberDO;
import cc.ccwu.stash.common.dal.dataobject.UserSpaceSummaryDO;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ContainerTypeModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.RoomModel;
import cc.ccwu.stash.core.model.SpaceMemberModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;
import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Component
public class SpaceDalConverter {

    private final ObjectMapper objectMapper;

    public SpaceDalConverter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public SpaceModel toModel(SpaceDO row) {
        if (row == null) {
            return null;
        }
        SpaceModel model = new SpaceModel();
        model.setId(row.getSpaceId());
        model.setCode(row.getShareCode());
        model.setName(row.getName());
        List<RoomModel> rooms = ensureFreeRoom(parseRooms(row.getRoomsJson()));
        model.setRooms(rooms);
        List<ContainerTypeModel> containerTypes = parseContainerTypes(row.getContainerTypesJson());
        model.setContainerTypes(containerTypes.isEmpty() ? ContainerTypeModel.DEFAULT_TYPES : containerTypes);
        model.setSample(row.getIsSample() != 0);
        model.setOwnerUserId(row.getOwnerUserId());
        model.setOwnerUsername(row.getOwnerUsername() != null ? row.getOwnerUsername() : "");
        model.setShareEnabled(row.getIsShareEnabled() != 0);
        model.setVersion(row.getVersion());
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public SpaceDO toDO(SpaceModel model) {
        if (model == null) {
            return null;
        }
        SpaceDO row = new SpaceDO();
        row.setSpaceId(model.getId());
        row.setShareCode(model.getCode());
        row.setName(model.getName());
        List<RoomModel> rooms = (model.getRooms() != null && !model.getRooms().isEmpty())
                ? ensureFreeRoom(model.getRooms())
                : RoomModel.DEFAULT_ROOMS;
        row.setRoomsJson(toJson(rooms));
        List<ContainerTypeModel> types = (model.getContainerTypes() != null && !model.getContainerTypes().isEmpty())
                ? model.getContainerTypes()
                : ContainerTypeModel.DEFAULT_TYPES;
        row.setContainerTypesJson(toJson(types));
        row.setIsSample(model.isSample() ? 1 : 0);
        row.setOwnerUserId(model.getOwnerUserId());
        row.setIsShareEnabled(model.isShareEnabled() ? 1 : 0);
        row.setVersion(model.getVersion());
        row.setGmtCreate(UserDalConverter.toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(UserDalConverter.toUtcDateTime(model.getUpdatedAt()));
        return row;
    }

    public SpaceMemberModel toModel(SpaceMemberDO row) {
        if (row == null) {
            return null;
        }
        SpaceMemberModel model = new SpaceMemberModel();
        model.setUserId(row.getUserId());
        model.setSpaceId(row.getSpaceId());
        model.setRole(SpaceRoleEnum.fromCode(row.getRole()));
        model.setJoinedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        return model;
    }

    public SpaceMemberDO toDO(SpaceMemberModel model) {
        if (model == null) {
            return null;
        }
        SpaceMemberDO row = new SpaceMemberDO();
        row.setUserId(model.getUserId());
        row.setSpaceId(model.getSpaceId());
        row.setRole(model.getRole() != null ? model.getRole().getCode() : SpaceRoleEnum.VIEWER.getCode());
        LocalDateTime joined = UserDalConverter.toUtcDateTime(model.getJoinedAt());
        row.setGmtCreate(joined);
        row.setGmtModified(joined);
        return row;
    }

    public SpaceSummaryModel toSummaryModel(UserSpaceSummaryDO row) {
        if (row == null) {
            return null;
        }
        SpaceSummaryModel model = new SpaceSummaryModel();
        model.setId(row.getSpaceId());
        model.setCode(row.getShareCode());
        model.setName(row.getName());
        model.setRole(SpaceRoleEnum.fromCode(row.getRole() != null ? row.getRole() : "viewer"));
        model.setOwnerUsername(row.getOwnerUsername() != null ? row.getOwnerUsername() : "");
        model.setShareEnabled(row.getIsShareEnabled() != 0);
        model.setSample(row.getIsSample() != 0);
        model.setBoxCount(row.getBoxCount());
        model.setItemCount(row.getItemCount());
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public BoxModel toModel(BoxDO row) {
        if (row == null) {
            return null;
        }
        BoxModel model = new BoxModel();
        model.setId(row.getBoxId());
        model.setSpaceId(row.getSpaceId());
        model.setCode(row.getCode());
        model.setName("");
        model.setContainerType(row.getContainerType() != null ? row.getContainerType() : "box");
        model.setRoomId(row.getRoomId() != null ? row.getRoomId() : RoomModel.FREE_ROOM_ID);
        model.setStatus("active");
        model.setTags(Collections.emptyList());
        model.setNote(row.getLocationNote() != null ? row.getLocationNote() : "");
        model.setPhotoUrl(row.getPhotoUrl() != null ? row.getPhotoUrl() : "");
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public BoxDO toDO(BoxModel model) {
        if (model == null) {
            return null;
        }
        BoxDO row = new BoxDO();
        row.setBoxId(model.getId());
        row.setSpaceId(model.getSpaceId());
        row.setCode(model.getCode());
        row.setContainerType(model.getContainerType());
        row.setRoomId(model.getRoomId());
        row.setLocationNote(model.getNote() != null ? model.getNote() : "");
        row.setPhotoUrl(model.getPhotoUrl() != null ? model.getPhotoUrl() : "");
        row.setGmtCreate(UserDalConverter.toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(UserDalConverter.toUtcDateTime(model.getUpdatedAt()));
        return row;
    }

    public ItemModel toModel(ItemDO row) {
        if (row == null) {
            return null;
        }
        ItemModel model = new ItemModel();
        model.setId(row.getItemId());
        model.setSpaceId(row.getSpaceId());
        model.setBoxId(row.getBoxId());
        model.setName(row.getName());
        model.setQty(Math.max(1, row.getQty()));
        model.setNote(row.getNote() != null ? row.getNote() : "");
        model.setPhotoUrl(row.getPhotoUrl() != null ? row.getPhotoUrl() : "");
        model.setUnpacked(row.getIsUnpacked() != 0);
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        return model;
    }

    public ItemDO toDO(ItemModel model) {
        if (model == null) {
            return null;
        }
        ItemDO row = new ItemDO();
        row.setItemId(model.getId());
        row.setSpaceId(model.getSpaceId());
        row.setBoxId(model.getBoxId());
        row.setName(model.getName());
        row.setQty(model.getQty());
        row.setNote(model.getNote() != null ? model.getNote() : "");
        row.setPhotoUrl(model.getPhotoUrl() != null ? model.getPhotoUrl() : "");
        row.setIsUnpacked(model.isUnpacked() ? 1 : 0);
        LocalDateTime created = UserDalConverter.toUtcDateTime(model.getCreatedAt());
        row.setGmtCreate(created);
        row.setGmtModified(UserDalConverter.toUtcDateTime(System.currentTimeMillis()));
        return row;
    }

    public String serializeRooms(List<RoomModel> rooms) {
        return toJson(ensureFreeRoom((rooms != null && !rooms.isEmpty()) ? rooms : RoomModel.DEFAULT_ROOMS));
    }

    public String serializeContainerTypes(List<ContainerTypeModel> types) {
        return toJson((types != null && !types.isEmpty()) ? types : ContainerTypeModel.DEFAULT_TYPES);
    }

    private List<RoomModel> ensureFreeRoom(List<RoomModel> rooms) {
        if (rooms == null || rooms.isEmpty()) {
            return RoomModel.DEFAULT_ROOMS;
        }
        boolean hasFree = rooms.stream().anyMatch(r -> RoomModel.FREE_ROOM_ID.equals(r.getId()));
        if (hasFree) {
            return rooms;
        }
        List<RoomModel> merged = new ArrayList<>(rooms.size() + 1);
        merged.add(new RoomModel(RoomModel.FREE_ROOM_ID, "自由区域", "🧭"));
        merged.addAll(rooms);
        return merged;
    }

    private List<ContainerTypeModel> parseContainerTypes(String json) {
        if (json == null || json.isBlank()) {
            return ContainerTypeModel.DEFAULT_TYPES;
        }
        try {
            List<ContainerTypeModel> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return (parsed != null && !parsed.isEmpty()) ? parsed : ContainerTypeModel.DEFAULT_TYPES;
        } catch (Exception ignored) {
            return ContainerTypeModel.DEFAULT_TYPES;
        }
    }

    private List<RoomModel> parseRooms(String json) {
        try {
            List<RoomModel> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return parsed != null ? parsed : RoomModel.DEFAULT_ROOMS;
        } catch (Exception ignored) {
            return RoomModel.DEFAULT_ROOMS;
        }
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("JSON serialization failed", e);
        }
    }
}
