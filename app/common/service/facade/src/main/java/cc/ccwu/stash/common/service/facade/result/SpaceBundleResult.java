package cc.ccwu.stash.common.service.facade.result;

import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceDetailDTO;
import cc.ccwu.stash.common.service.facade.dto.SpaceSummaryDTO;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class SpaceBundleResult extends BaseResult {

    private SpaceDetailDTO space;
    private List<RoomDTO> rooms;
    private List<ContainerTypeDTO> containerTypes;
    private List<BoxDTO> boxes;
    private List<ItemDTO> items;
    private List<SpaceSummaryDTO> spaces;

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

    public List<SpaceSummaryDTO> getSpaces() {
        return spaces;
    }

    public void setSpaces(List<SpaceSummaryDTO> spaces) {
        this.spaces = spaces;
    }
}
