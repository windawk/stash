package cc.ccwu.stash.common.dal.dataobject;

import java.time.LocalDateTime;

public class TripItemDO {
    private Long id;
    private String tripItemId;
    private String tripId;
    private String spaceId;
    private String name;
    private int qty;
    private String note;
    private String targetBoxId;
    private String originBoxId;
    private int packedQty;
    private int isSkipped;
    private String returnStatus;
    private int sortOrder;
    private int isDeleted;
    private long deleteVersion;
    private LocalDateTime gmtCreate;
    private LocalDateTime gmtModified;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTripItemId() {
        return tripItemId;
    }

    public void setTripItemId(String tripItemId) {
        this.tripItemId = tripItemId;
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

    public int getIsSkipped() {
        return isSkipped;
    }

    public void setIsSkipped(int isSkipped) {
        this.isSkipped = isSkipped;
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

    public int getIsDeleted() {
        return isDeleted;
    }

    public void setIsDeleted(int isDeleted) {
        this.isDeleted = isDeleted;
    }

    public long getDeleteVersion() {
        return deleteVersion;
    }

    public void setDeleteVersion(long deleteVersion) {
        this.deleteVersion = deleteVersion;
    }

    public LocalDateTime getGmtCreate() {
        return gmtCreate;
    }

    public void setGmtCreate(LocalDateTime gmtCreate) {
        this.gmtCreate = gmtCreate;
    }

    public LocalDateTime getGmtModified() {
        return gmtModified;
    }

    public void setGmtModified(LocalDateTime gmtModified) {
        this.gmtModified = gmtModified;
    }
}
