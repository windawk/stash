package cc.ccwu.stash.web.controller;

import cc.ccwu.stash.common.service.facade.api.AuthFacade;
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
@RequestMapping("/api/spaces/{code}/trips")
public class TripController {

    private final TripFacade tripFacade;
    private final AuthFacade authFacade;

    public TripController(TripFacade tripFacade, AuthFacade authFacade) {
        this.tripFacade = tripFacade;
        this.authFacade = authFacade;
    }

    @GetMapping
    public ResponseEntity<TripWorkspaceResult> getWorkspace(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(tripFacade.getWorkspace(code, resolveUser(authorization)));
    }

    @PutMapping("/templates/{templateId}")
    public ResponseEntity<TripTemplateResult> upsertTemplate(
            @PathVariable("code") String code,
            @PathVariable("templateId") String templateId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) TripTemplateRequest req) {
        return ok(tripFacade.upsertTemplate(code, templateId, req, resolveUser(authorization)));
    }

    @DeleteMapping("/templates/{templateId}")
    public ResponseEntity<MutationResult> deleteTemplate(
            @PathVariable("code") String code,
            @PathVariable("templateId") String templateId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(tripFacade.deleteTemplate(code, templateId, resolveUser(authorization)));
    }

    @PostMapping
    public ResponseEntity<TripDetailResult> createTrip(
            @PathVariable("code") String code,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) CreateTripRequest req) {
        return ResponseEntity.status(201)
                .cacheControl(CacheControl.noStore())
                .body(tripFacade.createTrip(code, req, resolveUser(authorization)));
    }

    @PatchMapping("/{tripId}")
    public ResponseEntity<TripDetailResult> updateTrip(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) UpdateTripRequest req) {
        return ok(tripFacade.updateTrip(code, tripId, req, resolveUser(authorization)));
    }

    @DeleteMapping("/{tripId}")
    public ResponseEntity<MutationResult> deleteTrip(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(tripFacade.deleteTrip(code, tripId, resolveUser(authorization)));
    }

    @PostMapping("/{tripId}/items")
    public ResponseEntity<TripDetailResult> addTripItems(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) AddTripItemsRequest req) {
        return ok(tripFacade.addTripItems(code, tripId, req, resolveUser(authorization)));
    }

    @PatchMapping("/{tripId}/items/{tripItemId}")
    public ResponseEntity<TripDetailResult> updateTripItem(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @PathVariable("tripItemId") String tripItemId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) UpdateTripItemRequest req) {
        return ok(tripFacade.updateTripItem(code, tripId, tripItemId, req, resolveUser(authorization)));
    }

    @DeleteMapping("/{tripId}/items/{tripItemId}")
    public ResponseEntity<TripDetailResult> deleteTripItem(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @PathVariable("tripItemId") String tripItemId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(tripFacade.deleteTripItem(code, tripId, tripItemId, resolveUser(authorization)));
    }

    @PostMapping("/{tripId}/items/{tripItemId}/pack")
    public ResponseEntity<TripDetailResult> packTripItem(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @PathVariable("tripItemId") String tripItemId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) PackTripItemRequest req) {
        return ok(tripFacade.packTripItem(code, tripId, tripItemId, req, resolveUser(authorization)));
    }

    @PostMapping("/{tripId}/items/{tripItemId}/unpack")
    public ResponseEntity<TripDetailResult> unpackTripItem(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @PathVariable("tripItemId") String tripItemId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(tripFacade.unpackTripItem(code, tripId, tripItemId, resolveUser(authorization)));
    }

    @PostMapping("/{tripId}/complete")
    public ResponseEntity<TripDetailResult> completeTrip(
            @PathVariable("code") String code,
            @PathVariable("tripId") String tripId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) CompleteTripRequest req) {
        return ok(tripFacade.completeTrip(code, tripId, req, resolveUser(authorization)));
    }

    private AuthUserDTO resolveUser(String authorization) {
        return authFacade.resolveAuthUser(AuthController.extractBearer(authorization));
    }

    private <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
