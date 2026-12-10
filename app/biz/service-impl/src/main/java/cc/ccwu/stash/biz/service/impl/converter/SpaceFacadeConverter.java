package cc.ccwu.stash.biz.service.impl.converter;

import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceBundleDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceDetailDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import cc.ccwu.stash.common.service.facade.result.SpaceBundleResult;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ContainerTypeModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.RoomModel;
import cc.ccwu.stash.core.model.SpaceBundleModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;

import java.util.Collections;
import java.util.List;

public final class SpaceFacadeConverter {

    private SpaceFacadeConverter() {
    }

    public static List<RoomModel> toRoomModels(List<RoomDTO> dtos) {
        if (dtos == null) {
            return null;
        }
        return dtos.stream().map(d -> new RoomModel(d.getId(), d.getName(), d.getEmoji())).toList();
    }

    public static List<RoomDTO> toRoomDTOs(List<RoomModel> models) {
        if (models == null) {
            return Collections.emptyList();
        }
        return models.stream().map(m -> new RoomDTO(m.getId(), m.getName(), m.getEmoji())).toList();
    }

    public static List<ContainerTypeModel> toContainerTypeModels(List<ContainerTypeDTO> dtos) {
        if (dtos == null) {
            return null;
        }
        return dtos.stream().map(d -> new ContainerTypeModel(d.getId(), d.getLabel(), d.getEmoji())).toList();
    }

    public static List<ContainerTypeDTO> toContainerTypeDTOs(List<ContainerTypeModel> models) {
        if (models == null) {
            return Collections.emptyList();
        }
        return models.stream().map(m -> new ContainerTypeDTO(m.getId(), m.getLabel(), m.getEmoji())).toList();
    }

