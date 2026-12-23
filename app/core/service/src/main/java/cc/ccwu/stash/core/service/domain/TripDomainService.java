package cc.ccwu.stash.core.service.domain;

import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import cc.ccwu.stash.common.util.text.TextNormalizer;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.TripItemModel;
import cc.ccwu.stash.core.model.TripModel;
import cc.ccwu.stash.core.model.TripTemplateItemModel;
import cc.ccwu.stash.core.model.TripTemplateModel;
import cc.ccwu.stash.core.service.repository.SpaceRepository;
import cc.ccwu.stash.core.service.repository.TripRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * 出行模式核心领域服务：管理出行模板、进行中出行清单、以及与真实收纳库存的联动（装入、撤回、消耗扣减、回家一键归位）。
 */
@Service
public class TripDomainService {

    private final TripRepository tripRepository;
    private final SpaceRepository spaceRepository;
    private final SpaceDomainService spaceDomainService;

    public TripDomainService(TripRepository tripRepository,
                             SpaceRepository spaceRepository,
                             SpaceDomainService spaceDomainService) {
        this.tripRepository = tripRepository;
        this.spaceRepository = spaceRepository;
        this.spaceDomainService = spaceDomainService;
    }

    public TripWorkspaceOutcome loadWorkspace(String spaceId) {
        List<TripTemplateModel> templates = tripRepository.findTemplatesBySpaceId(spaceId);
        List<TripModel> allTrips = tripRepository.findTripsBySpaceId(spaceId);

        TripModel activeTrip = null;
        List<TripModel> recentTrips = new ArrayList<>();
        for (TripModel trip : allTrips) {
            if (trip.isActive() && activeTrip == null) {
                trip.setItems(tripRepository.findItemsByTripId(trip.getId()));
                activeTrip = trip;
            } else if (TripModel.PHASE_COMPLETED.equals(trip.getPhase()) && recentTrips.size() < 10) {
                trip.setItems(tripRepository.findItemsByTripId(trip.getId()));
                recentTrips.add(trip);
            }
        }
        return new TripWorkspaceOutcome(templates, activeTrip, recentTrips);
    }

    @Transactional
    public TripTemplateModel upsertTemplate(String spaceId,
                                            String rawTemplateId,
                                            String rawName,
                                            String rawEmoji,
                                            List<String> rawBagBoxIds,
                                            List<TripTemplateItemModel> rawItems,
                                            long now) {
        String name = TextNormalizer.truncate(TextNormalizer.trimOrEmpty(rawName), 32);
        if (name.isEmpty()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "模板名称不能为空");
        }
        String emoji = TextNormalizer.truncate(
                TextNormalizer.isBlank(rawEmoji) ? "🧳" : rawEmoji.trim(), 16
        );

        Set<String> validSpaceBoxIds = loadValidSpaceBoxIds(spaceId);
        List<String> bagBoxIds = filterValidBoxIds(rawBagBoxIds, validSpaceBoxIds);
        List<TripTemplateItemModel> items = normalizeTemplateItems(rawItems, validSpaceBoxIds);

        String templateId = TextNormalizer.isBlank(rawTemplateId)
                ? "tpl_" + shortUuid()
                : TextNormalizer.truncate(rawTemplateId.trim(), 64);

        TripTemplateModel existing = tripRepository.findTemplateById(templateId);
        if (existing != null && !spaceId.equals(existing.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "模板不属于当前空间");
        }

        TripTemplateModel model = new TripTemplateModel();
        model.setId(templateId);
        model.setSpaceId(spaceId);
        model.setName(name);
        model.setEmoji(emoji);
        model.setBagBoxIds(bagBoxIds);
        model.setItems(items);
        model.setCreatedAt(existing != null ? existing.getCreatedAt() : now);
        model.setUpdatedAt(now);

