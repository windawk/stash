package cc.ccwu.stash.core.model;

public class TripItemModel {
    public static final String RETURN_PENDING = "pending";
    public static final String RETURN_PACKED = "packed";
    public static final String RETURN_CONSUMED = "consumed";

    private String id;
    private String tripId;
    private String spaceId;
    private String name;
    private int qty;
    private String note;
    private String targetBoxId;
    private String originBoxId;
    private int packedQty;
    private boolean skipped;
    private String returnStatus;
    private int sortOrder;
    private long createdAt;
    private long updatedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getTripId() {
        return tripId;
    }

    public void setTripId(String tripId) {
        this.tripId = tripId;
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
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

    public String getOriginBoxId() {
        return originBoxId;
    }

    public void setOriginBoxId(String originBoxId) {
        this.originBoxId = originBoxId;
    }

    public int getPackedQty() {
        return packedQty;
    }

    public void setPackedQty(int packedQty) {
        this.packedQty = packedQty;
    }

    public boolean isSkipped() {
        return skipped;
    }

    public void setSkipped(boolean skipped) {
        this.skipped = skipped;
    }

    public String getReturnStatus() {
        return returnStatus;
    }

    public void setReturnStatus(String returnStatus) {
        this.returnStatus = returnStatus;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public void setSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public long getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(long createdAt) {
        this.createdAt = createdAt;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
