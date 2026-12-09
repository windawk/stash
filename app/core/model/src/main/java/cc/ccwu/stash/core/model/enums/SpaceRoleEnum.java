package cc.ccwu.stash.core.model.enums;

public enum SpaceRoleEnum {
    OWNER("owner"),
    EDITOR("editor"),
    GUEST("guest");

    private final String code;

    SpaceRoleEnum(String code) {
        this.code = code;
    }

    public String getCode() {
        return code;
    }

    public static SpaceRoleEnum fromCode(String code) {
        if (code == null) {
            return GUEST;
        }
        for (SpaceRoleEnum role : values()) {
            if (role.code.equalsIgnoreCase(code)) {
                return role;
            }
        }
        return EDITOR;
    }
}