    public static BoxModel toBoxModel(String boxId, BoxDTO dto) {
        BoxModel model = new BoxModel();
        model.setId(boxId != null ? boxId : (dto != null ? dto.getId() : null));
        if (dto != null) {
            model.setCode(dto.getCode());
            model.setName(dto.getName());
            model.setContainerType(dto.getContainerType());
            model.setRoomId(dto.getRoomId());
            model.setStatus(dto.getStatus());
            model.setTags(dto.getTags());
            model.setNote(dto.getNote());
            model.setPhotoUrl(dto.getPhotoUrl());
            model.setCreatedAt(dto.getCreatedAt() != null ? dto.getCreatedAt() : 0L);
            model.setUpdatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt() : 0L);
        }
        return model;
    }

    public static List<BoxModel> toBoxModels(List<BoxDTO> dtos) {
        if (dtos == null) {
            return null;
        }
        return dtos.stream().map(dto -> toBoxModel(dto != null ? dto.getId() : null, dto)).toList();
    }

    public static BoxDTO toBoxDTO(BoxModel model) {
        BoxDTO dto = new BoxDTO();
        dto.setId(model.getId());
        dto.setCode(model.getCode());
        dto.setName(model.getName());
        dto.setContainerType(model.getContainerType());
        dto.setRoomId(model.getRoomId());
        dto.setStatus(model.getStatus());
        dto.setTags(model.getTags());
        dto.setNote(model.getNote());
        dto.setPhotoUrl(model.getPhotoUrl());
        dto.setCreatedAt(model.getCreatedAt());
        dto.setUpdatedAt(model.getUpdatedAt());
        return dto;
    }

    public static ItemModel toItemModel(String itemId, ItemDTO dto) {
        if (dto == null) {
            return null;
        }
        ItemModel model = new ItemModel();
        model.setId(itemId != null ? itemId : dto.getId());
        model.setBoxId(dto.getBoxId());
        model.setName(dto.getName());
        model.setQty(dto.getQty() != null ? dto.getQty() : 1);
        model.setNote(dto.getNote());
        model.setPhotoUrl(dto.getPhotoUrl());
        model.setUnpacked(Boolean.TRUE.equals(dto.getUnpacked()));
        model.setCreatedAt(dto.getCreatedAt() != null ? dto.getCreatedAt() : 0L);
        return model;
    }

    public static List<ItemModel> toItemModels(List<ItemDTO> dtos) {
        if (dtos == null) {
            return null;
        }
        return dtos.stream().map(dto -> toItemModel(dto != null ? dto.getId() : null, dto)).toList();
    }

    public static ItemDTO toItemDTO(ItemModel model) {
        ItemDTO dto = new ItemDTO();
        dto.setId(model.getId());
        dto.setBoxId(model.getBoxId());
        dto.setName(model.getName());
        dto.setQty(model.getQty());
        dto.setNote(model.getNote());
        dto.setPhotoUrl(model.getPhotoUrl());
        dto.setUnpacked(model.isUnpacked());
        dto.setCreatedAt(model.getCreatedAt());
        return dto;
    }

    public static SpaceSummaryDTO toSummaryDTO(SpaceSummaryModel model) {
        SpaceSummaryDTO dto = new SpaceSummaryDTO();
        dto.setId(model.getId());
        dto.setCode(model.getCode());
        dto.setName(model.getName());
        dto.setRole(model.getRole().getCode());
        dto.setOwnerUsername(model.getOwnerUsername());
        dto.setShareEnabled(model.isShareEnabled());
        dto.setSample(model.isSample());
        dto.setBoxCount(model.getBoxCount());
        dto.setItemCount(model.getItemCount());
        dto.setUpdatedAt(model.getUpdatedAt());
        return dto;
    }

    public static List<SpaceSummaryDTO> toSummaryDTOs(List<SpaceSummaryModel> models) {
        if (models == null) {
            return Collections.emptyList();
        }
        return models.stream().map(SpaceFacadeConverter::toSummaryDTO).toList();
    }

    public static SpaceDetailDTO toDetailDTO(SpaceBundleModel bundle) {
        SpaceModel space = bundle.getSpace();
        SpaceDetailDTO detail = new SpaceDetailDTO();
        detail.setId(space.getId());
        detail.setCode(space.getCode());
        detail.setName(space.getName());
        detail.setSample(space.isSample());
        detail.setShareEnabled(space.isShareEnabled());
        detail.setOwnerUsername(space.getOwnerUsername());
        detail.setHasOwner(space.hasOwner());
        detail.setOwner(space.isOwnedBy(bundle.getViewerUserId(), bundle.getMembership()));
        detail.setRole(space.resolveRole(bundle.getViewerUserId(), bundle.getMembership()).getCode());
        detail.setVersion(space.getVersion());
        detail.setUpdatedAt(space.getUpdatedAt());
        return detail;
    }

    public static SpaceBundleDTO toBundleDTO(SpaceBundleModel bundle) {
        SpaceBundleDTO dto = new SpaceBundleDTO();
        dto.setSpace(toDetailDTO(bundle));
        dto.setRooms(toRoomDTOs(bundle.getRooms()));
        dto.setContainerTypes(toContainerTypeDTOs(bundle.getContainerTypes()));
        dto.setBoxes(bundle.getBoxes().stream().map(SpaceFacadeConverter::toBoxDTO).toList());
        dto.setItems(bundle.getItems().stream().map(SpaceFacadeConverter::toItemDTO).toList());
        return dto;
    }

    public static SpaceBundleResult toBundleResult(SpaceBundleModel bundle, List<SpaceSummaryModel> spaces) {
        SpaceBundleResult result = new SpaceBundleResult();
        result.setSpace(toDetailDTO(bundle));
        result.setRooms(toRoomDTOs(bundle.getRooms()));
        result.setContainerTypes(toContainerTypeDTOs(bundle.getContainerTypes()));
        result.setBoxes(bundle.getBoxes().stream().map(SpaceFacadeConverter::toBoxDTO).toList());
        result.setItems(bundle.getItems().stream().map(SpaceFacadeConverter::toItemDTO).toList());
        if (spaces != null) {
            result.setSpaces(toSummaryDTOs(spaces));
        }
        return result;
    }
}
