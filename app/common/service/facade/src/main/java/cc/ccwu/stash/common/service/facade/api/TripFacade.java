package cc.ccwu.stash.common.service.facade.api;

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

public interface TripFacade {

    TripWorkspaceResult getWorkspace(String code, AuthUserDTO authUser);

    TripTemplateResult upsertTemplate(String code, String templateId, TripTemplateRequest request, AuthUserDTO authUser);

    MutationResult deleteTemplate(String code, String templateId, AuthUserDTO authUser);

    TripDetailResult createTrip(String code, CreateTripRequest request, AuthUserDTO authUser);

    TripDetailResult updateTrip(String code, String tripId, UpdateTripRequest request, AuthUserDTO authUser);

    MutationResult deleteTrip(String code, String tripId, AuthUserDTO authUser);

    TripDetailResult addTripItems(String code, String tripId, AddTripItemsRequest request, AuthUserDTO authUser);

    TripDetailResult updateTripItem(String code, String tripId, String tripItemId, UpdateTripItemRequest request, AuthUserDTO authUser);

    TripDetailResult deleteTripItem(String code, String tripId, String tripItemId, AuthUserDTO authUser);

    TripDetailResult packTripItem(String code, String tripId, String tripItemId, PackTripItemRequest request, AuthUserDTO authUser);

    TripDetailResult unpackTripItem(String code, String tripId, String tripItemId, AuthUserDTO authUser);

    TripDetailResult completeTrip(String code, String tripId, CompleteTripRequest request, AuthUserDTO authUser);
}
