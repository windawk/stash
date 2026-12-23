package cc.ccwu.stash.core.service.converter;

import cc.ccwu.stash.common.dal.dataobject.TripDO;
import cc.ccwu.stash.common.dal.dataobject.TripItemDO;
import cc.ccwu.stash.common.dal.dataobject.TripTemplateDO;
import cc.ccwu.stash.core.model.TripItemModel;
import cc.ccwu.stash.core.model.TripModel;
import cc.ccwu.stash.core.model.TripTemplateItemModel;
import cc.ccwu.stash.core.model.TripTemplateModel;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

@Component
public class TripDalConverter {

    private final ObjectMapper objectMapper;

    public TripDalConverter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public TripTemplateModel toModel(TripTemplateDO row) {
        if (row == null) {
            return null;
        }
        TripTemplateModel model = new TripTemplateModel();
        model.setId(row.getTemplateId());
        model.setSpaceId(row.getSpaceId());
        model.setName(row.getName());
        model.setEmoji(row.getEmoji() != null && !row.getEmoji().isBlank() ? row.getEmoji() : "🧳");
        model.setBagBoxIds(parseStringList(row.getBagBoxIdsJson()));
        model.setItems(parseTemplateItems(row.getItemsJson()));
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public TripTemplateDO toDO(TripTemplateModel model) {
        if (model == null) {
            return null;
        }
        TripTemplateDO row = new TripTemplateDO();
        row.setTemplateId(model.getId());
        row.setSpaceId(model.getSpaceId());
        row.setName(model.getName());
        row.setEmoji(model.getEmoji() != null && !model.getEmoji().isBlank() ? model.getEmoji() : "🧳");
        row.setBagBoxIdsJson(toJson(model.getBagBoxIds() != null ? model.getBagBoxIds() : Collections.emptyList()));
        row.setItemsJson(toJson(model.getItems() != null ? model.getItems() : Collections.emptyList()));
        row.setGmtCreate(UserDalConverter.toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(UserDalConverter.toUtcDateTime(model.getUpdatedAt()));
        return row;
    }

    public TripModel toModel(TripDO row) {
        if (row == null) {
            return null;
        }
        TripModel model = new TripModel();
        model.setId(row.getTripId());
        model.setSpaceId(row.getSpaceId());
        model.setTemplateId(row.getTemplateId() != null ? row.getTemplateId() : "");
        model.setName(row.getName());
        model.setEmoji(row.getEmoji() != null && !row.getEmoji().isBlank() ? row.getEmoji() : "🧳");
        model.setPhase(row.getPhase() != null ? row.getPhase() : TripModel.PHASE_PACKING);
        model.setBagBoxIds(parseStringList(row.getBagBoxIdsJson()));
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public TripDO toDO(TripModel model) {
        if (model == null) {
            return null;
        }
        TripDO row = new TripDO();
        row.setTripId(model.getId());
        row.setSpaceId(model.getSpaceId());
        row.setTemplateId(model.getTemplateId() != null ? model.getTemplateId() : "");
        row.setName(model.getName());
        row.setEmoji(model.getEmoji() != null && !model.getEmoji().isBlank() ? model.getEmoji() : "🧳");
        row.setPhase(model.getPhase() != null ? model.getPhase() : TripModel.PHASE_PACKING);
        row.setBagBoxIdsJson(toJson(model.getBagBoxIds() != null ? model.getBagBoxIds() : Collections.emptyList()));
        row.setGmtCreate(UserDalConverter.toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(UserDalConverter.toUtcDateTime(model.getUpdatedAt()));
        return row;
    }

    public TripItemModel toModel(TripItemDO row) {
        if (row == null) {
            return null;
        }
        TripItemModel model = new TripItemModel();
        model.setId(row.getTripItemId());
        model.setTripId(row.getTripId());
        model.setSpaceId(row.getSpaceId());
        model.setName(row.getName());
        model.setQty(Math.max(1, row.getQty()));
        model.setNote(row.getNote() != null ? row.getNote() : "");
        model.setTargetBoxId(row.getTargetBoxId() != null ? row.getTargetBoxId() : "");
        model.setOriginBoxId(row.getOriginBoxId() != null ? row.getOriginBoxId() : "");
        model.setPackedQty(Math.max(0, row.getPackedQty()));
        model.setSkipped(row.getIsSkipped() != 0);
        model.setReturnStatus(row.getReturnStatus() != null ? row.getReturnStatus() : TripItemModel.RETURN_PENDING);
        model.setSortOrder(row.getSortOrder());
        model.setCreatedAt(UserDalConverter.toEpochMillis(row.getGmtCreate()));
        model.setUpdatedAt(UserDalConverter.toEpochMillis(row.getGmtModified()));
        return model;
    }

    public TripItemDO toDO(TripItemModel model) {
        if (model == null) {
            return null;
        }
        TripItemDO row = new TripItemDO();
        row.setTripItemId(model.getId());
        row.setTripId(model.getTripId());
        row.setSpaceId(model.getSpaceId());
        row.setName(model.getName());
        row.setQty(Math.max(1, model.getQty()));
        row.setNote(model.getNote() != null ? model.getNote() : "");
        row.setTargetBoxId(model.getTargetBoxId() != null ? model.getTargetBoxId() : "");
        row.setOriginBoxId(model.getOriginBoxId() != null ? model.getOriginBoxId() : "");
        row.setPackedQty(Math.max(0, model.getPackedQty()));
        row.setIsSkipped(model.isSkipped() ? 1 : 0);
        row.setReturnStatus(model.getReturnStatus() != null ? model.getReturnStatus() : TripItemModel.RETURN_PENDING);
        row.setSortOrder(model.getSortOrder());
        row.setGmtCreate(UserDalConverter.toUtcDateTime(model.getCreatedAt()));
        row.setGmtModified(UserDalConverter.toUtcDateTime(model.getUpdatedAt()));
        return row;
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            List<String> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return parsed != null ? parsed : Collections.emptyList();
        } catch (Exception ignored) {
            return Collections.emptyList();
        }
    }

    private List<TripTemplateItemModel> parseTemplateItems(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            List<TripTemplateItemModel> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return parsed != null ? parsed : Collections.emptyList();
        } catch (Exception ignored) {
            return Collections.emptyList();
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
