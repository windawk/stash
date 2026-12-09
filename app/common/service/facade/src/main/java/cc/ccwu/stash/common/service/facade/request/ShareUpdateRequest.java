package cc.ccwu.stash.common.service.facade.request;

public class ShareUpdateRequest {
    private Boolean shareEnabled;
    private Boolean rotateCode;

    public Boolean getShareEnabled() {
        return shareEnabled;
    }

    public void setShareEnabled(Boolean shareEnabled) {
        this.shareEnabled = shareEnabled;
    }

    public Boolean getRotateCode() {
        return rotateCode;
    }

    public void setRotateCode(Boolean rotateCode) {
        this.rotateCode = rotateCode;
    }
}
