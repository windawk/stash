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
                .andExpect(jsonPath("$.boxes.length()").value(2))
                .andExpect(jsonPath("$.boxes[?(@.containerType == 'carry')].code").value(org.hamcrest.Matchers.hasItem("随身")))
                .andExpect(jsonPath("$.boxes[?(@.id == 'box_01')].roomId").value(org.hamcrest.Matchers.hasItem("room_free")))
                .andExpect(jsonPath("$.boxes[?(@.id == 'box_01')].code").value(org.hamcrest.Matchers.hasItem("01")))
                .andExpect(jsonPath("$.boxes[?(@.id == 'box_01')].containerType").value(org.hamcrest.Matchers.hasItem("ctype_drybox")))
                .andExpect(jsonPath("$.boxes[?(@.id == 'box_01')].note").value(org.hamcrest.Matchers.hasItem("书桌下方右侧")))
                .andExpect(jsonPath("$.boxes[?(@.id == 'box_01')].photoUrl").value(org.hamcrest.Matchers.hasItem(uploadedPhotoUrl)))
                .andExpect(jsonPath("$.containerTypes[?(@.id == 'ctype_drybox')].label").value(org.hamcrest.Matchers.hasItem("防潮箱")))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andReturn();

        // Built-in carry box cannot be deleted
        String carryBoxId = "box_carry_" + objectMapper.readTree(spaceGet.getResponse().getContentAsString())
                .get("space").get("id").asText();
        mockMvc.perform(delete("/api/spaces/" + spaceCode + "/boxes/" + carryBoxId)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());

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

    @Test
    void tripModeFullLifecycleFlow() throws Exception {
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "trip_tester",
                                "password", "pass1234"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.get("token").asText();
        String spaceCode = regJson.get("activeBundle").get("space").get("code").asText();

        // Setup home boxes + carry bags
        for (Map<String, String> boxSpec : List.of(
                Map.of("id", "home_drawer", "containerType", "drawer", "roomId", "room_study", "note", "书桌抽屉"),
                Map.of("id", "home_wardrobe", "containerType", "wardrobe", "roomId", "room_bedroom", "note", "主卧衣柜"),
                Map.of("id", "bag_backpack", "containerType", "backpack", "roomId", "room_free", "note", "黑色双肩包"),
                Map.of("id", "bag_suitcase", "containerType", "suitcase", "roomId", "room_free", "note", "24寸登机箱")
        )) {
            mockMvc.perform(put("/api/spaces/" + spaceCode + "/boxes/" + boxSpec.get("id"))
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(boxSpec)))
                    .andExpect(status().isOk());
        }

        // Seed home items: 充电宝 x1 in home_drawer, 换洗T恤 x5 in home_wardrobe
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/items/batch")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(
                                        Map.of("id", "inv_powerbank", "boxId", "home_drawer", "name", "充电宝", "qty", 1, "note", "2万毫安"),
                                        Map.of("id", "inv_tshirt", "boxId", "home_wardrobe", "name", "换洗T恤", "qty", 5, "note", "")
                                )
                        ))))
                .andExpect(status().isOk());

        // 1. Create trip template "回益阳"
        mockMvc.perform(put("/api/spaces/" + spaceCode + "/trips/templates/tpl_yiyang")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "回益阳",
                                "emoji", "🚄",
                                "bagBoxIds", List.of("bag_backpack", "bag_suitcase"),
                                "items", List.of(
                                        Map.of("id", "t1", "name", "充电宝", "qty", 1, "note", "2万毫安", "targetBoxId", "bag_backpack"),
                                        Map.of("id", "t2", "name", "换洗T恤", "qty", 2, "note", "", "targetBoxId", "bag_suitcase"),
                                        Map.of("id", "t3", "name", "一次性内裤", "qty", 3, "note", "", "targetBoxId", "bag_suitcase")
                                )
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.template.name").value("回益阳"))
                .andExpect(jsonPath("$.template.items.length()").value(3));

        // 2. Start trip from template
        MvcResult createTripRes = mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("templateId", "tpl_yiyang"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trip.phase").value("packing"))
                .andExpect(jsonPath("$.trip.items.length()").value(3))
                .andReturn();
        JsonNode tripJson = objectMapper.readTree(createTripRes.getResponse().getContentAsString()).get("trip");
        String tripId = tripJson.get("id").asText();
        String tiPowerbank = tripJson.get("items").get(0).get("id").asText();
        String tiTshirt = tripJson.get("items").get(1).get("id").asText();
        String tiUnderwear = tripJson.get("items").get(2).get("id").asText();

        // 3. Add ad-hoc item & mark it skipped ("本次不带")
        MvcResult addAdhocRes = mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(Map.of("name", "雨伞", "qty", 1, "note", "", "targetBoxId", "bag_backpack"))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items.length()").value(4))
                .andReturn();
        String tiUmbrella = objectMapper.readTree(addAdhocRes.getResponse().getContentAsString())
                .get("trip").get("items").get(3).get("id").asText();

        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiUmbrella)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("skipped", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items[3].skipped").value(true));

        // 4. Pack all 3 active items (real inventory movement + split + creation)
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiPowerbank + "/pack")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items[0].originBoxId").value("home_drawer"))
                .andExpect(jsonPath("$.trip.items[0].packedQty").value(1));

        mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiTshirt + "/pack")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items[1].originBoxId").value("home_wardrobe"))
                .andExpect(jsonPath("$.trip.items[1].packedQty").value(2));

        mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiUnderwear + "/pack")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.spaceItems[?(@.name == '一次性内裤')].boxId").value(org.hamcrest.Matchers.hasItem("bag_suitcase")));

        // Verify home_wardrobe has 3 T-shirts remaining and bag_suitcase has 2 T-shirts
        mockMvc.perform(get("/api/spaces/" + spaceCode).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.boxId == 'home_wardrobe' && @.name == '换洗T恤')].qty").value(org.hamcrest.Matchers.hasItem(3)))
                .andExpect(jsonPath("$.items[?(@.boxId == 'bag_suitcase' && @.name == '换洗T恤')].qty").value(org.hamcrest.Matchers.hasItem(2)))
                .andExpect(jsonPath("$.items[?(@.boxId == 'bag_backpack' && @.name == '充电宝')].qty").value(org.hamcrest.Matchers.hasItem(1)));

        // 5. Switch to returning phase
        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/trips/" + tripId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phase", "returning"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.phase").value("returning"));

        // Mark 充电宝 & 换洗T恤 as packed for return; mark 一次性内裤 as consumed (auto-deducted from suitcase!)
        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiPowerbank)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("returnStatus", "packed"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items[0].returnStatus").value("packed"));

        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiTshirt)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("returnStatus", "packed"))))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/spaces/" + spaceCode + "/trips/" + tripId + "/items/" + tiUnderwear)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("returnStatus", "consumed"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.items[2].returnStatus").value("consumed"))
                .andExpect(jsonPath("$.spaceItems[?(@.name == '一次性内裤')]").isEmpty());

        // 6. Complete trip and restore 充电宝 & 换洗T恤 back to their origin boxes (auto-merging 换洗T恤 back to qty=5!)
        mockMvc.perform(post("/api/spaces/" + spaceCode + "/trips/" + tripId + "/complete")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "restoreTripItemIds", List.of(tiPowerbank, tiTshirt)
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trip.phase").value("completed"))
                .andExpect(jsonPath("$.restoredCount").value(2))
                .andExpect(jsonPath("$.spaceItems[?(@.boxId == 'home_drawer' && @.name == '充电宝')].qty").value(org.hamcrest.Matchers.hasItem(1)))
                .andExpect(jsonPath("$.spaceItems[?(@.boxId == 'home_wardrobe' && @.name == '换洗T恤')].qty").value(org.hamcrest.Matchers.hasItem(5)))
                .andExpect(jsonPath("$.spaceItems[?(@.boxId == 'bag_suitcase' && @.name == '换洗T恤')]").isEmpty());

        // Verify workspace now has no active trip and 1 recent trip
        mockMvc.perform(get("/api/spaces/" + spaceCode + "/trips")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.templates.length()").value(1))
                .andExpect(jsonPath("$.activeTrip").doesNotExist())
                .andExpect(jsonPath("$.recentTrips.length()").value(1));
    }
}
