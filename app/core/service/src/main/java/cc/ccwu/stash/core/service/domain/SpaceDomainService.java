package cc.ccwu.stash.core.service.domain;

import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import cc.ccwu.stash.common.util.text.ShareCodeGenerator;
import cc.ccwu.stash.common.util.text.TextNormalizer;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ContainerTypeModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.RoomModel;
import cc.ccwu.stash.core.model.SpaceBundleModel;
import cc.ccwu.stash.core.model.SpaceMemberModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;
import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;
import cc.ccwu.stash.core.service.repository.SpaceRepository;
import cc.ccwu.stash.core.service.repository.TripRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 核心领域服务：只面向 Domain Model（BO）与 Repository，不感知 HTTP/DTO/DO。
 */
@Service
public class SpaceDomainService {

    private static final Pattern BOX_CODE_NUMBER = Pattern.compile("(\\d+)");

    private final SpaceRepository spaceRepository;
    private final TripRepository tripRepository;

    public SpaceDomainService(SpaceRepository spaceRepository, TripRepository tripRepository) {
        this.spaceRepository = spaceRepository;
        this.tripRepository = tripRepository;
    }

    public List<SpaceSummaryModel> listUserSpaces(String userId) {
        return spaceRepository.findSummariesByUserId(userId);
    }

    public SpaceModel findByRawCode(String rawCode) {
        String code = ShareCodeGenerator.normalizeAndValidate(rawCode);
        return code == null ? null : spaceRepository.findByCode(code);
    }

    public SpaceMemberModel findMembership(String userId, String spaceId) {
        return spaceRepository.findMembership(userId, spaceId);
    }

