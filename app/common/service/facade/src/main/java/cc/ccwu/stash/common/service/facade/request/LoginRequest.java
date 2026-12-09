package cc.ccwu.stash.common.service.facade.request;

public class LoginRequest {
    private String username;
    private String password;
    private String attachSpaceCode;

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

    public String getAttachSpaceCode() {
        return attachSpaceCode;
    }

    public void setAttachSpaceCode(String attachSpaceCode) {
        this.attachSpaceCode = attachSpaceCode;
    }
}
