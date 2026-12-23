package cc.ccwu.stash.core.service.repository;

import cc.ccwu.stash.common.dal.daointerface.TripDAO;
import cc.ccwu.stash.common.dal.daointerface.TripItemDAO;
import cc.ccwu.stash.common.dal.daointerface.TripTemplateDAO;
import cc.ccwu.stash.core.model.TripItemModel;
import cc.ccwu.stash.core.model.TripModel;
import cc.ccwu.stash.core.model.TripTemplateModel;
import cc.ccwu.stash.core.service.converter.TripDalConverter;
import cc.ccwu.stash.core.service.converter.UserDalConverter;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public class TripRepository {

    private final TripTemplateDAO tripTemplateDAO;
    private final TripDAO tripDAO;
    private final TripItemDAO tripItemDAO;
    private final TripDalConverter converter;

    public TripRepository(TripTemplateDAO tripTemplateDAO,
                          TripDAO tripDAO,
                          TripItemDAO tripItemDAO,
                          TripDalConverter converter) {
        this.tripTemplateDAO = tripTemplateDAO;
        this.tripDAO = tripDAO;
        this.tripItemDAO = tripItemDAO;
        this.converter = converter;
    }

    public List<TripTemplateModel> findTemplatesBySpaceId(String spaceId) {
        return tripTemplateDAO.selectBySpaceId(spaceId).stream().map(converter::toModel).toList();
    }

    public TripTemplateModel findTemplateById(String templateId) {
        return converter.toModel(tripTemplateDAO.selectByTemplateId(templateId));
    }

    public void insertTemplate(TripTemplateModel model) {
        tripTemplateDAO.insert(converter.toDO(model));
    }

    public void updateTemplate(TripTemplateModel model) {
        tripTemplateDAO.updateByTemplateIdAndSpace(converter.toDO(model));
    }

    public void deleteTemplateBySpaceAndId(String spaceId, String templateId, long now) {
        tripTemplateDAO.softDeleteBySpaceAndTemplateId(spaceId, templateId, UserDalConverter.toUtcDateTime(now));
    }

    public List<TripModel> findTripsBySpaceId(String spaceId) {
        return tripDAO.selectBySpaceId(spaceId).stream().map(converter::toModel).toList();
    }

    public TripModel findTripById(String tripId) {
        return converter.toModel(tripDAO.selectByTripId(tripId));
    }

    public void insertTrip(TripModel model) {
        tripDAO.insert(converter.toDO(model));
    }

    public void updateTrip(TripModel model) {
        tripDAO.updateByTripIdAndSpace(converter.toDO(model));
    }

    public void deleteTripBySpaceAndId(String spaceId, String tripId, long now) {
        LocalDateTime modified = UserDalConverter.toUtcDateTime(now);
        tripItemDAO.softDeleteBySpaceAndTripId(spaceId, tripId, modified);
        tripDAO.softDeleteBySpaceAndTripId(spaceId, tripId, modified);
    }

    public List<TripItemModel> findItemsByTripId(String tripId) {
        return tripItemDAO.selectByTripId(tripId).stream().map(converter::toModel).toList();
    }

    public TripItemModel findTripItemById(String tripItemId) {
        return converter.toModel(tripItemDAO.selectByTripItemId(tripItemId));
    }

    public void insertTripItem(TripItemModel model) {
        tripItemDAO.insert(converter.toDO(model));
    }

    public void updateTripItem(TripItemModel model) {
        tripItemDAO.updateByTripItemIdAndSpace(converter.toDO(model));
    }

    public void deleteTripItemBySpaceAndId(String spaceId, String tripItemId, long now) {
        tripItemDAO.softDeleteBySpaceAndTripItemId(spaceId, tripItemId, UserDalConverter.toUtcDateTime(now));
    }

    public void deleteBySpaceId(String spaceId, long now) {
        LocalDateTime modified = UserDalConverter.toUtcDateTime(now);
        tripItemDAO.softDeleteBySpaceId(spaceId, modified);
        tripDAO.softDeleteBySpaceId(spaceId, modified);
        tripTemplateDAO.softDeleteBySpaceId(spaceId, modified);
    }
}
