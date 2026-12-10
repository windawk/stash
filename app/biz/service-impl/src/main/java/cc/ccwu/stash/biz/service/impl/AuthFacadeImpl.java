package cc.ccwu.stash.biz.service.impl;

import cc.ccwu.stash.biz.service.impl.converter.SpaceFacadeConverter;
import cc.ccwu.stash.biz.shared.security.SessionManager;
import cc.ccwu.stash.biz.shared.template.ServiceTemplate;
import cc.ccwu.stash.common.service.facade.api.AuthFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.request.ChangePasswordRequest;
import cc.ccwu.stash.common.service.facade.request.LoginRequest;
import cc.ccwu.stash.common.service.facade.request.RegisterRequest;
import cc.ccwu.stash.common.service.facade.result.AuthProfileResult;
import cc.ccwu.stash.common.service.facade.result.AuthSessionResult;
import cc.ccwu.stash.common.service.facade.result.BaseResult;
import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import cc.ccwu.stash.common.util.security.PasswordHasher;
import cc.ccwu.stash.common.util.text.TextNormalizer;
import cc.ccwu.stash.core.model.ContainerTypeModel;
import cc.ccwu.stash.core.model.RoomModel;
import cc.ccwu.stash.core.model.SpaceBundleModel;
import cc.ccwu.stash.core.model.SpaceMemberModel;
import cc.ccwu.stash.core.model.SpaceModel;
import cc.ccwu.stash.core.model.SpaceSummaryModel;
import cc.ccwu.stash.core.model.UserModel;
import cc.ccwu.stash.core.model.enums.SpaceRoleEnum;
import cc.ccwu.stash.core.service.domain.SpaceDomainService;
import cc.ccwu.stash.core.service.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthFacadeImpl implements AuthFacade {

    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-zA-Z0-9_\\-\\u4e00-\\u9fa5]+$");

    private final UserRepository userRepository;
    private final SpaceDomainService spaceDomainService;
    private final SessionManager sessionManager;
    private final ServiceTemplate serviceTemplate;

    public AuthFacadeImpl(UserRepository userRepository,
                          SpaceDomainService spaceDomainService,
                          SessionManager sessionManager,
                          ServiceTemplate serviceTemplate) {
        this.userRepository = userRepository;
        this.spaceDomainService = spaceDomainService;
        this.sessionManager = sessionManager;
        this.serviceTemplate = serviceTemplate;
    }

    @Override
    public AuthUserDTO resolveAuthUser(String bearerToken) {
        SessionManager.AuthenticatedUser user = sessionManager.resolveUser(bearerToken);
        return user == null ? null : new AuthUserDTO(user.userId(), user.username());
    }

    @Override
    @Transactional
    public AuthSessionResult register(RegisterRequest req) {
        return serviceTemplate.execute("auth.register", () -> {
            String username = validateUsername(req != null ? req.getUsername() : null);
            String password = validatePassword(req != null ? req.getPassword() : null);
            String usernameLower = username.toLowerCase();

            if (userRepository.findByUsernameLower(usernameLower) != null) {
                throw new BizException(ErrorCodeEnum.USERNAME_EXISTS);
            }

            long now = System.currentTimeMillis();
            String userId = UUID.randomUUID().toString();

            UserModel user = new UserModel();
            user.setId(userId);
            user.setUsername(username);
            user.setUsernameLower(usernameLower);
            user.setPasswordHash(PasswordHasher.hash(password));
            user.setCreatedAt(now);
            user.setUpdatedAt(now);
            userRepository.create(user);

            String token = sessionManager.createSession(userId, username, now);

            SpaceModel activeSpace = null;
            String claimCode = req.getClaimSpaceCode() == null ? "" : req.getClaimSpaceCode().trim().toUpperCase();
            if (!claimCode.isEmpty()) {
                SpaceModel candidate = spaceDomainService.findByRawCode(claimCode);
                if (candidate != null) {
                    if (!candidate.hasOwner()) {
                        spaceDomainService.claimOwnership(candidate.getId(), userId, now);
                        activeSpace = spaceDomainService.findByRawCode(candidate.getCode());
                    } else if (candidate.canAccess(userId, null)) {
                        spaceDomainService.addMemberIfAbsent(userId, candidate.getId(), SpaceRoleEnum.VIEWER, now);
                        activeSpace = candidate;
                    }
                }
            }

            if (activeSpace == null) {
                RegisterRequest.InitialSpaceDTO init = req.getInitialSpace();
                String spaceName = (init != null && !TextNormalizer.isBlank(init.getName()))
                        ? init.getName()
                        : username + " 的收纳";
                activeSpace = spaceDomainService.createSpace(
                        spaceName,
                        init != null ? SpaceFacadeConverter.toRoomModels(init.getRooms()) : null,
                        null,
                        init != null ? SpaceFacadeConverter.toBoxModels(init.getBoxes()) : null,
                        init != null ? SpaceFacadeConverter.toItemModels(init.getItems()) : null,
                        init != null && Boolean.TRUE.equals(init.getSample()),
                        userId,
                        now
                );
            }

            SpaceMemberModel membership = spaceDomainService.findMembership(userId, activeSpace.getId());
            SpaceBundleModel activeBundle = spaceDomainService.loadBundle(activeSpace, userId, membership);
            List<SpaceSummaryModel> spaces = spaceDomainService.listUserSpaces(userId);

            AuthSessionResult result = new AuthSessionResult();
            result.setToken(token);
            result.setUser(new AuthUserDTO(userId, username));
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaces));
            result.setActiveBundle(SpaceFacadeConverter.toBundleDTO(activeBundle));
            return result;
        });
    }

    @Override
    @Transactional
    public AuthSessionResult login(LoginRequest req) {
        return serviceTemplate.execute("auth.login", () -> {
            String username = TextNormalizer.trimOrEmpty(req != null ? req.getUsername() : null);
            String password = req == null || req.getPassword() == null ? "" : req.getPassword();
            if (username.isEmpty() || password.isEmpty()) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "请输入用户名和密码");
            }

            UserModel user = userRepository.findByUsernameLower(username.toLowerCase());
            if (user == null || !PasswordHasher.verify(password, user.getPasswordHash())) {
                throw new BizException(ErrorCodeEnum.INVALID_CREDENTIALS);
            }

            long now = System.currentTimeMillis();
            String token = sessionManager.createSession(user.getId(), user.getUsername(), now);

            String attachCode = req.getAttachSpaceCode() == null ? "" : req.getAttachSpaceCode().trim().toUpperCase();
            if (!attachCode.isEmpty()) {
                SpaceModel candidate = spaceDomainService.findByRawCode(attachCode);
                if (candidate != null && candidate.canAccess(user.getId(), null)) {
                    SpaceMemberModel existingMember = spaceDomainService.findMembership(user.getId(), candidate.getId());
                    if (existingMember == null) {
                        if (!candidate.hasOwner() && !candidate.isSample()) {
                            spaceDomainService.claimOwnership(candidate.getId(), user.getId(), now);
                        } else if (candidate.hasOwner()) {
                            spaceDomainService.addMemberIfAbsent(user.getId(), candidate.getId(), SpaceRoleEnum.VIEWER, now);
                        }
                    }
                }
            }

            List<SpaceSummaryModel> spaces = spaceDomainService.listUserSpaces(user.getId());
            if (spaces.isEmpty()) {
                spaceDomainService.createSpace(
                        user.getUsername() + " 的收纳",
                        RoomModel.DEFAULT_ROOMS,
                        ContainerTypeModel.DEFAULT_TYPES,
                        Collections.emptyList(),
                        Collections.emptyList(),
                        false,
                        user.getId(),
                        now
                );
                spaces = spaceDomainService.listUserSpaces(user.getId());
            }

            SpaceModel firstSpace = spaceDomainService.findByRawCode(spaces.get(0).getCode());
            SpaceMemberModel membership = spaceDomainService.findMembership(user.getId(), firstSpace.getId());
            SpaceBundleModel activeBundle = spaceDomainService.loadBundle(firstSpace, user.getId(), membership);

            AuthSessionResult result = new AuthSessionResult();
            result.setToken(token);
            result.setUser(new AuthUserDTO(user.getId(), user.getUsername()));
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaces));
            result.setActiveBundle(SpaceFacadeConverter.toBundleDTO(activeBundle));
            return result;
        });
    }

    @Override
    public AuthProfileResult me(AuthUserDTO authUser) {
        return serviceTemplate.execute("auth.me", () -> {
            if (authUser == null) {
                throw new BizException(ErrorCodeEnum.UNAUTHORIZED);
            }
            AuthProfileResult result = new AuthProfileResult();
            result.setUser(authUser);
            result.setSpaces(SpaceFacadeConverter.toSummaryDTOs(spaceDomainService.listUserSpaces(authUser.id())));
            return result;
        });
    }

    @Override
    public BaseResult logout(String bearerToken) {
        return serviceTemplate.execute("auth.logout", () -> {
            sessionManager.revoke(bearerToken);
            return BaseResult.success();
        });
    }

    @Override
    @Transactional
    public BaseResult changePassword(AuthUserDTO authUser, ChangePasswordRequest req) {
        return serviceTemplate.execute("auth.changePassword", () -> {
            if (authUser == null) {
                throw new BizException(ErrorCodeEnum.UNAUTHORIZED, "请先登录");
            }
            String newPassword = validatePassword(req != null ? req.getNewPassword() : null);
            UserModel user = userRepository.findById(authUser.id());
            if (user == null) {
                throw new BizException(ErrorCodeEnum.UNAUTHORIZED);
            }
            String currentPassword = req != null && req.getCurrentPassword() != null ? req.getCurrentPassword() : "";
            if (!PasswordHasher.verify(currentPassword, user.getPasswordHash())) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "当前密码不正确");
            }
            userRepository.updatePassword(authUser.id(), PasswordHasher.hash(newPassword), System.currentTimeMillis());
            return BaseResult.success();
        });
    }

    private String validateUsername(String raw) {
        String username = TextNormalizer.trimOrEmpty(raw);
        if (username.length() < 2 || username.length() > 24) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "用户名长度需为 2~24 个字符");
        }
        if (!USERNAME_PATTERN.matcher(username).matches()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "用户名仅支持中文、字母、数字、下划线和短横线");
        }
        return username;
    }

    private String validatePassword(String raw) {
        String password = raw == null ? "" : raw;
        if (password.length() < 4 || password.length() > 64) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "密码长度需为 4~64 位");
        }
        return password;
    }
}
