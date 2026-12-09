package cc.ccwu.stash.core.model;

import java.util.List;

public class RoomModel {
    private String id;
    private String name;
    private String emoji;

    public static final String FREE_ROOM_ID = "room_free";

    public static final List<RoomModel> DEFAULT_ROOMS = List.of(
            new RoomModel(FREE_ROOM_ID, "自由区域", "🧭"),
            new RoomModel("room_living", "客厅", "🛋️"),
            new RoomModel("room_master", "主卧", "🛏️"),
            new RoomModel("room_second", "次卧", "🪴"),
            new RoomModel("room_study", "书房", "💻"),
            new RoomModel("room_kitchen", "厨房", "🍳"),
            new RoomModel("room_bath", "卫生间", "🧴"),
            new RoomModel("room_balcony", "阳台", "🧺"),
            new RoomModel("room_entry", "玄关/储物", "📦")
    );

    public RoomModel() {
    }

    public RoomModel(String id, String name, String emoji) {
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
