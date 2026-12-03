<?php
declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use PDO;
use RuntimeException;

class GroupService
{
    private static bool $schemaChecked = false;

    public static function ensureSchema(): void
    {
        if (self::$schemaChecked) {
            return;
        }
        try {
            $db = Database::getConnection();
            $db->exec("
                CREATE TABLE IF NOT EXISTS `fv_sensor_groups` (
                    `id` VARCHAR(36) NOT NULL,
                    `name` VARCHAR(100) NOT NULL,
                    `description` TEXT NULL,
                    `beta_config_id` VARCHAR(36) NULL,
                    `stable_config_id` VARCHAR(36) NULL,
                    `created_by_admin_id` VARCHAR(36) NULL,
                    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    UNIQUE KEY `uk_group_name` (`name`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");

            $db->exec("
                CREATE TABLE IF NOT EXISTS `fv_sensor_group_members` (
                    `id` VARCHAR(36) NOT NULL,
                    `group_id` VARCHAR(36) NOT NULL,
                    `device_id_pk` VARCHAR(36) NOT NULL,
                    `added_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    UNIQUE KEY `uk_device_group_member` (`device_id_pk`),
                    KEY `idx_group_members_group` (`group_id`),
                    CONSTRAINT `fk_group_member_group` FOREIGN KEY (`group_id`) REFERENCES `fv_sensor_groups` (`id`) ON DELETE CASCADE,
                    CONSTRAINT `fk_group_member_device` FOREIGN KEY (`device_id_pk`) REFERENCES `fv_registered_devices` (`id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");
            self::$schemaChecked = true;
        } catch (\Throwable $e) {
            error_log('GroupService ensureSchema failed: ' . $e->getMessage());
        }
    }

    public static function listGroups(): array
    {
        self::ensureSchema();
        $db = Database::getConnection();

        $groups = $db->query('
            SELECT g.*,
                   bc.config_version AS beta_config_version,
                   bc.original_file_name AS beta_file_name,
                   sc.config_version AS stable_config_version,
                   sc.original_file_name AS stable_file_name
            FROM fv_sensor_groups g
            LEFT JOIN fv_global_sensor_configurations bc ON g.beta_config_id = bc.id
            LEFT JOIN fv_global_sensor_configurations sc ON g.stable_config_id = sc.id
            ORDER BY g.created_at DESC
        ')->fetchAll();

        $membersStmt = $db->query('
            SELECT m.group_id, m.added_at, d.id AS device_pk, d.device_id, d.status, d.hardware_model, d.sensor_version
            FROM fv_sensor_group_members m
            INNER JOIN fv_registered_devices d ON m.device_id_pk = d.id
            ORDER BY d.device_id ASC
        ');
        $membersByGroup = [];
        foreach ($membersStmt->fetchAll() as $row) {
            $membersByGroup[$row['group_id']][] = $row;
        }

        foreach ($groups as &$g) {
            $g['members'] = $membersByGroup[$g['id']] ?? [];
            $g['member_count'] = count($g['members']);
        }

        return $groups;
    }

    public static function getGroupForDevice(string $devicePk): ?array
    {
        self::ensureSchema();
        $db = Database::getConnection();
        $stmt = $db->prepare('
            SELECT g.*
            FROM fv_sensor_group_members m
            INNER JOIN fv_sensor_groups g ON m.group_id = g.id
            WHERE m.device_id_pk = :device_pk
            LIMIT 1
        ');
        $stmt->execute(['device_pk' => $devicePk]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function listRegisteredSensorsWithGroup(): array
    {
        self::ensureSchema();
        $db = Database::getConnection();
        return $db->query('
            SELECT d.id, d.device_id, d.status, d.hardware_model, d.sensor_version,
                   m.group_id, g.name AS group_name
            FROM fv_registered_devices d
            LEFT JOIN fv_sensor_group_members m ON d.id = m.device_id_pk
            LEFT JOIN fv_sensor_groups g ON m.group_id = g.id
            ORDER BY d.device_id ASC
        ')->fetchAll();
    }

    public static function createGroup(array $data, string $adminId): array
    {
        self::ensureSchema();
        $name = trim((string)($data['name'] ?? ''));
        if ($name === '') {
            throw new RuntimeException('Group name is required.');
        }

        $description = isset($data['description']) ? trim((string)$data['description']) : null;
        $betaConfigId = !empty($data['betaConfigId']) ? trim((string)$data['betaConfigId']) : null;
        $stableConfigId = !empty($data['stableConfigId']) ? trim((string)$data['stableConfigId']) : null;
        $sensorIds = is_array($data['sensorIds'] ?? null) ? array_values(array_unique(array_filter(array_map('strval', $data['sensorIds'])))) : [];

        $db = Database::getConnection();
        $db->beginTransaction();
        try {
            $dup = $db->prepare('SELECT id FROM fv_sensor_groups WHERE name = :name LIMIT 1');
            $dup->execute(['name' => $name]);
            if ($dup->fetch()) {
                throw new RuntimeException("A group named '{$name}' already exists.");
            }

            $groupId = bin2hex(random_bytes(16));
            $ins = $db->prepare('
                INSERT INTO fv_sensor_groups
                (id, name, description, beta_config_id, stable_config_id, created_by_admin_id, created_at, updated_at)
                VALUES (:id, :name, :desc, :beta_id, :stable_id, :admin_id, NOW(), NOW())
            ');
            $ins->execute([
                'id' => $groupId,
                'name' => $name,
                'desc' => $description,
                'beta_id' => $betaConfigId,
                'stable_id' => $stableConfigId,
                'admin_id' => $adminId
            ]);

            self::syncGroupMembers($db, $groupId, $sensorIds);

            $db->commit();

            AuditService::log($adminId, 'CREATE_SENSOR_GROUP', 'SENSOR_GROUP', $groupId, [
                'name' => $name,
                'sensor_count' => count($sensorIds),
                'beta_config_id' => $betaConfigId,
                'stable_config_id' => $stableConfigId
            ]);

            return ['id' => $groupId, 'name' => $name];
        } catch (\Throwable $e) {
            $db->rollBack();
            throw $e;
        }
    }

    public static function updateGroup(string $groupId, array $data, string $adminId): array
    {
        self::ensureSchema();
        $db = Database::getConnection();

        $existingStmt = $db->prepare('SELECT * FROM fv_sensor_groups WHERE id = :id LIMIT 1');
        $existingStmt->execute(['id' => $groupId]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            throw new RuntimeException('Sensor group not found.');
        }

        $name = isset($data['name']) ? trim((string)$data['name']) : $existing['name'];
        if ($name === '') {
            throw new RuntimeException('Group name cannot be empty.');
        }

        $description = array_key_exists('description', $data) ? trim((string)$data['description']) : $existing['description'];
        $betaConfigId = array_key_exists('betaConfigId', $data)
            ? (!empty($data['betaConfigId']) ? trim((string)$data['betaConfigId']) : null)
            : $existing['beta_config_id'];
        $stableConfigId = array_key_exists('stableConfigId', $data)
            ? (!empty($data['stableConfigId']) ? trim((string)$data['stableConfigId']) : null)
            : $existing['stable_config_id'];

        $db->beginTransaction();
        try {
            $dup = $db->prepare('SELECT id FROM fv_sensor_groups WHERE name = :name AND id != :id LIMIT 1');
            $dup->execute(['name' => $name, 'id' => $groupId]);
            if ($dup->fetch()) {
                throw new RuntimeException("Another group named '{$name}' already exists.");
            }

            $upd = $db->prepare('
                UPDATE fv_sensor_groups
                SET name = :name, description = :desc, beta_config_id = :beta_id, stable_config_id = :stable_id, updated_at = NOW()
                WHERE id = :id
            ');
            $upd->execute([
                'id' => $groupId,
                'name' => $name,
                'desc' => $description,
                'beta_id' => $betaConfigId,
                'stable_id' => $stableConfigId
            ]);

            if (array_key_exists('sensorIds', $data) && is_array($data['sensorIds'])) {
                $sensorIds = array_values(array_unique(array_filter(array_map('strval', $data['sensorIds']))));
                self::syncGroupMembers($db, $groupId, $sensorIds);
            }

            $db->commit();

            AuditService::log($adminId, 'UPDATE_SENSOR_GROUP', 'SENSOR_GROUP', $groupId, [
                'name' => $name,
                'beta_config_id' => $betaConfigId,
                'stable_config_id' => $stableConfigId
            ]);

            return ['id' => $groupId, 'name' => $name];
        } catch (\Throwable $e) {
            $db->rollBack();
            throw $e;
        }
    }

    public static function deleteGroup(string $groupId, string $adminId): bool
    {
        self::ensureSchema();
        $db = Database::getConnection();

        $stmt = $db->prepare('SELECT name FROM fv_sensor_groups WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $groupId]);
        $group = $stmt->fetch();
        if (!$group) {
            return false;
        }

        $del = $db->prepare('DELETE FROM fv_sensor_groups WHERE id = :id');
        $del->execute(['id' => $groupId]);

        AuditService::log($adminId, 'DELETE_SENSOR_GROUP', 'SENSOR_GROUP', $groupId, [
            'name' => $group['name']
        ]);

        return true;
    }

    public static function removeSensorFromGroup(string $groupId, string $devicePk, string $adminId): bool
    {
        self::ensureSchema();
        $db = Database::getConnection();
        $del = $db->prepare('DELETE FROM fv_sensor_group_members WHERE group_id = :gid AND device_id_pk = :did');
        $del->execute(['gid' => $groupId, 'did' => $devicePk]);

        if ($del->rowCount() > 0) {
            AuditService::log($adminId, 'REMOVE_SENSOR_FROM_GROUP', 'SENSOR_GROUP', $groupId, [
                'device_pk' => $devicePk
            ]);
            return true;
        }
        return false;
    }

    private static function syncGroupMembers(PDO $db, string $groupId, array $sensorIds): void
    {
        // Clear existing members of this group
        $clear = $db->prepare('DELETE FROM fv_sensor_group_members WHERE group_id = :gid');
        $clear->execute(['gid' => $groupId]);

        if (empty($sensorIds)) {
            return;
        }

        // Remove selected sensors from any previous group so each sensor belongs to at most 1 group
        $placeholders = implode(',', array_fill(0, count($sensorIds), '?'));
        $removePrev = $db->prepare("DELETE FROM fv_sensor_group_members WHERE device_id_pk IN ({$placeholders})");
        $removePrev->execute($sensorIds);

        $ins = $db->prepare('
            INSERT INTO fv_sensor_group_members (id, group_id, device_id_pk, added_at)
            VALUES (:id, :gid, :did, NOW())
        ');
        foreach ($sensorIds as $did) {
            $ins->execute([
                'id' => bin2hex(random_bytes(16)),
                'gid' => $groupId,
                'did' => $did
            ]);
        }
    }
}
