package cc.ccwu.stash.common.service.facade.dto;

public class ContainerTypeDTO {
    private String id;
    private String label;
    private String emoji;

    public ContainerTypeDTO() {
    }

    public ContainerTypeDTO(String id, String label, String emoji) {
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