    public SpaceAccessContext requireAccessibleSpace(String rawCode, String userId) {
        SpaceModel space = findByRawCode(rawCode);
        if (space == null) {
            throw new BizException(ErrorCodeEnum.NOT_FOUND, "同步码对应的收纳空间不存在");
        }
        SpaceMemberModel membership = userId != null ? spaceRepository.findMembership(userId, space.getId()) : null;
        if (!space.canAccess(userId, membership)) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "该空间已关闭对外共享，请登录对应账号后访问");
        }
        return new SpaceAccessContext(space, membership);
    }

    public void addMemberIfAbsent(String userId, String spaceId, SpaceRoleEnum role, long now) {
        SpaceMemberModel member = new SpaceMemberModel();
        member.setUserId(userId);
        member.setSpaceId(spaceId);
        member.setRole(role);
        member.setJoinedAt(now);
        spaceRepository.saveMembershipIfAbsent(member);
    }

    public void claimOwnership(String spaceId, String userId, long now) {
        spaceRepository.updateOwner(spaceId, userId, now);
        addMemberIfAbsent(userId, spaceId, SpaceRoleEnum.OWNER, now);
    }

    @Transactional
    public SpaceModel createSpace(String name,
                                  List<RoomModel> rooms,
                                  List<ContainerTypeModel> containerTypes,
                                  List<BoxModel> boxes,
                                  List<ItemModel> items,
                                  boolean isSample,
                                  String ownerUserId,
                                  long now) {
        String spaceId = UUID.randomUUID().toString();
        String shareCode = allocateUniqueShareCode();
        String spaceName = TextNormalizer.truncate(
                TextNormalizer.isBlank(name) ? "Stash" : name.trim(), 32
        );
        if (spaceName.isEmpty()) {
            spaceName = "Stash";
        }
        List<RoomModel> finalRooms = (rooms != null && !rooms.isEmpty()) ? rooms : RoomModel.DEFAULT_ROOMS;
        List<ContainerTypeModel> finalTypes = (containerTypes != null && !containerTypes.isEmpty())
                ? containerTypes
                : ContainerTypeModel.DEFAULT_TYPES;

        SpaceModel space = new SpaceModel();
        space.setId(spaceId);
        space.setCode(shareCode);
        space.setName(spaceName);
        space.setRooms(finalRooms);
        space.setContainerTypes(finalTypes);
        space.setSample(isSample);
        space.setOwnerUserId(ownerUserId);
        space.setShareEnabled(true);
        space.setVersion(0L);
        space.setCreatedAt(now);
        space.setUpdatedAt(now);
        spaceRepository.createSpace(space);

        if (!TextNormalizer.isBlank(ownerUserId)) {
            addMemberIfAbsent(ownerUserId, spaceId, SpaceRoleEnum.OWNER, now);
        }
        if (boxes != null && !boxes.isEmpty()) {
            insertBoxesAndItems(spaceId, boxes, items, now);
        }
        ensureCarryBox(spaceId, spaceRepository.findBoxesBySpaceId(spaceId), now);
        return spaceRepository.findByCode(shareCode);
    }

    public SpaceBundleModel loadBundle(SpaceModel space, String viewerUserId, SpaceMemberModel membership) {
        SpaceBundleModel bundle = new SpaceBundleModel();
        bundle.setSpace(space);
        bundle.setViewerUserId(viewerUserId);
        bundle.setMembership(membership);
        bundle.setRooms(space.getRooms() != null && !space.getRooms().isEmpty() ? space.getRooms() : RoomModel.DEFAULT_ROOMS);
        bundle.setContainerTypes(space.getContainerTypes() != null && !space.getContainerTypes().isEmpty()
                ? space.getContainerTypes()
                : ContainerTypeModel.DEFAULT_TYPES);
        List<BoxModel> boxes = ensureCarryBox(space.getId(), spaceRepository.findBoxesBySpaceId(space.getId()), System.currentTimeMillis());
        bundle.setBoxes(boxes);
        bundle.setItems(spaceRepository.findItemsBySpaceId(space.getId()));
        return bundle;
    }

    @Transactional
    public SpaceModel replaceState(SpaceModel space,
                                   List<RoomModel> rooms,
                                   List<ContainerTypeModel> containerTypes,
                                   List<BoxModel> boxes,
                                   List<ItemModel> items,
                                   boolean isSample,
                                   Long expectedVersion,
                                   long now) {
        List<RoomModel> finalRooms = (rooms != null && !rooms.isEmpty()) ? rooms : RoomModel.DEFAULT_ROOMS;
        List<ContainerTypeModel> finalTypes = (containerTypes != null && !containerTypes.isEmpty())
                ? containerTypes
                : (space.getContainerTypes() != null && !space.getContainerTypes().isEmpty()
                    ? space.getContainerTypes()
                    : ContainerTypeModel.DEFAULT_TYPES);
        boolean updated = spaceRepository.updateStateWithVersion(
                space.getId(), finalRooms, finalTypes, isSample, now, expectedVersion
        );
        if (!updated) {
            throw new BizException(ErrorCodeEnum.VERSION_CONFLICT);
        }
        spaceRepository.deleteItemsBySpaceId(space.getId());
        spaceRepository.deleteBoxesBySpaceId(space.getId());
        insertBoxesAndItems(space.getId(), boxes, items, now);
        ensureCarryBox(space.getId(), spaceRepository.findBoxesBySpaceId(space.getId()), now);
        return spaceRepository.findByCode(space.getCode());
    }

    private List<BoxModel> ensureCarryBox(String spaceId, List<BoxModel> existingBoxes, long now) {
        if (existingBoxes != null) {
            for (BoxModel b : existingBoxes) {
                if (b != null && b.isCarryBox()) {
                    return existingBoxes;
                }
            }
        }
        BoxModel carry = new BoxModel();
        carry.setId(BoxModel.carryBoxIdForSpace(spaceId));
        carry.setSpaceId(spaceId);
        carry.setCode(BoxModel.CARRY_BOX_CODE);
        carry.setName("");
        carry.setContainerType(BoxModel.CARRY_CONTAINER_TYPE);
        carry.setRoomId(RoomModel.FREE_ROOM_ID);
        carry.setStatus("active");
        carry.setTags(Collections.emptyList());
        carry.setNote("");
        carry.setPhotoUrl("");
        carry.setCreatedAt(now);
        carry.setUpdatedAt(now);
        try {
            spaceRepository.insertBox(carry);
        } catch (RuntimeException ignored) {
            return spaceRepository.findBoxesBySpaceId(spaceId);
        }
        List<BoxModel> merged = new ArrayList<>((existingBoxes != null ? existingBoxes.size() : 0) + 1);
        merged.add(carry);
        if (existingBoxes != null) {
            merged.addAll(existingBoxes);
        }
        return merged;
    }

    @Transactional
    public String upsertBoxWithInitialItems(String spaceId, BoxModel box, List<ItemModel> initialItems, long now) {
        BoxModel existing = spaceRepository.findBoxById(box.getId());
        String assignedCode;
        if (existing == null) {
            assignedCode = allocateNextBoxCode(spaceId);
            box.setCode(assignedCode);
            BoxModel normalized = normalizeBox(spaceId, box, now);
            spaceRepository.insertBox(normalized);
        } else if (spaceId.equals(existing.getSpaceId())) {
            if (existing.isCarryBox()) {
                assignedCode = BoxModel.CARRY_BOX_CODE;
                box.setCode(assignedCode);
                box.setContainerType(BoxModel.CARRY_CONTAINER_TYPE);
                box.setRoomId(RoomModel.FREE_ROOM_ID);
            } else {
                assignedCode = existing.getCode();
                box.setCode(assignedCode);
            }
            BoxModel normalized = normalizeBox(spaceId, box, now);
            spaceRepository.updateBox(normalized);
        } else {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "容器不属于当前空间");
        }

        if (initialItems != null) {
            for (ItemModel item : initialItems) {
                if (item == null || TextNormalizer.isBlank(item.getId()) || TextNormalizer.isBlank(item.getName())) {
                    continue;
                }
                item.setBoxId(box.getId());
                upsertItemChecked(spaceId, item, now);
            }
        }
        spaceRepository.touchSpace(spaceId, true, now);
        return assignedCode;
    }

    public String allocateNextBoxCode(String spaceId) {
        List<BoxModel> existingBoxes = spaceRepository.findBoxesBySpaceId(spaceId);
        int maxNum = 0;
        for (BoxModel existing : existingBoxes) {
            if (existing == null || existing.getCode() == null) {
                continue;
            }
            Matcher m = BOX_CODE_NUMBER.matcher(existing.getCode());
            if (m.find()) {
                try {
                    int n = Integer.parseInt(m.group(1));
                    if (n > maxNum) {
                        maxNum = n;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return String.format("%02d", maxNum + 1);
    }

    @Transactional
    public void deleteBox(String spaceId, String boxId, long now) {
        BoxModel existing = spaceRepository.findBoxById(boxId);
        if (existing != null && spaceId.equals(existing.getSpaceId()) && existing.isCarryBox()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "内置随身收纳位不可删除");
        }
        spaceRepository.deleteItemsBySpaceAndBoxId(spaceId, boxId);
        spaceRepository.deleteBoxBySpaceAndId(spaceId, boxId);
        spaceRepository.touchSpace(spaceId, false, now);
    }

    @Transactional
    public void deleteSpace(String spaceId) {
        tripRepository.deleteBySpaceId(spaceId, System.currentTimeMillis());
        spaceRepository.deleteItemsBySpaceId(spaceId);
        spaceRepository.deleteBoxesBySpaceId(spaceId);
        spaceRepository.deleteMembershipsBySpaceId(spaceId);
        spaceRepository.deleteSpaceById(spaceId);
    }

    @Transactional
    public BatchUpsertOutcome batchUpsertItems(String spaceId, List<ItemModel> items, long now) {
        Set<String> touchedBoxes = new HashSet<>();
        Map<String, ItemModel> affectedItems = new LinkedHashMap<>();
        boolean anyMerged = false;
        if (items != null) {
            for (ItemModel item : items) {
                if (item == null || TextNormalizer.isBlank(item.getId())
                        || TextNormalizer.isBlank(item.getBoxId())
                        || TextNormalizer.isBlank(item.getName())) {
                    continue;
                }
                ItemUpsertOutcome outcome = upsertItemChecked(spaceId, item, now);
                affectedItems.put(outcome.item().getId(), outcome.item());
                anyMerged |= outcome.merged();
                touchedBoxes.add(item.getBoxId());
                if (outcome.previousBoxId() != null) {
                    touchedBoxes.add(outcome.previousBoxId());
                }
            }
        }
        for (String boxId : touchedBoxes) {
            spaceRepository.touchBox(spaceId, boxId, now);
        }
        spaceRepository.touchSpace(spaceId, true, now);
        return new BatchUpsertOutcome(List.copyOf(affectedItems.values()), anyMerged);
    }

    @Transactional
    public ItemUpsertOutcome upsertItem(String spaceId, ItemModel item, long now) {
        if (item == null || TextNormalizer.isBlank(item.getBoxId()) || TextNormalizer.isBlank(item.getName())) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "物品缺少 boxId 或 name");
        }
        ItemUpsertOutcome outcome = upsertItemChecked(spaceId, item, now);
        spaceRepository.touchBox(spaceId, item.getBoxId(), now);
        if (outcome.previousBoxId() != null && !outcome.previousBoxId().equals(item.getBoxId())) {
            spaceRepository.touchBox(spaceId, outcome.previousBoxId(), now);
        }
        spaceRepository.touchSpace(spaceId, true, now);
        return outcome;
    }

    @Transactional
    public ItemMoveOutcome moveItem(String spaceId,
                                    String itemId,
                                    String targetBoxId,
                                    Integer requestedQty,
                                    String newItemId,
                                    long now) {
        if (TextNormalizer.isBlank(itemId) || TextNormalizer.isBlank(targetBoxId)) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "缺少物品或目标收纳位");
        }
        ItemModel source = spaceRepository.findItemById(itemId);
        if (source == null || !spaceId.equals(source.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.NOT_FOUND, "物品不存在");
        }
        BoxModel targetBox = spaceRepository.findBoxById(targetBoxId);
        if (targetBox == null || !spaceId.equals(targetBox.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "目标容器不存在或不属于当前空间");
        }
        String oldBoxId = source.getBoxId();
        if (targetBoxId.equals(oldBoxId)) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "目标收纳位与当前相同");
        }

        int currentQty = Math.max(1, source.getQty());
        int moveQty = (requestedQty == null) ? currentQty : requestedQty;
        if (moveQty < 1 || moveQty > currentQty) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "移动数量需在 1 到 " + currentQty + " 之间");
        }

        boolean isFullMove = (moveQty == currentQty);
        ItemModel duplicate = findMatchingItemInBox(spaceId, targetBoxId, source.getName(), source.getNote(), source.getId());

        ItemModel sourceResult = null;
        ItemModel targetResult;
        String deletedItemId = null;
        boolean merged;
        boolean split = !isFullMove;

        if (isFullMove) {
            if (duplicate != null) {
                duplicate.setQty(Math.min(9999, duplicate.getQty() + moveQty));
                if (TextNormalizer.isBlank(duplicate.getPhotoUrl()) && !TextNormalizer.isBlank(source.getPhotoUrl())) {
                    duplicate.setPhotoUrl(source.getPhotoUrl());
                }
                spaceRepository.updateItem(duplicate);
                spaceRepository.deleteItemBySpaceAndId(spaceId, source.getId());
                targetResult = duplicate;
                deletedItemId = source.getId();
                merged = true;
            } else {
                source.setBoxId(targetBoxId);
                spaceRepository.updateItem(source);
                targetResult = source;
                merged = false;
            }
        } else {
            source.setQty(currentQty - moveQty);
            spaceRepository.updateItem(source);
            sourceResult = source;

            if (duplicate != null) {
                duplicate.setQty(Math.min(9999, duplicate.getQty() + moveQty));
                if (TextNormalizer.isBlank(duplicate.getPhotoUrl()) && !TextNormalizer.isBlank(source.getPhotoUrl())) {
                    duplicate.setPhotoUrl(source.getPhotoUrl());
                }
                spaceRepository.updateItem(duplicate);
                targetResult = duplicate;
                merged = true;
            } else {
                String assignedId = (!TextNormalizer.isBlank(newItemId) && spaceRepository.findItemById(newItemId.trim()) == null)
                        ? TextNormalizer.truncate(newItemId.trim(), 64)
                        : "item_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
                ItemModel created = new ItemModel();
                created.setId(assignedId);
                created.setSpaceId(spaceId);
                created.setBoxId(targetBoxId);
                created.setName(TextNormalizer.trimOrEmpty(source.getName()));
                created.setQty(moveQty);
                created.setNote(TextNormalizer.trimOrEmpty(source.getNote()));
                created.setPhotoUrl(sanitizePhotoUrl(source.getPhotoUrl()));
                created.setUnpacked(false);
                created.setCreatedAt(now);
                spaceRepository.insertItem(created);
                targetResult = created;
                merged = false;
            }
        }

        spaceRepository.touchBox(spaceId, oldBoxId, now);
        spaceRepository.touchBox(spaceId, targetBoxId, now);
        spaceRepository.touchSpace(spaceId, true, now);
        return new ItemMoveOutcome(merged, split, moveQty, sourceResult, targetResult, deletedItemId, oldBoxId);
    }

    @Transactional
    public void deleteItem(String spaceId, String itemId, long now) {
        spaceRepository.deleteItemBySpaceAndId(spaceId, itemId);
        spaceRepository.touchSpace(spaceId, false, now);
    }

    public String allocateUniqueShareCode() {
        for (int attempt = 0; attempt < 8; attempt++) {
            String candidate = ShareCodeGenerator.generate(6);
            if (!spaceRepository.existsByCode(candidate)) {
                return candidate;
            }
        }
        return ShareCodeGenerator.generate(8);
    }

    private void insertBoxesAndItems(String spaceId, List<BoxModel> boxes, List<ItemModel> items, long now) {
        Set<String> validBoxIds = new HashSet<>();
        if (boxes != null) {
            for (BoxModel box : boxes) {
                if (box == null || TextNormalizer.isBlank(box.getId())) {
                    continue;
                }
                BoxModel normalized = normalizeBox(spaceId, box, now);
                validBoxIds.add(normalized.getId());
                spaceRepository.insertBox(normalized);
            }
        }
        if (items != null) {
            for (ItemModel item : items) {
                if (item == null || TextNormalizer.isBlank(item.getId())
                        || item.getBoxId() == null || !validBoxIds.contains(item.getBoxId())
                        || TextNormalizer.isBlank(item.getName())) {
                    continue;
                }
                spaceRepository.insertItem(normalizeItem(spaceId, item, now));
            }
        }
    }

    private ItemUpsertOutcome upsertItemChecked(String spaceId, ItemModel item, long now) {
        BoxModel targetBox = spaceRepository.findBoxById(item.getBoxId());
        if (targetBox == null || !spaceId.equals(targetBox.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "目标容器不存在或不属于当前空间");
        }
        ItemModel normalized = normalizeItem(spaceId, item, now);
        ItemModel existing = spaceRepository.findItemById(normalized.getId());
        if (existing != null && !spaceId.equals(existing.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "物品不属于当前空间");
        }
        String previousBoxId = existing != null ? existing.getBoxId() : null;

        ItemModel duplicate = findMatchingItemInBox(
                spaceId, normalized.getBoxId(), normalized.getName(), normalized.getNote(), normalized.getId()
        );
        if (duplicate != null) {
            duplicate.setQty(Math.min(9999, duplicate.getQty() + normalized.getQty()));
            if (TextNormalizer.isBlank(duplicate.getPhotoUrl()) && !TextNormalizer.isBlank(normalized.getPhotoUrl())) {
                duplicate.setPhotoUrl(normalized.getPhotoUrl());
            }
            spaceRepository.updateItem(duplicate);
            String deletedItemId = null;
            if (existing != null) {
                spaceRepository.deleteItemBySpaceAndId(spaceId, existing.getId());
                deletedItemId = existing.getId();
            }
            return new ItemUpsertOutcome(duplicate, true, deletedItemId, previousBoxId);
        }

        if (existing == null) {
            spaceRepository.insertItem(normalized);
        } else {
            spaceRepository.updateItem(normalized);
        }
        return new ItemUpsertOutcome(normalized, false, null, previousBoxId);
    }

    private ItemModel findMatchingItemInBox(String spaceId, String boxId, String name, String note, String excludeItemId) {
        String keyName = TextNormalizer.trimOrEmpty(name);
        String keyNote = TextNormalizer.trimOrEmpty(note);
        List<ItemModel> boxItems = spaceRepository.findItemsBySpaceAndBoxId(spaceId, boxId);
        for (ItemModel candidate : boxItems) {
            if (candidate == null) {
                continue;
            }
            if (excludeItemId != null && excludeItemId.equals(candidate.getId())) {
                continue;
            }
            if (keyName.equals(TextNormalizer.trimOrEmpty(candidate.getName()))
                    && keyNote.equals(TextNormalizer.trimOrEmpty(candidate.getNote()))) {
                return candidate;
            }
        }
        return null;
    }

    private BoxModel normalizeBox(String spaceId, BoxModel raw, long now) {
        BoxModel box = new BoxModel();
        box.setId(raw.getId());
        box.setSpaceId(spaceId);
        box.setCode(TextNormalizer.truncate(TextNormalizer.isBlank(raw.getCode()) ? "01" : raw.getCode(), 24));
        box.setName(TextNormalizer.truncate(raw.getName() != null ? raw.getName() : "", 64));
        box.setContainerType(TextNormalizer.truncate(TextNormalizer.isBlank(raw.getContainerType()) ? "box" : raw.getContainerType(), 24));
        box.setRoomId(raw.getRoomId() != null ? raw.getRoomId() : "");
        box.setStatus(TextNormalizer.isBlank(raw.getStatus()) ? "active" : raw.getStatus());
        box.setTags(raw.getTags() != null ? raw.getTags() : Collections.emptyList());
        box.setNote(TextNormalizer.truncate(raw.getNote() != null ? raw.getNote() : "", 200));
        box.setPhotoUrl(sanitizePhotoUrl(raw.getPhotoUrl()));
        box.setCreatedAt(raw.getCreatedAt() > 0 ? raw.getCreatedAt() : now);
        box.setUpdatedAt(raw.getUpdatedAt() > 0 ? raw.getUpdatedAt() : now);
        return box;
    }

    private ItemModel normalizeItem(String spaceId, ItemModel raw, long now) {
        ItemModel item = new ItemModel();
        item.setId(raw.getId());
        item.setSpaceId(spaceId);
        item.setBoxId(raw.getBoxId());
        item.setName(TextNormalizer.truncate(TextNormalizer.trimOrEmpty(raw.getName()), 120));
        item.setQty(Math.max(1, Math.min(9999, raw.getQty() > 0 ? raw.getQty() : 1)));
        item.setNote(TextNormalizer.truncate(TextNormalizer.trimOrEmpty(raw.getNote()), 200));
        item.setPhotoUrl(sanitizePhotoUrl(raw.getPhotoUrl()));
        item.setUnpacked(raw.isUnpacked());
        item.setCreatedAt(raw.getCreatedAt() > 0 ? raw.getCreatedAt() : now);
        return item;
    }

    private String sanitizePhotoUrl(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return "";
        }
        if (trimmed.startsWith("api/media/") || trimmed.startsWith("/api/media/")
                || trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
            return TextNormalizer.truncate(trimmed, 255);
        }
        return "";
    }

    public record SpaceAccessContext(SpaceModel space, SpaceMemberModel membership) {
    }

    public record ItemUpsertOutcome(ItemModel item, boolean merged, String deletedItemId, String previousBoxId) {
    }

    public record BatchUpsertOutcome(List<ItemModel> items, boolean merged) {
    }

    public record ItemMoveOutcome(boolean merged,
                                  boolean split,
                                  int movedQty,
                                  ItemModel sourceItem,
                                  ItemModel targetItem,
                                  String deletedItemId,
                                  String fromBoxId) {
    }
}
