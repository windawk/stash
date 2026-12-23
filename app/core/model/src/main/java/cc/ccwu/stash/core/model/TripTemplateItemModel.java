package cc.ccwu.stash.core.model;

public class TripTemplateItemModel {
    private String id;
    private String name;
    private int qty;
    private String note;
    private String targetBoxId;

    public TripTemplateItemModel() {
    }

    public TripTemplateItemModel(String id, String name, int qty, String note, String targetBoxId) {
        this.id = id;
        this.name = name;
        this.qty = qty;
        this.note = note;
        this.targetBoxId = targetBoxId;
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

    public int getQty() {
        return qty;
    }

    public void setQty(int qty) {
        this.qty = qty;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getTargetBoxId() {
        return targetBoxId;
    }

    public void setTargetBoxId(String targetBoxId) {
        this.targetBoxId = targetBoxId;
    }
}
