package cc.ccwu.stash.common.service.facade.dto;

import java.util.List;

public class SpaceBundleDTO {
    private SpaceDetailDTO space;
    private List<RoomDTO> rooms;
    private List<ContainerTypeDTO> containerTypes;
    private List<BoxDTO> boxes;
    private List<ItemDTO> items;

    public SpaceDetailDTO getSpace() {
        return space;
    }

    public void setSpace(SpaceDetailDTO space) {
        this.space = space;
    }

    public List<RoomDTO> getRooms() {
        return rooms;
    }

    public void setRooms(List<RoomDTO> rooms) {
        this.rooms = rooms;
    }

    public List<ContainerTypeDTO> getContainerTypes() {
        return containerTypes;
    }

    public void setContainerTypes(List<ContainerTypeDTO> containerTypes) {
        this.containerTypes = containerTypes;
    }

    public List<BoxDTO> getBoxes() {
        return boxes;
    }

    public void setBoxes(List<BoxDTO> boxes) {
        this.boxes = boxes;
    }

    public List<ItemDTO> getItems() {
        return items;
    }

    public void setItems(List<ItemDTO> items) {
        this.items = items;
    }
}
