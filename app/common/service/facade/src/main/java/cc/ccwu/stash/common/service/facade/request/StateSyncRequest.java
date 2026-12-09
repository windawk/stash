package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public class StateSyncRequest {
    private List<RoomDTO> rooms;
    private List<ContainerTypeDTO> containerTypes;
    private List<BoxDTO> boxes;
    private List<ItemDTO> items;
    @JsonProperty("isSample")
    private Boolean sample;
    private Long expectedVersion;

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

    public Boolean getSample() {
        return sample;
    }

    public void setSample(Boolean sample) {
        this.sample = sample;
    }

    public Long getExpectedVersion() {
        return expectedVersion;
    }

    public void setExpectedVersion(Long expectedVersion) {
        this.expectedVersion = expectedVersion;
    }
}
