package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.RoomDTO;

import java.util.List;

public class UpdateRoomsRequest {
    private List<RoomDTO> rooms;

    public List<RoomDTO> getRooms() {
        return rooms;
    }

    public void setRooms(List<RoomDTO> rooms) {
        this.rooms = rooms;
    }
}