        if (existing == null) {
            tripRepository.insertTemplate(model);
        } else {
            tripRepository.updateTemplate(model);
        }
        return model;
    }

    @Transactional
    public void deleteTemplate(String spaceId, String templateId, long now) {
        TripTemplateModel existing = tripRepository.findTemplateById(templateId);
        if (existing == null) {
            return;
        }
        if (!spaceId.equals(existing.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "模板不属于当前空间");
        }
        tripRepository.deleteTemplateBySpaceAndId(spaceId, templateId, now);
    }

    @Transactional
    public TripModel createTrip(String spaceId,
                                String templateId,
                                String rawName,
                                String rawEmoji,
                                List<String> rawBagBoxIds,
                                List<TripTemplateItemModel> rawItems,
                                long now) {
        for (TripModel existing : tripRepository.findTripsBySpaceId(spaceId)) {
            if (existing.isActive()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "当前已有进行中的出行，请先结束或删除");
            }
        }

        TripTemplateModel template = null;
        if (!TextNormalizer.isBlank(templateId)) {
            template = tripRepository.findTemplateById(templateId.trim());
            if (template == null || !spaceId.equals(template.getSpaceId())) {
                throw new BizException(ErrorCodeEnum.NOT_FOUND, "出行模板不存在");
            }
        }

        String name = TextNormalizer.truncate(
                !TextNormalizer.isBlank(rawName)
                        ? rawName.trim()
                        : (template != null ? template.getName() : "本次出行"),
                32
        );
        String emoji = TextNormalizer.truncate(
                !TextNormalizer.isBlank(rawEmoji)
                        ? rawEmoji.trim()
                        : (template != null ? template.getEmoji() : "🧳"),
                16
        );

        Set<String> validSpaceBoxIds = loadValidSpaceBoxIds(spaceId);
        List<String> requestedBags = (rawBagBoxIds != null && !rawBagBoxIds.isEmpty())
                ? rawBagBoxIds
                : (template != null ? template.getBagBoxIds() : Collections.emptyList());
        List<String> bagBoxIds = filterValidBoxIds(requestedBags, validSpaceBoxIds);
        if (bagBoxIds.isEmpty()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "请至少选择 1 个随行收纳位");
        }
        Set<String> bagBoxSet = new HashSet<>(bagBoxIds);

        List<TripTemplateItemModel> sourceItems = (rawItems != null)
                ? rawItems
                : (template != null ? template.getItems() : Collections.emptyList());
        List<TripTemplateItemModel> normalizedItems = normalizeTemplateItems(sourceItems, bagBoxSet);

        String tripId = "trip_" + shortUuid();
        TripModel trip = new TripModel();
        trip.setId(tripId);
        trip.setSpaceId(spaceId);
        trip.setTemplateId(template != null ? template.getId() : "");
        trip.setName(name);
        trip.setEmoji(emoji);
        trip.setPhase(TripModel.PHASE_PACKING);
        trip.setBagBoxIds(bagBoxIds);
        trip.setCreatedAt(now);
        trip.setUpdatedAt(now);
        tripRepository.insertTrip(trip);

        List<TripItemModel> createdItems = new ArrayList<>();
        int sortOrder = 0;
        for (TripTemplateItemModel src : normalizedItems) {
            TripItemModel item = new TripItemModel();
            item.setId("ti_" + shortUuid());
            item.setTripId(tripId);
            item.setSpaceId(spaceId);
            item.setName(src.getName());
            item.setQty(src.getQty());
            item.setNote(src.getNote());
            item.setTargetBoxId(bagBoxSet.contains(src.getTargetBoxId()) ? src.getTargetBoxId() : "");
            item.setOriginBoxId("");
            item.setPackedQty(0);
            item.setSkipped(false);
            item.setReturnStatus(TripItemModel.RETURN_PENDING);
            item.setSortOrder(sortOrder++);
            item.setCreatedAt(now);
            item.setUpdatedAt(now);
            tripRepository.insertTripItem(item);
            createdItems.add(item);
        }

        trip.setItems(createdItems);
        return trip;
    }

    @Transactional
    public TripModel updateTrip(String spaceId,
                                String tripId,
                                String rawName,
                                String rawEmoji,
                                String rawPhase,
                                List<String> rawBagBoxIds,
                                long now) {
        TripModel trip = requireTrip(spaceId, tripId);

        if (!TextNormalizer.isBlank(rawName)) {
            trip.setName(TextNormalizer.truncate(rawName.trim(), 32));
        }
        if (!TextNormalizer.isBlank(rawEmoji)) {
            trip.setEmoji(TextNormalizer.truncate(rawEmoji.trim(), 16));
        }
        if (!TextNormalizer.isBlank(rawPhase)) {
            String nextPhase = rawPhase.trim();
            if (!TripModel.PHASE_PACKING.equals(nextPhase) && !TripModel.PHASE_RETURNING.equals(nextPhase)) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "无效的出行阶段");
            }
            if (TripModel.PHASE_COMPLETED.equals(trip.getPhase())) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "已结束的出行不可切换阶段");
            }
            trip.setPhase(nextPhase);
        }
        if (rawBagBoxIds != null) {
            Set<String> validSpaceBoxIds = loadValidSpaceBoxIds(spaceId);
            List<String> bagBoxIds = filterValidBoxIds(rawBagBoxIds, validSpaceBoxIds);
            if (bagBoxIds.isEmpty()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "请至少保留 1 个随行收纳位");
            }
            trip.setBagBoxIds(bagBoxIds);
        }

        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return trip;
    }

    @Transactional
    public void deleteTrip(String spaceId, String tripId, long now) {
        TripModel trip = tripRepository.findTripById(tripId);
        if (trip == null) {
            return;
        }
        if (!spaceId.equals(trip.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "出行记录不属于当前空间");
        }
        tripRepository.deleteTripBySpaceAndId(spaceId, tripId, now);
    }

    @Transactional
    public TripMutationOutcome addTripItems(String spaceId,
                                            String tripId,
                                            List<TripTemplateItemModel> additions,
                                            boolean packImmediately,
                                            long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        if (additions == null || additions.isEmpty()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "物品列表不能为空");
        }
        Set<String> bagBoxSet = new HashSet<>(trip.getBagBoxIds());
        List<TripItemModel> existingItems = tripRepository.findItemsByTripId(tripId);
        int nextSort = existingItems.stream().mapToInt(TripItemModel::getSortOrder).max().orElse(-1) + 1;

        for (TripTemplateItemModel raw : additions) {
            if (raw == null || TextNormalizer.isBlank(raw.getName())) {
                continue;
            }
            String cleanName = TextNormalizer.truncate(raw.getName().trim(), 120);
            String cleanNote = TextNormalizer.truncate(TextNormalizer.trimOrEmpty(raw.getNote()), 200);
            int cleanQty = Math.max(1, Math.min(9999, raw.getQty() > 0 ? raw.getQty() : 1));
            String targetBoxId = bagBoxSet.contains(raw.getTargetBoxId()) ? raw.getTargetBoxId() : "";

            TripItemModel item = new TripItemModel();
            item.setId("ti_" + shortUuid());
            item.setTripId(tripId);
            item.setSpaceId(spaceId);
            item.setName(cleanName);
            item.setQty(cleanQty);
            item.setNote(cleanNote);
            item.setTargetBoxId(targetBoxId);
            item.setOriginBoxId("");
            item.setPackedQty(0);
            item.setSkipped(false);
            item.setReturnStatus(TripModel.PHASE_RETURNING.equals(trip.getPhase()) && packImmediately
                    ? TripItemModel.RETURN_PACKED
                    : TripItemModel.RETURN_PENDING);
            item.setSortOrder(nextSort++);
            item.setCreatedAt(now);
            item.setUpdatedAt(now);
            tripRepository.insertTripItem(item);

            if (packImmediately) {
                String destBoxId = !targetBoxId.isEmpty() ? targetBoxId : trip.getBagBoxIds().get(0);
                ItemModel invItem = new ItemModel();
                invItem.setId("item_" + shortUuid());
                invItem.setBoxId(destBoxId);
                invItem.setName(cleanName);
                invItem.setQty(cleanQty);
                invItem.setNote(cleanNote);
                invItem.setPhotoUrl("");
                invItem.setUnpacked(false);
                invItem.setCreatedAt(now);
                spaceDomainService.upsertItem(spaceId, invItem, now);
                if (item.getTargetBoxId().isEmpty()) {
                    item.setTargetBoxId(destBoxId);
                    tripRepository.updateTripItem(item);
                }
            }
        }

        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return new TripMutationOutcome(trip, spaceRepository.findItemsBySpaceId(spaceId));
    }

    @Transactional
    public TripMutationOutcome updateTripItem(String spaceId,
                                              String tripId,
                                              String tripItemId,
                                              Integer qty,
                                              String targetBoxId,
                                              Boolean skipped,
                                              String returnStatus,
                                              long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        TripItemModel item = requireTripItem(spaceId, tripId, tripItemId);
        Set<String> bagBoxSet = new HashSet<>(trip.getBagBoxIds());

        if (qty != null) {
            item.setQty(Math.max(1, Math.min(9999, qty)));
        }
        if (targetBoxId != null) {
            String trimmed = targetBoxId.trim();
            if (trimmed.isEmpty()) {
                item.setTargetBoxId("");
            } else if (bagBoxSet.contains(trimmed)) {
                item.setTargetBoxId(trimmed);
            } else {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "目标收纳位不在本次随行列表中");
            }
        }
        if (skipped != null) {
            item.setSkipped(skipped);
        }
        if (!TextNormalizer.isBlank(returnStatus)) {
            String nextStatus = returnStatus.trim();
            if (!TripItemModel.RETURN_PENDING.equals(nextStatus)
                    && !TripItemModel.RETURN_PACKED.equals(nextStatus)
                    && !TripItemModel.RETURN_CONSUMED.equals(nextStatus)) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "无效的返程状态");
            }
            String prevStatus = item.getReturnStatus();
            if (!TripItemModel.RETURN_CONSUMED.equals(prevStatus) && TripItemModel.RETURN_CONSUMED.equals(nextStatus)) {
                deductFromBags(spaceId, trip, item, item.getQty(), now);
            } else if (TripItemModel.RETURN_CONSUMED.equals(prevStatus) && !TripItemModel.RETURN_CONSUMED.equals(nextStatus)) {
                String restoreBoxId = resolveEffectiveBagBoxId(trip, item.getTargetBoxId());
                if (restoreBoxId != null) {
                    ItemModel restored = new ItemModel();
                    restored.setId("item_" + shortUuid());
                    restored.setBoxId(restoreBoxId);
                    restored.setName(item.getName());
                    restored.setQty(item.getQty());
                    restored.setNote(item.getNote());
                    restored.setPhotoUrl("");
                    restored.setUnpacked(false);
                    restored.setCreatedAt(now);
                    spaceDomainService.upsertItem(spaceId, restored, now);
                }
            }
            item.setReturnStatus(nextStatus);
        }

        item.setUpdatedAt(now);
        tripRepository.updateTripItem(item);
        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return new TripMutationOutcome(trip, spaceRepository.findItemsBySpaceId(spaceId));
    }

    @Transactional
    public TripModel deleteTripItem(String spaceId, String tripId, String tripItemId, long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        requireTripItem(spaceId, tripId, tripItemId);
        tripRepository.deleteTripItemBySpaceAndId(spaceId, tripItemId, now);
        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return trip;
    }

    @Transactional
    public TripMutationOutcome packTripItem(String spaceId,
                                            String tripId,
                                            String tripItemId,
                                            String sourceItemId,
                                            String requestedTargetBoxId,
                                            long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        TripItemModel tripItem = requireTripItem(spaceId, tripId, tripItemId);
        Set<String> bagBoxSet = new HashSet<>(trip.getBagBoxIds());

        String targetBoxId;
        if (!TextNormalizer.isBlank(requestedTargetBoxId)) {
            targetBoxId = requestedTargetBoxId.trim();
            if (!bagBoxSet.contains(targetBoxId)) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "目标收纳位不在本次随行列表中");
            }
        } else {
            targetBoxId = resolveEffectiveBagBoxId(trip, tripItem.getTargetBoxId());
        }
        if (targetBoxId == null) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "请先选择有效的随行收纳位");
        }

        int alreadyInTarget = countMatchingInBox(spaceId, targetBoxId, tripItem.getName(), tripItem.getNote());
        int needQty = Math.max(0, tripItem.getQty() - alreadyInTarget);

        if (needQty > 0) {
            ItemModel source = null;
            if (!TextNormalizer.isBlank(sourceItemId)) {
                ItemModel candidate = spaceRepository.findItemById(sourceItemId.trim());
                if (candidate == null || !spaceId.equals(candidate.getSpaceId())) {
                    throw new BizException(ErrorCodeEnum.NOT_FOUND, "来源物品不存在");
                }
                if (!targetBoxId.equals(candidate.getBoxId())) {
                    source = candidate;
                }
            } else {
                source = findFirstMatchingOutsideBags(spaceId, bagBoxSet, tripItem.getName(), tripItem.getNote());
            }

            if (source != null) {
                int moveQty = Math.min(needQty, source.getQty());
                String fromBoxId = source.getBoxId();
                spaceDomainService.moveItem(spaceId, source.getId(), targetBoxId, moveQty, null, now);
                if (TextNormalizer.isBlank(tripItem.getOriginBoxId())) {
                    tripItem.setOriginBoxId(fromBoxId);
                }
                tripItem.setPackedQty(tripItem.getPackedQty() + moveQty);
                needQty -= moveQty;
            }

            if (needQty > 0) {
                ItemModel created = new ItemModel();
                created.setId("item_" + shortUuid());
                created.setBoxId(targetBoxId);
                created.setName(tripItem.getName());
                created.setQty(needQty);
                created.setNote(tripItem.getNote());
                created.setPhotoUrl("");
                created.setUnpacked(false);
                created.setCreatedAt(now);
                spaceDomainService.upsertItem(spaceId, created, now);
            }
        }

        tripItem.setTargetBoxId(targetBoxId);
        tripItem.setSkipped(false);
        tripItem.setUpdatedAt(now);
        tripRepository.updateTripItem(tripItem);

        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return new TripMutationOutcome(trip, spaceRepository.findItemsBySpaceId(spaceId));
    }

    @Transactional
    public TripMutationOutcome unpackTripItem(String spaceId,
                                              String tripId,
                                              String tripItemId,
                                              long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        TripItemModel tripItem = requireTripItem(spaceId, tripId, tripItemId);

        String originBoxId = tripItem.getOriginBoxId();
        boolean originValid = !TextNormalizer.isBlank(originBoxId)
                && isBoxInSpace(spaceId, originBoxId)
                && !originBoxId.equals(tripItem.getTargetBoxId());

        ItemModel inBag = findMatchingInPreferredOrAnyBag(spaceId, trip, tripItem);
        if (inBag != null) {
            if (originValid && tripItem.getPackedQty() > 0) {
                int moveBackQty = Math.min(tripItem.getPackedQty(), inBag.getQty());
                if (moveBackQty > 0) {
                    spaceDomainService.moveItem(spaceId, inBag.getId(), originBoxId, moveBackQty, null, now);
                }
            } else {
                int deductQty = Math.min(tripItem.getQty(), inBag.getQty());
                if (inBag.getQty() <= deductQty) {
                    spaceDomainService.deleteItem(spaceId, inBag.getId(), now);
                } else {
                    inBag.setQty(inBag.getQty() - deductQty);
                    spaceRepository.updateItem(inBag);
                    spaceRepository.touchBox(spaceId, inBag.getBoxId(), now);
                    spaceRepository.touchSpace(spaceId, true, now);
                }
            }
        }

        tripItem.setPackedQty(0);
        tripItem.setOriginBoxId("");
        tripItem.setUpdatedAt(now);
        tripRepository.updateTripItem(tripItem);

        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return new TripMutationOutcome(trip, spaceRepository.findItemsBySpaceId(spaceId));
    }

    @Transactional
    public TripCompleteOutcome completeTrip(String spaceId,
                                            String tripId,
                                            List<String> restoreTripItemIds,
                                            long now) {
        TripModel trip = requireActiveTrip(spaceId, tripId);
        List<TripItemModel> items = tripRepository.findItemsByTripId(tripId);
        Set<String> restoreSet = restoreTripItemIds != null ? new HashSet<>(restoreTripItemIds) : Collections.emptySet();
        int restoredCount = 0;

        for (TripItemModel tripItem : items) {
            if (!restoreSet.contains(tripItem.getId())) {
                continue;
            }
            if (tripItem.isSkipped() || TripItemModel.RETURN_CONSUMED.equals(tripItem.getReturnStatus())) {
                continue;
            }
            String originBoxId = tripItem.getOriginBoxId();
            if (TextNormalizer.isBlank(originBoxId) || !isBoxInSpace(spaceId, originBoxId)) {
                continue;
            }
            ItemModel inBag = findMatchingInPreferredOrAnyBag(spaceId, trip, tripItem);
            if (inBag == null || originBoxId.equals(inBag.getBoxId())) {
                continue;
            }
            int restoreQty = tripItem.getPackedQty() > 0
                    ? Math.min(tripItem.getPackedQty(), inBag.getQty())
                    : Math.min(tripItem.getQty(), inBag.getQty());
            if (restoreQty <= 0) {
                continue;
            }
            spaceDomainService.moveItem(spaceId, inBag.getId(), originBoxId, restoreQty, null, now);
            tripItem.setPackedQty(0);
            tripItem.setUpdatedAt(now);
            tripRepository.updateTripItem(tripItem);
            restoredCount++;
        }

        trip.setPhase(TripModel.PHASE_COMPLETED);
        trip.setUpdatedAt(now);
        tripRepository.updateTrip(trip);
        trip.setItems(tripRepository.findItemsByTripId(tripId));
        return new TripCompleteOutcome(trip, spaceRepository.findItemsBySpaceId(spaceId), restoredCount);
    }

    private void deductFromBags(String spaceId, TripModel trip, TripItemModel tripItem, int qtyToDeduct, long now) {
        int remaining = Math.max(0, qtyToDeduct);
        if (remaining == 0) {
            return;
        }
        List<String> searchBoxIds = new ArrayList<>();
        if (!TextNormalizer.isBlank(tripItem.getTargetBoxId())) {
            searchBoxIds.add(tripItem.getTargetBoxId());
        }
        for (String bagId : trip.getBagBoxIds()) {
            if (!searchBoxIds.contains(bagId)) {
                searchBoxIds.add(bagId);
            }
        }

        String keyName = TextNormalizer.trimOrEmpty(tripItem.getName());
        String keyNote = TextNormalizer.trimOrEmpty(tripItem.getNote());
        boolean touched = false;

        for (String boxId : searchBoxIds) {
            if (remaining <= 0) {
                break;
            }
            for (ItemModel candidate : spaceRepository.findItemsBySpaceAndBoxId(spaceId, boxId)) {
                if (remaining <= 0) {
                    break;
                }
                if (keyName.equals(TextNormalizer.trimOrEmpty(candidate.getName()))
                        && keyNote.equals(TextNormalizer.trimOrEmpty(candidate.getNote()))) {
                    if (candidate.getQty() <= remaining) {
                        remaining -= candidate.getQty();
                        spaceRepository.deleteItemBySpaceAndId(spaceId, candidate.getId());
                    } else {
                        candidate.setQty(candidate.getQty() - remaining);
                        remaining = 0;
                        spaceRepository.updateItem(candidate);
                    }
                    spaceRepository.touchBox(spaceId, boxId, now);
                    touched = true;
                }
            }
        }
        if (touched) {
            spaceRepository.touchSpace(spaceId, true, now);
        }
    }

    private ItemModel findMatchingInPreferredOrAnyBag(String spaceId, TripModel trip, TripItemModel tripItem) {
        String keyName = TextNormalizer.trimOrEmpty(tripItem.getName());
        String keyNote = TextNormalizer.trimOrEmpty(tripItem.getNote());

        List<String> order = new ArrayList<>();
        if (!TextNormalizer.isBlank(tripItem.getTargetBoxId())) {
            order.add(tripItem.getTargetBoxId());
        }
        for (String bagId : trip.getBagBoxIds()) {
            if (!order.contains(bagId)) {
                order.add(bagId);
            }
        }
        for (String boxId : order) {
            for (ItemModel candidate : spaceRepository.findItemsBySpaceAndBoxId(spaceId, boxId)) {
                if (keyName.equals(TextNormalizer.trimOrEmpty(candidate.getName()))
                        && keyNote.equals(TextNormalizer.trimOrEmpty(candidate.getNote()))) {
                    return candidate;
                }
            }
        }
        return null;
    }

    private ItemModel findFirstMatchingOutsideBags(String spaceId, Set<String> bagBoxSet, String name, String note) {
        String keyName = TextNormalizer.trimOrEmpty(name);
        String keyNote = TextNormalizer.trimOrEmpty(note);
        for (ItemModel candidate : spaceRepository.findItemsBySpaceId(spaceId)) {
            if (bagBoxSet.contains(candidate.getBoxId())) {
                continue;
            }
            if (keyName.equals(TextNormalizer.trimOrEmpty(candidate.getName()))
                    && keyNote.equals(TextNormalizer.trimOrEmpty(candidate.getNote()))) {
                return candidate;
            }
        }
        return null;
    }

    private int countMatchingInBox(String spaceId, String boxId, String name, String note) {
        String keyName = TextNormalizer.trimOrEmpty(name);
        String keyNote = TextNormalizer.trimOrEmpty(note);
        int sum = 0;
        for (ItemModel candidate : spaceRepository.findItemsBySpaceAndBoxId(spaceId, boxId)) {
            if (keyName.equals(TextNormalizer.trimOrEmpty(candidate.getName()))
                    && keyNote.equals(TextNormalizer.trimOrEmpty(candidate.getNote()))) {
                sum += Math.max(1, candidate.getQty());
            }
        }
        return sum;
    }

    private String resolveEffectiveBagBoxId(TripModel trip, String preferredBoxId) {
        if (!TextNormalizer.isBlank(preferredBoxId) && trip.getBagBoxIds().contains(preferredBoxId)) {
            return preferredBoxId;
        }
        return trip.getBagBoxIds().isEmpty() ? null : trip.getBagBoxIds().get(0);
    }

    private TripModel requireTrip(String spaceId, String tripId) {
        TripModel trip = tripRepository.findTripById(tripId);
        if (trip == null || !spaceId.equals(trip.getSpaceId())) {
            throw new BizException(ErrorCodeEnum.NOT_FOUND, "出行记录不存在");
        }
        return trip;
    }

    private TripModel requireActiveTrip(String spaceId, String tripId) {
        TripModel trip = requireTrip(spaceId, tripId);
        if (!trip.isActive()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "该出行已结束");
        }
        return trip;
    }

    private TripItemModel requireTripItem(String spaceId, String tripId, String tripItemId) {
        TripItemModel item = tripRepository.findTripItemById(tripItemId);
        if (item == null || !spaceId.equals(item.getSpaceId()) || !tripId.equals(item.getTripId())) {
            throw new BizException(ErrorCodeEnum.NOT_FOUND, "清单物品不存在");
        }
        return item;
    }

    private boolean isBoxInSpace(String spaceId, String boxId) {
        BoxModel box = spaceRepository.findBoxById(boxId);
        return box != null && spaceId.equals(box.getSpaceId());
    }

    private Set<String> loadValidSpaceBoxIds(String spaceId) {
        Set<String> ids = new HashSet<>();
        for (BoxModel box : spaceRepository.findBoxesBySpaceId(spaceId)) {
            ids.add(box.getId());
        }
        return ids;
    }

    private List<String> filterValidBoxIds(List<String> rawBoxIds, Set<String> validSpaceBoxIds) {
        if (rawBoxIds == null || rawBoxIds.isEmpty()) {
            return Collections.emptyList();
        }
        Set<String> dedup = new LinkedHashSet<>();
        for (String id : rawBoxIds) {
            if (id != null && validSpaceBoxIds.contains(id.trim())) {
                dedup.add(id.trim());
            }
        }
        return new ArrayList<>(dedup);
    }

    private List<TripTemplateItemModel> normalizeTemplateItems(List<TripTemplateItemModel> rawItems, Set<String> validBoxIds) {
        if (rawItems == null || rawItems.isEmpty()) {
            return Collections.emptyList();
        }
        List<TripTemplateItemModel> result = new ArrayList<>();
        for (TripTemplateItemModel raw : rawItems) {
            if (raw == null || TextNormalizer.isBlank(raw.getName())) {
                continue;
            }
            String id = TextNormalizer.isBlank(raw.getId()) ? "tpi_" + shortUuid() : TextNormalizer.truncate(raw.getId().trim(), 64);
            String name = TextNormalizer.truncate(raw.getName().trim(), 120);
            int qty = Math.max(1, Math.min(9999, raw.getQty() > 0 ? raw.getQty() : 1));
            String note = TextNormalizer.truncate(TextNormalizer.trimOrEmpty(raw.getNote()), 200);
            String targetBoxId = (raw.getTargetBoxId() != null && validBoxIds.contains(raw.getTargetBoxId().trim()))
                    ? raw.getTargetBoxId().trim()
                    : "";
            result.add(new TripTemplateItemModel(id, name, qty, note, targetBoxId));
        }
        return result;
    }

    private String shortUuid() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    public record TripWorkspaceOutcome(List<TripTemplateModel> templates,
                                       TripModel activeTrip,
                                       List<TripModel> recentTrips) {
    }

    public record TripMutationOutcome(TripModel trip, List<ItemModel> spaceItems) {
    }

    public record TripCompleteOutcome(TripModel trip, List<ItemModel> spaceItems, int restoredCount) {
    }
}
