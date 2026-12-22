package cc.ccwu.stash.common.service.facade.api;

import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import cc.ccwu.stash.common.service.facade.request.CreateSpaceRequest;
import cc.ccwu.stash.common.service.facade.request.MoveItemRequest;
import cc.ccwu.stash.common.service.facade.request.ShareUpdateRequest;
import cc.ccwu.stash.common.service.facade.request.StateSyncRequest;
import cc.ccwu.stash.common.service.facade.result.LeaveSpaceResult;
import cc.ccwu.stash.common.service.facade.result.MoveItemResult;
import cc.ccwu.stash.common.service.facade.result.MutationResult;
import cc.ccwu.stash.common.service.facade.result.RenameSpaceResult;
import cc.ccwu.stash.common.service.facade.result.ShareUpdateResult;
import cc.ccwu.stash.common.service.facade.result.SpaceBundleResult;

import java.util.List;

public interface SpaceFacade {

    SpaceBundleResult createSpace(CreateSpaceRequest request, AuthUserDTO authUser);

    SpaceBundleResult getSpace(String code, AuthUserDTO authUser);

    SpaceBundleResult joinSpace(String code, AuthUserDTO authUser);

    LeaveSpaceResult leaveSpace(String code, AuthUserDTO authUser);

    LeaveSpaceResult deleteSpace(String code, AuthUserDTO authUser);

    ShareUpdateResult updateShare(String code, ShareUpdateRequest request, AuthUserDTO authUser);

    RenameSpaceResult renameSpace(String code, String name, AuthUserDTO authUser);

    SpaceBundleResult replaceState(String code, StateSyncRequest request, AuthUserDTO authUser);

    MutationResult updateRooms(String code, List<RoomDTO> rooms, AuthUserDTO authUser);

    MutationResult updateContainerTypes(String code, List<ContainerTypeDTO> containerTypes, AuthUserDTO authUser);

    MutationResult upsertBox(String code, String boxId, BoxDTO request, AuthUserDTO authUser);

    MutationResult deleteBox(String code, String boxId, AuthUserDTO authUser);

    MutationResult batchUpsertItems(String code, List<ItemDTO> items, AuthUserDTO authUser);

    MutationResult upsertItem(String code, String itemId, ItemDTO request, AuthUserDTO authUser);

    MoveItemResult moveItem(String code, String itemId, MoveItemRequest request, AuthUserDTO authUser);

    MutationResult deleteItem(String code, String itemId, AuthUserDTO authUser);
}
