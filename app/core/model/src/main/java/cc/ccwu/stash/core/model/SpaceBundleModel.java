package cc.ccwu.stash.core.model;

import java.util.List;

public class SpaceBundleModel {
    private SpaceModel space;
    private SpaceMemberModel membership;
    private String viewerUserId;
    private List<RoomModel> rooms;
    private List<ContainerTypeModel> containerTypes;
    private List<BoxModel> boxes;
    private List<ItemModel> items;

    public SpaceModel getSpace() {
        return space;
    }

    public void setSpace(SpaceModel space) {
        this.space = space;
    }

    public SpaceMemberModel getMembership() {
        return membership;
    }

    public void setMembership(SpaceMemberModel membership) {
        this.membership = membership;
    }

    public String getViewerUserId() {
        return viewerUserId;
    }

    public void setViewerUserId(String viewerUserId) {
        this.viewerUserId = viewerUserId;
    }

    public List<RoomModel> getRooms() {
        return rooms;
    }

    public void setRooms(List<RoomModel> rooms) {
        this.rooms = rooms;
    }

    public List<ContainerTypeModel> getContainerTypes() {
        return containerTypes;
    }

    public void setContainerTypes(List<ContainerTypeModel> containerTypes) {
        this.containerTypes = containerTypes;
    }

    public List<BoxModel> getBoxes() {
        return boxes;
    }

    public void setBoxes(List<BoxModel> boxes) {
        this.boxes = boxes;
    }

    public List<ItemModel> getItems() {
        return items;
    }

    public void setItems(List<ItemModel> items) {
        this.items = items;
    }
}
