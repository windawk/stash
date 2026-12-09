package cc.ccwu.stash.common.service.facade.api;

import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.request.ChangePasswordRequest;
import cc.ccwu.stash.common.service.facade.request.LoginRequest;
import cc.ccwu.stash.common.service.facade.request.RegisterRequest;
import cc.ccwu.stash.common.service.facade.result.AuthProfileResult;
import cc.ccwu.stash.common.service.facade.result.AuthSessionResult;
import cc.ccwu.stash.common.service.facade.result.BaseResult;

public interface AuthFacade {

    AuthUserDTO resolveAuthUser(String bearerToken);

    AuthSessionResult register(RegisterRequest request);

    AuthSessionResult login(LoginRequest request);

    AuthProfileResult me(AuthUserDTO authUser);

    BaseResult logout(String bearerToken);

    BaseResult changePassword(AuthUserDTO authUser, ChangePasswordRequest request);
}
