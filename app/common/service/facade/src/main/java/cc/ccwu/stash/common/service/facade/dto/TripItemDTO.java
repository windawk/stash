package cc.ccwu.stash.common.service.facade.dto;

public class TripItemDTO {
    private String id;
    private String name;
    private Integer qty;
    private String note;
    private String targetBoxId;
    private String originBoxId;
    private Integer packedQty;
    private Boolean skipped;
    private String returnStatus;
    private Integer sortOrder;
    private Long createdAt;
    private Long updatedAt;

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

    public Integer getQty() {
        return qty;
    }

    public void setQty(Integer qty) {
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

    public Integer getPackedQty() {
        return packedQty;
    }

    public void setPackedQty(Integer packedQty) {
        this.packedQty = packedQty;
    }

    public Boolean getSkipped() {
        return skipped;
    }

    public void setSkipped(Boolean skipped) {
        this.skipped = skipped;
    }

    public String getReturnStatus() {
        return returnStatus;
    }

    public void setReturnStatus(String returnStatus) {
        this.returnStatus = returnStatus;
    }

    public Integer getSortOrder() {
        return sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
    }

    public Long getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Long createdAt) {
        this.createdAt = createdAt;
    }

    public Long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
