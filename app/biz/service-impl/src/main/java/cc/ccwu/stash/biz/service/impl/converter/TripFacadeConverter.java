package cc.ccwu.stash.biz.service.impl.converter;

import cc.ccwu.stash.common.service.facade.dto.TripDTO;
import cc.ccwu.stash.common.service.facade.dto.TripItemDTO;
import cc.ccwu.stash.common.service.facade.dto.TripTemplateDTO;
import cc.ccwu.stash.common.service.facade.dto.TripTemplateItemDTO;
import cc.ccwu.stash.core.model.TripItemModel;
import cc.ccwu.stash.core.model.TripModel;
import cc.ccwu.stash.core.model.TripTemplateItemModel;
import cc.ccwu.stash.core.model.TripTemplateModel;

import java.util.Collections;
import java.util.List;

public final class TripFacadeConverter {

    private TripFacadeConverter() {
    }

    public static List<TripTemplateItemModel> toTemplateItemModels(List<TripTemplateItemDTO> dtos) {
        if (dtos == null) {
            return null;
        }
        return dtos.stream().map(d -> new TripTemplateItemModel(
                d.getId(),
                d.getName(),
                d.getQty() != null ? d.getQty() : 1,
                d.getNote(),
                d.getTargetBoxId()
        )).toList();
    }

    public static List<TripTemplateItemDTO> toTemplateItemDTOs(List<TripTemplateItemModel> models) {
        if (models == null) {
            return Collections.emptyList();
        }
        return models.stream().map(m -> {
            TripTemplateItemDTO dto = new TripTemplateItemDTO();
            dto.setId(m.getId());
            dto.setName(m.getName());
            dto.setQty(m.getQty());
            dto.setNote(m.getNote());
            dto.setTargetBoxId(m.getTargetBoxId());
            return dto;
        }).toList();
    }

    public static TripTemplateDTO toTemplateDTO(TripTemplateModel model) {
        if (model == null) {
            return null;
        }
        TripTemplateDTO dto = new TripTemplateDTO();
        dto.setId(model.getId());
        dto.setName(model.getName());
        dto.setEmoji(model.getEmoji());
        dto.setBagBoxIds(model.getBagBoxIds());
        dto.setItems(toTemplateItemDTOs(model.getItems()));
        dto.setCreatedAt(model.getCreatedAt());
        dto.setUpdatedAt(model.getUpdatedAt());
        return dto;
    }

    public static TripItemDTO toTripItemDTO(TripItemModel model) {
        if (model == null) {
            return null;
        }
        TripItemDTO dto = new TripItemDTO();
        dto.setId(model.getId());
        dto.setName(model.getName());
        dto.setQty(model.getQty());
        dto.setNote(model.getNote());
        dto.setTargetBoxId(model.getTargetBoxId());
        dto.setOriginBoxId(model.getOriginBoxId());
        dto.setPackedQty(model.getPackedQty());
        dto.setSkipped(model.isSkipped());
        dto.setReturnStatus(model.getReturnStatus());
        dto.setSortOrder(model.getSortOrder());
        dto.setCreatedAt(model.getCreatedAt());
        dto.setUpdatedAt(model.getUpdatedAt());
        return dto;
    }

    public static TripDTO toTripDTO(TripModel model) {
        if (model == null) {
            return null;
        }
        TripDTO dto = new TripDTO();
        dto.setId(model.getId());
        dto.setTemplateId(model.getTemplateId());
        dto.setName(model.getName());
        dto.setEmoji(model.getEmoji());
        dto.setPhase(model.getPhase());
        dto.setBagBoxIds(model.getBagBoxIds());
        dto.setItems(model.getItems() != null
                ? model.getItems().stream().map(TripFacadeConverter::toTripItemDTO).toList()
                : Collections.emptyList());
        dto.setCreatedAt(model.getCreatedAt());
        dto.setUpdatedAt(model.getUpdatedAt());
        return dto;
    }
}
