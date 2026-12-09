package cc.ccwu.stash.common.service.facade.dto;

public class RoomDTO {
    private String id;
    private String name;
    private String emoji;

    public RoomDTO() {
    }

    public RoomDTO(String id, String name, String emoji) {
        this.id = id;
        this.name = name;
        this.emoji = emoji;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmoji() {
        return emoji;
    }

    public void setEmoji(String emoji) {
        this.emoji = emoji;
    }
}
