package cc.ccwu.stash.bootstrap;

import cc.ccwu.stash.common.util.security.PasswordHasher;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = StashBootstrapApplication.class)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StashApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void healthEndpointReturnsOkAndTraceHeader() throws Exception {
        mockMvc.perform(get("/api/health").header("X-Trace-Id", "trace-sofa-001"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Trace-Id", "trace-sofa-001"))
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.service").value("stash-java"));
    }

    @Test
    void passwordHasherProducesCompatiblePbkdf2Format() {
        String encoded = PasswordHasher.hash("secret1234");
        assertThat(encoded).startsWith("pbkdf2$100000$");
        assertThat(encoded.split("\\$")).hasSize(4);
        assertThat(PasswordHasher.verify("secret1234", encoded)).isTrue();
        assertThat(PasswordHasher.verify("wrongpass", encoded)).isFalse();
    }

    @Test
    void fullAuthSpaceBoxItemOptimisticLockAndSecurityFlow() throws Exception {
        // 0. Unauthenticated space access must be rejected with 401 STASH_4010
        mockMvc.perform(post("/api/spaces")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "未登录空间"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("STASH_4010"));

        // 1. Register user A
        MvcResult regA = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "alice_sofa",
                                "password", "pass1234"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.user.username").value("alice_sofa"))
                .andExpect(jsonPath("$.spaces.length()").value(1))
                .andExpect(jsonPath("$.activeBundle.space.isOwner").value(true))
                .andExpect(jsonPath("$.activeBundle.rooms[?(@.id == 'room_free')].name").value(org.hamcrest.Matchers.hasItem("自由区域")))
                .andExpect(jsonPath("$.activeBundle.containerTypes[?(@.id == 'backpack')].label").value(org.hamcrest.Matchers.hasItem("书包")))
                .andExpect(jsonPath("$.activeBundle.containerTypes[?(@.id == 'suitcase')].label").value(org.hamcrest.Matchers.hasItem("行李箱")))
                .andReturn();

        JsonNode regAJson = objectMapper.readTree(regA.getResponse().getContentAsString());
        String tokenA = regAJson.get("token").asText();
        String spaceCode = regAJson.get("activeBundle").get("space").get("code").asText();

        // Unauthenticated GET of a shared space is allowed in read-only viewer mode
        mockMvc.perform(get("/api/spaces/" + spaceCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.space.isOwner").value(false))
                .andExpect(jsonPath("$.space.role").value("viewer"));

        // Unauthenticated write to a shared space must be rejected with 401
        mockMvc.perform(patch("/api/spaces/" + spaceCode)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "未登录篡改"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("STASH_4010"));

        // Custom container types update & persistence
        mockMvc.perform(put("/api/spaces/" + spaceCode + "/container-types")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "containerTypes", List.of(
                                        Map.of("id", "box", "label", "收纳箱", "emoji", "📦"),
                                        Map.of("id", "backpack", "label", "书包", "emoji", "🎒"),
                                        Map.of("id", "suitcase", "label", "行李箱", "emoji", "🧳"),
                                        Map.of("id", "ctype_drybox", "label", "防潮箱", "emoji", "📷")
                                )
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.updatedAt").isNumber());

        // Duplicate username -> 409 + English i18n
        mockMvc.perform(post("/api/auth/register")
                        .header("Accept-Language", "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "ALICE_SOFA",
                                "password", "pass1234"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.ok").value(false))
                .andExpect(jsonPath("$.code").value("STASH_4090"))
                .andExpect(jsonPath("$.error").value("Username already exists, please choose another or sign in"));

        // 2. Rename space & upsert box with initial items
        mockMvc.perform(patch("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "杭州新家"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("杭州新家"));

        // Upload an optional photo and attach it to a box whose code is auto-allocated by backend ("01")
        MockMultipartFile photoFile = new MockMultipartFile(
                "file", "cabinet.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00}
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/media/upload")
                        .file(photoFile)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.url").isString())
                .andReturn();
        String uploadedPhotoUrl = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("url").asText();

        mockMvc.perform(get("/" + uploadedPhotoUrl))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/spaces/" + spaceCode + "/boxes/box_01")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "code", "IGNORED_CLIENT_CODE",
                                "name", "",
                                "containerType", "ctype_drybox",
                                "roomId", "room_free",
                                "note", "书桌下方右侧",
                                "photoUrl", uploadedPhotoUrl,
                                "status", "active",
                                "tags", List.of(),
                                "initialItems", List.of(Map.of(
                                        "id", "item_01",
                                        "name", "Type-C 数据线",
                                        "qty", 3,
                                        "photoUrl", uploadedPhotoUrl
                                ))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.code").value("01"));

        // 3. Batch upsert items
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/batch")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(Map.of(
                                        "id", "item_02",
                                        "boxId", "box_01",
                                        "name", "充电宝",
                                        "qty", 1
                                ))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        MvcResult spaceGet = mockMvc.perform(get("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.boxes.length()").value(1))
                .andExpect(jsonPath("$.boxes[0].roomId").value("room_free"))
                .andExpect(jsonPath("$.boxes[0].code").value("01"))
                .andExpect(jsonPath("$.boxes[0].containerType").value("ctype_drybox"))
                .andExpect(jsonPath("$.boxes[0].note").value("书桌下方右侧"))
                .andExpect(jsonPath("$.boxes[0].photoUrl").value(uploadedPhotoUrl))
                .andExpect(jsonPath("$.containerTypes[?(@.id == 'ctype_drybox')].label").value(org.hamcrest.Matchers.hasItem("防潮箱")))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andReturn();

        long currentVersion = objectMapper.readTree(spaceGet.getResponse().getContentAsString())
                .get("space").get("version").asLong();

        // 4. Optimistic locking check: stale version -> 409 STASH_4091
        mockMvc.perform(put("/api/spaces/" + spaceCode + "/state")
                        .header("Authorization", "Bearer " + tokenA)
                        .header("Accept-Language", "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "expectedVersion", currentVersion - 1,
                                "boxes", List.of(),
                                "items", List.of()
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STASH_4091"));

        mockMvc.perform(put("/api/spaces/" + spaceCode + "/state")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "expectedVersion", currentVersion,
                                "boxes", List.of(Map.of("id", "box_01", "code", "A01", "name", "数码箱")),
                                "items", List.of(Map.of("id", "item_01", "boxId", "box_01", "name", "充电器", "qty", 2))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.space.version").value(currentVersion + 1))
                .andExpect(jsonPath("$.items.length()").value(1));

        // 5. Register user B and verify anti-IDOR & sharing controls
        MvcResult regB = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "bob_sofa",
                                "password", "pass5678"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode regBJson = objectMapper.readTree(regB.getResponse().getContentAsString());
        String tokenB = regBJson.get("token").asText();
        String spaceCodeB = regBJson.get("activeBundle").get("space").get("code").asText();

        // Cross-space box injection -> 403
        mockMvc.perform(put("/api/spaces/" + spaceCodeB + "/items/evil_item")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "boxId", "box_01",
                                "name", "越权物品",
                                "qty", 1
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STASH_4030"));

        // Non-owner share update -> 403
        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/share")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shareEnabled", false))))
                .andExpect(status().isForbidden());

        // Owner disables sharing -> Bob gets 403
        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/share")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shareEnabled", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shareEnabled").value(false));

        mockMvc.perform(get("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // Re-enable -> Bob joins -> leaves
        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/share")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shareEnabled", true))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/spaces/" + spaceCode + "/join")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.space.isOwner").value(false))
                .andExpect(jsonPath("$.space.role").value("viewer"));

        // Joined viewer (Bob) cannot modify Alice's shared space -> 403
        mockMvc.perform(patch("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "访客试图改名"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STASH_4030"));

        mockMvc.perform(put("/api/spaces/" + spaceCode + "/boxes/evil_box")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "99", "containerType", "box", "roomId", "room_free"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STASH_4030"));

        mockMvc.perform(delete("/api/spaces/" + spaceCode + "/items/item_01")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STASH_4030"));

        mockMvc.perform(post("/api/spaces/" + spaceCode + "/leave")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        // Non-owner cannot delete Alice's space -> 403
        mockMvc.perform(delete("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // Owner deletes their own secondary space -> 200 & 404 afterwards
        MvcResult extraSpaceRes = mockMvc.perform(post("/api/spaces")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "待删空间"))))
                .andExpect(status().isCreated())
                .andReturn();
        String extraCode = objectMapper.readTree(extraSpaceRes.getResponse().getContentAsString())
                .get("space").get("code").asText();

        mockMvc.perform(delete("/api/spaces/" + extraCode)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        mockMvc.perform(get("/api/spaces/" + extraCode)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // 6. Delete item/box, change password, logout, re-login
        mockMvc.perform(delete("/api/spaces/" + spaceCode + "/items/item_01")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/spaces/" + spaceCode + "/boxes/box_01")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/password")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "pass1234",
                                "newPassword", "newpass999"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "alice_sofa",
                                "password", "newpass999"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        // 7. Verify soft-delete preserved rows with auto-increment id and delete_version = id
        Integer softDeletedSpaces = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_space WHERE share_code = ? AND is_deleted = 1 AND delete_version = id AND id > 0",
                Integer.class, extraCode
        );
        assertThat(softDeletedSpaces).isEqualTo(1);

        Integer softDeletedBoxes = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_box WHERE box_id = 'box_01' AND is_deleted = 1 AND delete_version = id AND id > 0",
                Integer.class
        );
        assertThat(softDeletedBoxes).isGreaterThanOrEqualTo(1);

        Integer softDeletedItems = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_item WHERE item_id = 'item_01' AND is_deleted = 1 AND delete_version = id AND id > 0",
                Integer.class
        );
        assertThat(softDeletedItems).isGreaterThanOrEqualTo(1);

        Integer softDeletedMembers = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_space_member WHERE is_deleted = 1 AND delete_version = id AND id > 0",
                Integer.class
        );
        assertThat(softDeletedMembers).isGreaterThanOrEqualTo(1);

        Integer softDeletedSessions = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_session WHERE is_deleted = 1 AND delete_version = id AND id > 0",
                Integer.class
        );
        assertThat(softDeletedSessions).isGreaterThanOrEqualTo(1);

        // 8. Verify operation audit logs recorded cleanly in stash_audit_log
        Integer auditCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_audit_log WHERE space_code = ? AND action IN ('space.rename', 'box.upsert', 'item.delete', 'box.delete')",
                Integer.class, spaceCode
        );
        assertThat(auditCount).isGreaterThanOrEqualTo(4);
    }

    @Test
    void itemMovePartialAndAutoMergeFlow() throws Exception {
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "mover_tester",
                                "password", "pass1234"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.get("token").asText();
        String spaceCode = regJson.get("activeBundle").get("space").get("code").asText();

        // Create 2 boxes
        mockMvc.perform(put("/api/spaces/" + spaceCode + "/boxes/mv_box_1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "containerType", "box",
                                "roomId", "room_free",
                                "note", "源箱"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/spaces/" + spaceCode + "/boxes/mv_box_2")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "containerType", "box",
                                "roomId", "room_free",
                                "note", "目标箱"
                        ))))
                .andExpect(status().isOk());

        // Seed 5号电池 (note="南孚", qty=10) in mv_box_1, and 5号电池 (note="备用", qty=2) in mv_box_2
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/batch")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(
                                        Map.of("id", "mv_item_src", "boxId", "mv_box_1", "name", "5号电池", "qty", 10, "note", "南孚"),
                                        Map.of("id", "mv_item_other_note", "boxId", "mv_box_2", "name", "5号电池", "qty", 2, "note", "备用")
                                )
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.merged").value(false));

        // 1. Partial move 3 items -> splits into a new item (does NOT merge with note="备用")
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/mv_item_src/move")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetBoxId", "mv_box_2",
                                "qty", 3,
                                "newItemId", "mv_item_split_1"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.split").value(true))
                .andExpect(jsonPath("$.merged").value(false))
                .andExpect(jsonPath("$.movedQty").value(3))
                .andExpect(jsonPath("$.sourceItem.id").value("mv_item_src"))
                .andExpect(jsonPath("$.sourceItem.qty").value(7))
                .andExpect(jsonPath("$.targetItem.id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.targetItem.boxId").value("mv_box_2"))
                .andExpect(jsonPath("$.targetItem.qty").value(3));

        // 2. Partial move 2 more items -> merges into mv_item_split_1 (3 + 2 = 5), source remains 5
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/mv_item_src/move")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetBoxId", "mv_box_2",
                                "qty", 2
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.split").value(true))
                .andExpect(jsonPath("$.merged").value(true))
                .andExpect(jsonPath("$.movedQty").value(2))
                .andExpect(jsonPath("$.sourceItem.qty").value(5))
                .andExpect(jsonPath("$.targetItem.id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.targetItem.qty").value(5));

        // 3. Invalid qty (> remaining 5) -> 400
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/mv_item_src/move")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetBoxId", "mv_box_2",
                                "qty", 99
                        ))))
                .andExpect(status().isBadRequest());

        // 4. Default full move (qty omitted) -> moves all remaining 5, merges into mv_item_split_1 (5 + 5 = 10), soft-deletes mv_item_src
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/mv_item_src/move")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetBoxId", "mv_box_2"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.split").value(false))
                .andExpect(jsonPath("$.merged").value(true))
                .andExpect(jsonPath("$.movedQty").value(5))
                .andExpect(jsonPath("$.sourceItem").doesNotExist())
                .andExpect(jsonPath("$.deletedItemId").value("mv_item_src"))
                .andExpect(jsonPath("$.targetItem.id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.targetItem.qty").value(10));

        Integer softDeletedSource = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stash_item WHERE item_id = 'mv_item_src' AND is_deleted = 1 AND delete_version = id",
                Integer.class
        );
        assertThat(softDeletedSource).isEqualTo(1);

        // 5. Adding identical item via batch -> auto-merges (10 + 3 = 13)
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/batch")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(
                                        Map.of("id", "mv_item_dup_add", "boxId", "mv_box_2", "name", "5号电池", "qty", 3, "note", "南孚")
                                )
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.merged").value(true))
                .andExpect(jsonPath("$.items[0].id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.items[0].qty").value(13));

        // 6. Editing mv_item_other_note so its note becomes "南孚" -> auto-merges into mv_item_split_1 (13 + 2 = 15)
        mockMvc.perform(put("/api/spaces/" + spaceCode + "/items/mv_item_other_note")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "boxId", "mv_box_2",
                                "name", "5号电池",
                                "qty", 2,
                                "note", "南孚"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.merged").value(true))
                .andExpect(jsonPath("$.item.id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.item.qty").value(15))
                .andExpect(jsonPath("$.deletedItemId").value("mv_item_other_note"));

        // Verify final space state has only 1 active item with qty 15 in mv_box_2
        mockMvc.perform(get("/api/spaces/" + spaceCode)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value("mv_item_split_1"))
                .andExpect(jsonPath("$.items[0].qty").value(15));
    }
}
