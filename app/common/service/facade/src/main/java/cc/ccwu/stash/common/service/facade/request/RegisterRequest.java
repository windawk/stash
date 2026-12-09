package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.BoxDTO;
import cc.ccwu.stash.common.service.facade.dto.ItemDTO;
import cc.ccwu.stash.common.service.facade.dto.RoomDTO;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public class RegisterRequest {
    private String username;
    private String password;
    private String claimSpaceCode;
    private InitialSpaceDTO initialSpace;

    public static class InitialSpaceDTO {
        private String name;
        private List<RoomDTO> rooms;
        private List<BoxDTO> boxes;
        private List<ItemDTO> items;
        @JsonProperty("isSample")
        private Boolean sample;

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public List<RoomDTO> getRooms() {
            return rooms;
        }

        public void setRooms(List<RoomDTO> rooms) {
            this.rooms = rooms;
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
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getClaimSpaceCode() {
        return claimSpaceCode;
    }

    public void setClaimSpaceCode(String claimSpaceCode) {
        this.claimSpaceCode = claimSpaceCode;
    }

    public InitialSpaceDTO getInitialSpace() {
        return initialSpace;
    }

    public void setInitialSpace(InitialSpaceDTO initialSpace) {
        this.initialSpace = initialSpace;
    }
}
