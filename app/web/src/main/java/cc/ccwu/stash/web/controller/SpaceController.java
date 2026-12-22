package cc.ccwu.stash.web.controller;

import cc.ccwu.stash.biz.shared.idempotency.IdempotencyManager;
import cc.ccwu.stash.common.service.facade.api.AuthFacade;
import cc.ccwu.stash.common.service.facade.api.SpaceFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.request.BatchItemsRequest;
import cc.ccwu.stash.common.service.facade.request.CreateSpaceRequest;
import cc.ccwu.stash.common.service.facade.request.MoveItemRequest;
import cc.ccwu.stash.common.service.facade.request.RenameSpaceRequest;
import cc.ccwu.stash.common.service.facade.request.ShareUpdateRequest;
import cc.ccwu.stash.common.service.facade.request.StateSyncRequest;
import cc.ccwu.stash.common.service.facade.request.UpdateContainerTypesRequest;
import cc.ccwu.stash.common.service.facade.request.UpdateRoomsRequest;
import cc.ccwu.stash.common.service.facade.result.LeaveSpaceResult;
import cc.ccwu.stash.common.service.facade.result.MoveItemResult;
import cc.ccwu.stash.common.service.facade.result.MutationResult;
import cc.ccwu.stash.common.service.facade.result.RenameSpaceResult;
import cc.ccwu.stash.common.service.facade.result.ShareUpdateResult;
import cc.ccwu.stash.common.service.facade.result.SpaceBundleResult;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/spaces")
public class SpaceController {

    private final SpaceFacade spaceFacade;
    private final AuthFacade authFacade;
    private final IdempotencyManager idempotencyManager;

    public SpaceController(SpaceFacade spaceFacade,
                           AuthFacade authFacade,
                           IdempotencyManager idempotencyManager) {
        this.spaceFacade = spaceFacade;
        this.authFacade = authFacade;
        this.idempotencyManager = idempotencyManager;
    }

    @PostMapping
    public ResponseEntity<SpaceBundleResult> createSpace(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody(required = false) CreateSpaceRequest req) {
        idempotencyManager.acquireOrThrow("space.create", idempotencyKey);
        return ResponseEntity.status(201)
                .cacheControl(CacheControl.noStore())
                .body(spaceFacade.createSpace(req, resolveUser(authorization)));
    }

    @GetMapping("/{code}")
    public ResponseEntity<SpaceBundleResult> getSpace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.getSpace(code, resolveUser(authorization)));
    }

    @PostMapping("/{code}/join")
    public ResponseEntity<SpaceBundleResult> joinSpace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.joinSpace(code, resolveUser(authorization)));
    }

    @PostMapping("/{code}/leave")
    public ResponseEntity<LeaveSpaceResult> leaveSpace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.leaveSpace(code, resolveUser(authorization)));
    }

    @DeleteMapping("/{code}")
    public ResponseEntity<LeaveSpaceResult> deleteSpace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.deleteSpace(code, resolveUser(authorization)));
    }

    @PatchMapping("/{code}/share")
    public ResponseEntity<ShareUpdateResult> updateShare(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) ShareUpdateRequest req) {
        return ok(spaceFacade.updateShare(code, req, resolveUser(authorization)));
    }

    @PatchMapping("/{code}")
    public ResponseEntity<RenameSpaceResult> renameSpace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) RenameSpaceRequest req) {
        return ok(spaceFacade.renameSpace(code, req != null ? req.getName() : null, resolveUser(authorization)));
    }

    @PutMapping("/{code}/state")
    public ResponseEntity<SpaceBundleResult> replaceState(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody(required = false) StateSyncRequest req) {
        idempotencyManager.acquireOrThrow("space.state." + code, idempotencyKey);
        return ok(spaceFacade.replaceState(code, req, resolveUser(authorization)));
    }

    @PutMapping("/{code}/rooms")
    public ResponseEntity<MutationResult> updateRooms(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) UpdateRoomsRequest req) {
        return ok(spaceFacade.updateRooms(code, req != null ? req.getRooms() : null, resolveUser(authorization)));
    }

    @PutMapping("/{code}/container-types")
    public ResponseEntity<MutationResult> updateContainerTypes(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) UpdateContainerTypesRequest req) {
        return ok(spaceFacade.updateContainerTypes(
                code,
                req != null ? req.getContainerTypes() : null,
                resolveUser(authorization)
        ));
    }

    @PutMapping("/{code}/boxes/{boxId}")
    public ResponseEntity<MutationResult> upsertBox(
            @PathVariable("code") String code,
            @PathVariable("boxId") String boxId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) BoxDTO req) {
        return ok(spaceFacade.upsertBox(code, boxId, req, resolveUser(authorization)));
    }

    @DeleteMapping("/{code}/boxes/{boxId}")
    public ResponseEntity<MutationResult> deleteBox(
            @PathVariable("code") String code,
            @PathVariable("boxId") String boxId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.deleteBox(code, boxId, resolveUser(authorization)));
    }

    @PostMapping("/{code}/items/batch")
    public ResponseEntity<MutationResult> batchUpsertItems(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody(required = false) BatchItemsRequest req) {
        idempotencyManager.acquireOrThrow("items.batch." + code, idempotencyKey);
        return ok(spaceFacade.batchUpsertItems(code, req != null ? req.getItems() : null, resolveUser(authorization)));
    }

    @PutMapping("/{code}/items/{itemId}")
    public ResponseEntity<MutationResult> upsertItem(
            @PathVariable("code") String code,
            @PathVariable("itemId") String itemId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) ItemDTO req) {
        return ok(spaceFacade.upsertItem(code, itemId, req, resolveUser(authorization)));
    }

    @PostMapping("/{code}/items/{itemId}/move")
    public ResponseEntity<MoveItemResult> moveItem(
            @PathVariable("code") String code,
            @PathVariable("itemId") String itemId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) MoveItemRequest req) {
        return ok(spaceFacade.moveItem(code, itemId, req, resolveUser(authorization)));
    }

    @DeleteMapping("/{code}/items/{itemId}")
    public ResponseEntity<MutationResult> deleteItem(
            @PathVariable("code") String code,
            @PathVariable("itemId") String itemId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(spaceFacade.deleteItem(code, itemId, resolveUser(authorization)));
    }

    private AuthUserDTO resolveUser(String authorization) {
        return authFacade.resolveAuthUser(AuthController.extractBearer(authorization));
    }

    private <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
