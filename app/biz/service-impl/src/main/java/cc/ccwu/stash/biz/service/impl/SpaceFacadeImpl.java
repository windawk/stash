package cc.ccwu.stash.biz.service.impl;

import cc.ccwu.stash.biz.service.impl.converter.SpaceFacadeConverter;
import cc.ccwu.stash.biz.shared.template.ServiceTemplate;
import cc.ccwu.stash.common.service.facade.api.SpaceFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import cc.ccwu.stash.common.service.facade.request.CreateSpaceRequest;
import cc.ccwu.stash.common.service.facade.request.ShareUpdateRequest;
import cc.ccwu.stash.common.service.facade.request.StateSyncRequest;
import cc.ccwu.stash.common.service.facade.result.LeaveSpaceResult;
import cc.ccwu.stash.common.service.facade.result.MutationResult;
import cc.ccwu.stash.common.service.facade.result.RenameSpaceResult;
import cc.ccwu.stash.common.service.facade.result.ShareUpdateResult;
import cc.ccwu.stash.common.service.facade.result.SpaceBundleResult;
import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import cc.ccwu.stash.common.util.text.TextNormalizer;
import cc.ccwu.stash.core.model.BoxModel;
import cc.ccwu.stash.core.model.ItemModel;
import cc.ccwu.stash.core.model.SpaceBundleModel;
import cc.ccwu.stash.core.model.SpaceMemberModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;
import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;
import cc.ccwu.stash.core.service.domain.SpaceDomainService;
import cc.ccwu.stash.core.service.repository.SpaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SpaceFacadeImpl implements SpaceFacade {

    private final SpaceDomainService spaceDomainService;
    private final SpaceRepository spaceRepository;
    private final ServiceTemplate serviceTemplate;

    public SpaceFacadeImpl(SpaceDomainService spaceDomainService,
                           SpaceRepository spaceRepository,
                           ServiceTemplate serviceTemplate) {
        this.spaceDomainService = spaceDomainService;
        this.spaceRepository = spaceRepository;
        this.serviceTemplate = serviceTemplate;
    }

    @Override
    @Transactional
    public SpaceBundleResult createSpace(CreateSpaceRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.create", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            long now = System.currentTimeMillis();
            String defaultName = user.username() + " 的收纳";
            String name = (req != null && !TextNormalizer.isBlank(req.getName())) ? req.getName() : defaultName;

            SpaceModel created = spaceDomainService.createSpace(
                    name,
                    req != null ? SpaceFacadeConverter.toRoomModels(req.getRooms()) : null,
                    req != null ? SpaceFacadeConverter.toContainerTypeModels(req.getContainerTypes()) : null,
                    req != null ? SpaceFacadeConverter.toBoxModels(req.getBoxes()) : null,
                    req != null ? SpaceFacadeConverter.toItemModels(req.getItems()) : null,
                    req != null && Boolean.TRUE.equals(req.getSample()),
                    user.id(),
                    now
            );

            SpaceMemberModel membership = spaceDomainService.findMembership(user.id(), created.getId());
            SpaceBundleModel bundle = spaceDomainService.loadBundle(created, user.id(), membership);
            List<SpaceSummaryModel> spaces = spaceDomainService.listUserSpaces(user.id());
            return SpaceFacadeConverter.toBundleResult(bundle, spaces);
        });
    }

    @Override
    public SpaceBundleResult getSpace(String code, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.get", () -> {
            String userId = authUser != null ? authUser.id() : null;
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, userId);
            SpaceBundleModel bundle = spaceDomainService.loadBundle(access.space(), userId, access.membership());
            return SpaceFacadeConverter.toBundleResult(bundle, null);
        });
    }

    @Override
    @Transactional
    public SpaceBundleResult joinSpace(String code, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.join", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, user.id());
            SpaceModel space = access.space();
            SpaceMemberModel nextMembership = access.membership();
            long now = System.currentTimeMillis();

            if (nextMembership == null) {
                if (!space.hasOwner()) {
                    spaceDomainService.claimOwnership(space.getId(), user.id(), now);
                } else {
                    spaceDomainService.addMemberIfAbsent(user.id(), space.getId(), SpaceRoleEnum.VIEWER, now);
                }
                nextMembership = spaceDomainService.findMembership(user.id(), space.getId());
            }

            SpaceModel refreshed = spaceDomainService.findByRawCode(space.getCode());
            SpaceBundleModel bundle = spaceDomainService.loadBundle(refreshed, user.id(), nextMembership);
            return SpaceFacadeConverter.toBundleResult(bundle, spaceDomainService.listUserSpaces(user.id()));
        });
    }

    @Override
    @Transactional
    public LeaveSpaceResult leaveSpace(String code, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.leave", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, user.id());
            if (access.space().isOwnedBy(user.id(), access.membership())) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "你是该空间的拥有者，无法直接退出");
            }
            spaceRepository.deleteMembership(user.id(), access.space().getId());

            LeaveSpaceResult result = new LeaveSpaceResult();
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaceDomainService.listUserSpaces(user.id())));
            return result;
        });
    }

    @Override
    @Transactional
    public LeaveSpaceResult deleteSpace(String code, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, user.id());
            if (!access.space().isOwnedBy(user.id(), access.membership())) {
                throw new BizException(ErrorCodeEnum.FORBIDDEN, "仅空间拥有者可删除空间");
            }
            spaceDomainService.deleteSpace(access.space().getId());

            LeaveSpaceResult result = new LeaveSpaceResult();
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaceDomainService.listUserSpaces(user.id())));
            return result;
        });
    }

    @Override
    @Transactional
    public ShareUpdateResult updateShare(String code, ShareUpdateRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.updateShare", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = spaceDomainService.requireAccessibleSpace(code, user.id());
            if (!access.space().isOwnedBy(user.id(), access.membership())) {
                throw new BizException(ErrorCodeEnum.FORBIDDEN, "仅空间拥有者可修改共享设置");
            }

            long now = System.currentTimeMillis();
            String nextCode = access.space().getCode();
            boolean nextShareEnabled = access.space().isShareEnabled();

            if (req != null && req.getShareEnabled() != null) {
                nextShareEnabled = req.getShareEnabled();
            }
            if (req != null && Boolean.TRUE.equals(req.getRotateCode())) {
                nextCode = spaceDomainService.allocateUniqueShareCode();
            }

            spaceRepository.updateShare(access.space().getId(), nextCode, nextShareEnabled, now);

            ShareUpdateResult result = new ShareUpdateResult();
            result.setCode(nextCode);
            result.setShareEnabled(nextShareEnabled);
            result.setUpdatedAt(now);
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaceDomainService.listUserSpaces(user.id())));
            return result;
        });
    }

    @Override
    @Transactional
    public RenameSpaceResult renameSpace(String code, String rawName, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.rename", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            String name = TextNormalizer.truncate(TextNormalizer.trimOrEmpty(rawName), 32);
            if (name.isEmpty()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "空间名称不能为空");
            }
            long now = System.currentTimeMillis();
            spaceRepository.updateName(access.space().getId(), name, now);

            RenameSpaceResult result = new RenameSpaceResult();
            result.setName(name);
            result.setUpdatedAt(now);
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaceDomainService.listUserSpaces(user.id())));
            return result;
        });
    }

    @Override
    @Transactional
    public SpaceBundleResult replaceState(String code, StateSyncRequest req, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.replaceState", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();

            SpaceModel refreshed = spaceDomainService.replaceState(
                    access.space(),
                    req != null ? SpaceFacadeConverter.toRoomModels(req.getRooms()) : null,
                    req != null ? SpaceFacadeConverter.toContainerTypeModels(req.getContainerTypes()) : null,
                    req != null ? SpaceFacadeConverter.toBoxModels(req.getBoxes()) : null,
                    req != null ? SpaceFacadeConverter.toItemModels(req.getItems()) : null,
                    req != null && Boolean.TRUE.equals(req.getSample()),
                    req != null ? req.getExpectedVersion() : null,
                    now
            );
            SpaceBundleModel bundle = spaceDomainService.loadBundle(refreshed, user.id(), access.membership());
            return SpaceFacadeConverter.toBundleResult(bundle, null);
        });
    }

    @Override
    @Transactional
    public MutationResult updateRooms(String code, List<RoomDTO> rooms, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.updateRooms", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            if (rooms == null || rooms.isEmpty()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "区域列表不能为空");
            }
            long now = System.currentTimeMillis();
            spaceRepository.updateRooms(access.space().getId(), SpaceFacadeConverter.toRoomModels(rooms), now);
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult updateContainerTypes(String code, List<ContainerTypeDTO> containerTypes, AuthUserDTO authUser) {
        return serviceTemplate.execute("space.updateContainerTypes", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            if (containerTypes == null || containerTypes.isEmpty()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "容器类型列表不能为空");
            }
            long now = System.currentTimeMillis();
            spaceRepository.updateContainerTypes(
                    access.space().getId(),
                    SpaceFacadeConverter.toContainerTypeModels(containerTypes),
                    now
            );
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult upsertBox(String code, String boxId, BoxDTO req, AuthUserDTO authUser) {
        return serviceTemplate.execute("box.upsert", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            BoxModel box = SpaceFacadeConverter.toBoxModel(boxId, req);
            List<ItemModel> initialItems = req != null ? SpaceFacadeConverter.toItemModels(req.getInitialItems()) : null;
            spaceDomainService.upsertBoxWithInitialItems(access.space().getId(), box, initialItems, now);
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult deleteBox(String code, String boxId, AuthUserDTO authUser) {
        return serviceTemplate.execute("box.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            spaceDomainService.deleteBox(access.space().getId(), boxId, now);
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult batchUpsertItems(String code, List<ItemDTO> items, AuthUserDTO authUser) {
        return serviceTemplate.execute("item.batchUpsert", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            spaceDomainService.batchUpsertItems(access.space().getId(), SpaceFacadeConverter.toItemModels(items), now);
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult upsertItem(String code, String itemId, ItemDTO req, AuthUserDTO authUser) {
        return serviceTemplate.execute("item.upsert", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            ItemModel item = SpaceFacadeConverter.toItemModel(itemId, req);
            spaceDomainService.upsertItem(access.space().getId(), item, now);
            return new MutationResult(now);
        });
    }

    @Override
    @Transactional
    public MutationResult deleteItem(String code, String itemId, AuthUserDTO authUser) {
        return serviceTemplate.execute("item.delete", () -> {
            AuthUserDTO user = requireAuthUser(authUser);
            SpaceDomainService.SpaceAccessContext access = requireOwnerAccess(code, user);
            long now = System.currentTimeMillis();
            spaceDomainService.deleteItem(access.space().getId(), itemId, now);
            return new MutationResult(now);
        });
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
