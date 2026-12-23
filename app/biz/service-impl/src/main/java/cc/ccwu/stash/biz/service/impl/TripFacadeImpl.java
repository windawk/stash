package cc.ccwu.stash.biz.service.impl;

import cc.ccwu.stash.biz.service.impl.converter.SpaceFacadeConverter;
import cc.ccwu.stash.biz.service.impl.converter.TripFacadeConverter;
import cc.ccwu.stash.biz.shared.audit.AuditLogRecorder;
import cc.ccwu.stash.biz.shared.template.ServiceTemplate;
import cc.ccwu.stash.common.service.facade.api.TripFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.request.AddTripItemsRequest;
import cc.ccwu.stash.common.service.facade.request.CompleteTripRequest;
import cc.ccwu.stash.common.service.facade.request.CreateTripRequest;
import cc.ccwu.stash.common.service.facade.request.PackTripItemRequest;
import cc.ccwu.stash.common.service.facade.request.TripTemplateRequest;
import cc.ccwu.stash.common.service.facade.request.UpdateTripItemRequest;
import cc.ccwu.stash.common.service.facade.request.UpdateTripRequest;
import cc.ccwu.stash.common.service.facade.result.MutationResult;
import cc.ccwu.stash.common.service.facade.result.TripDetailResult;
import cc.ccwu.stash.common.service.facade.result.TripTemplateResult;
import cc.ccwu.stash.common.service.facade.result.TripWorkspaceResult;
import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import cc.ccwu.stash.core.model.TripModel;
import cc.ccwu.stash.core.model.TripTemplateModel;
import cc.ccwu.stash.core.service.domain.SpaceDomainService;
import cc.ccwu.stash.core.service.domain.TripDomainService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TripFacadeImpl implements TripFacade {

    private final SpaceDomainService spaceDomainService;
    private final TripDomainService tripDomainService;
    private final ServiceTemplate serviceTemplate;
    private final AuditLogRecorder auditLogRecorder;

    public TripFacadeImpl(SpaceDomainService spaceDomainService,
                          TripDomainService tripDomainService,
                          ServiceTemplate serviceTemplate,
                          AuditLogRecorder auditLogRecorder) {
        this.spaceDomainService = spaceDomainService;
        this.tripDomainService = tripDomainService;
        this.serviceTemplate = serviceTemplate;
        this.auditLogRecorder = auditLogRecorder;
    }

    @Override
    public TripWorkspaceResult getWorkspace(String code, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.workspace", () -> {
            String userId = authUser != null ? authUser.id() : null;
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, userId);
            TripDomainService.TripWorkspaceOutcome ws = tripDomainService.loadWorkspace(access.space().getId());

            TripWorkspaceResult result = new TripWorkspaceResult();
            result.setTemplates(ws.templates().stream().map(TripFacadeConverter::toTemplateDTO).toList());
            result.setActiveTrip(TripFacadeConverter.toTripDTO(ws.activeTrip()));
            result.setRecentTrips(ws.recentTrips().stream().map(TripFacadeConverter::toTripDTO).toList());
            return result;
        });
    }

    @Override
    @Transactional
    public TripTemplateResult upsertTemplate(String code, String templateId, TripTemplateRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.template.upsert", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripTemplateModel saved = tripDomainService.upsertTemplate(
                    access.space().getId(),
                    templateId,
                    req != null ? req.getName() : null,
                    req != null ? req.getEmoji() : null,
                    req != null ? req.getBagBoxIds() : null,
                    req != null ? TripFacadeConverter.toTemplateItemModels(req.getItems()) : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.template.upsert", saved.getId(),
                    "name=" + saved.getName() + ",items=" + saved.getItems().size());
            TripTemplateResult result = new TripTemplateResult();
            result.setTemplate(TripFacadeConverter.toTemplateDTO(saved));
            result.setUpdatedAt(now);
            return result;
        });
    }

    @Override
    @Transactional
    public MutationResult deleteTemplate(String code, String templateId, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.template.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            tripDomainService.deleteTemplate(access.space().getId(), templateId, now);
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.template.delete", templateId, "");
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult createTrip(String code, CreateTripRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.create", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripModel created = tripDomainService.createTrip(
                    access.space().getId(),
                    req != null ? req.getTemplateId() : null,
                    req != null ? req.getName() : null,
                    req != null ? req.getEmoji() : null,
                    req != null ? req.getBagBoxIds() : null,
                    req != null ? TripFacadeConverter.toTemplateItemModels(req.getItems()) : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.create", created.getId(),
                    "name=" + created.getName() + ",bags=" + created.getBagBoxIds().size() + ",items=" + created.getItems().size());
            TripDetailResult result = new TripDetailResult();
            result.setTrip(TripFacadeConverter.toTripDTO(created));
            result.setUpdatedAt(now);
            return result;
        });
    }

    @Override
    @Transactional
    public TripDetailResult updateTrip(String code, String tripId, UpdateTripRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.update", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripModel updated = tripDomainService.updateTrip(
                    access.space().getId(),
                    tripId,
                    req != null ? req.getName() : null,
                    req != null ? req.getEmoji() : null,
                    req != null ? req.getPhase() : null,
                    req != null ? req.getBagBoxIds() : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.update", tripId,
                    "phase=" + updated.getPhase() + ",name=" + updated.getName());
            TripDetailResult result = new TripDetailResult();
            result.setTrip(TripFacadeConverter.toTripDTO(updated));
            result.setUpdatedAt(now);
            return result;
        });
    }

    @Override
    @Transactional
    public MutationResult deleteTrip(String code, String tripId, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            tripDomainService.deleteTrip(access.space().getId(), tripId, now);
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.delete", tripId, "");
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult addTripItems(String code, String tripId, AddTripItemsRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.item.add", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripDomainService.TripMutationOutcome outcome = tripDomainService.addTripItems(
                    access.space().getId(),
                    tripId,
                    req != null ? TripFacadeConverter.toTemplateItemModels(req.getItems()) : null,
                    req != null && Boolean.TRUE.equals(req.getPackImmediately()),
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.item.add", tripId,
                    "count=" + (req != null && req.getItems() != null ? req.getItems().size() : 0));
            return toDetailResult(outcome, now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult updateTripItem(String code, String tripId, String tripItemId, UpdateTripItemRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.item.update", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripDomainService.TripMutationOutcome outcome = tripDomainService.updateTripItem(
                    access.space().getId(),
                    tripId,
                    tripItemId,
                    req != null ? req.getQty() : null,
                    req != null ? req.getTargetBoxId() : null,
                    req != null ? req.getSkipped() : null,
                    req != null ? req.getReturnStatus() : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.item.update", tripItemId,
                    "skipped=" + (req != null ? req.getSkipped() : null) + ",returnStatus=" + (req != null ? req.getReturnStatus() : null));
            return toDetailResult(outcome, now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult deleteTripItem(String code, String tripId, String tripItemId, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.item.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripModel updated = tripDomainService.deleteTripItem(access.space().getId(), tripId, tripItemId, now);
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.item.delete", tripItemId, "");
            TripDetailResult result = new TripDetailResult();
            result.setTrip(TripFacadeConverter.toTripDTO(updated));
            result.setUpdatedAt(now);
            return result;
        });
    }

    @Override
    @Transactional
    public TripDetailResult packTripItem(String code, String tripId, String tripItemId, PackTripItemRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.item.pack", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripDomainService.TripMutationOutcome outcome = tripDomainService.packTripItem(
                    access.space().getId(),
                    tripId,
                    tripItemId,
                    req != null ? req.getSourceItemId() : null,
                    req != null ? req.getTargetBoxId() : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.item.pack", tripItemId,
                    "targetBox=" + (req != null ? req.getTargetBoxId() : ""));
            return toDetailResult(outcome, now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult unpackTripItem(String code, String tripId, String tripItemId, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.item.unpack", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripDomainService.TripMutationOutcome outcome = tripDomainService.unpackTripItem(
                    access.space().getId(),
                    tripId,
                    tripItemId,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.item.unpack", tripItemId, "");
            return toDetailResult(outcome, now);
        });
    }

    @Override
    @Transactional
    public TripDetailResult completeTrip(String code, String tripId, CompleteTripRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("trip.complete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            TripDomainService.TripCompleteOutcome outcome = tripDomainService.completeTrip(
                    access.space().getId(),
                    tripId,
                    req != null ? req.getRestoreTripItemIds() : null,
                    now
            );
            auditLogRecorder.record(user.id(), user.username(), access.space().getCode(), "trip.complete", tripId,
                    "restored=" + outcome.restoredCount());
            TripDetailResult result = new TripDetailResult();
            result.setTrip(TripFacadeConverter.toTripDTO(outcome.trip()));
            result.setSpaceItems(outcome.spaceItems().stream().map(SpaceFacadeConverter::toItemDTO).toList());
            result.setRestoredCount(outcome.restoredCount());
            result.setUpdatedAt(now);
            return result;
        });
    }

    private TripDetailResult toDetailResult(TripDomainService.TripMutationOutcome outcome, long now) {
        TripDetailResult result = new TripDetailResult();
        result.setTrip(TripFacadeConverter.toTripDTO(outcome.trip()));
        result.setSpaceItems(outcome.spaceItems().stream().map(SpaceFacadeConverter::toItemDTO).toList());
        result.setUpdatedAt(now);
        return result;
    }

    private SpaceDomainService.SpaceAccessContext requireOwnerAccess(String code, AuthUserDTO user) {
        SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, user.id());
        if (!access.space().isOwnedBy(user.id(), access.membership())) {
            throw new BizException(ErrorCodeEnum.FORBIDDEN, "只读共享空间不可修改");
        }
        return access;
    }

    private AuthUserDTO requireAuthUser(AuthUserDTO authUser) {
        if (authUser == null) {
            throw new BizException(ErrorCodeEnum.UNAUTHORIZED, "请先登录后使用");
        }
        return authUser;
    }
}
