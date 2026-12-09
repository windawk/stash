package cc.ccwu.stash.core.model;

import java.util.List;

public class ContainerTypeModel {
    private String id;
    private String label;
    private String emoji;

    public static final List<ContainerTypeModel> DEFAULT_TYPES = List.of(
            new ContainerTypeModel("box", "收纳箱", "📦"),
            new ContainerTypeModel("carton", "纸箱", "🗳️"),
            new ContainerTypeModel("drawer", "抽屉", "🗄️"),
            new ContainerTypeModel("wardrobe", "衣柜", "🚪"),
            new ContainerTypeModel("cabinet", "柜子", "🪟"),
            new ContainerTypeModel("organizer", "收纳盒", "🧺"),
            new ContainerTypeModel("backpack", "书包", "🎒"),
            new ContainerTypeModel("suitcase", "行李箱", "🧳"),
            new ContainerTypeModel("shelf", "架子/桌面", "📍")
    );

    public ContainerTypeModel() {
    }

    public ContainerTypeModel(String id, String label, String emoji) {
        this.id = id;
        this.label = label;
        this.emoji = emoji;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getEmoji() {
        return emoji;
    }

    public void setEmoji(String emoji) {
        this.emoji = emoji;
    }
}
