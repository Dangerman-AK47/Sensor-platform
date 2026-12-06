<?php
declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use PDO;
use RuntimeException;

class SensorStatusService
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
                CREATE TABLE IF NOT EXISTS `fv_sensor_status_messages` (
                    `id` VARCHAR(36) NOT NULL,
                    `registered_device_id` VARCHAR(36) NOT NULL,
                    `device_id` VARCHAR(100) NOT NULL,
                    `message` TEXT NOT NULL,
                    `level` VARCHAR(30) NOT NULL DEFAULT 'INFO',
                    `ip_address` VARCHAR(45) NULL,
                    `metadata` JSON NULL,
                    `reported_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    KEY `idx_status_msg_device_id` (`device_id`),
                    KEY `idx_status_msg_reported_at` (`reported_at`),
                    CONSTRAINT `fk_status_msg_device` FOREIGN KEY (`registered_device_id`) REFERENCES `fv_registered_devices` (`id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");
            self::$schemaChecked = true;
        } catch (\Throwable $e) {
            error_log('SensorStatusService ensureSchema failed: ' . $e->getMessage());
        }
    }

    public static function recordStatusMessage(array $device, string $message, string $level = 'INFO', ?array $metadata = null, ?string $ip = null): array
    {
        self::ensureSchema();
        $message = trim($message);
        if ($message === '') {
            throw new RuntimeException('Status message cannot be empty.');
        }

        $level = strtoupper(trim($level ?: 'INFO'));
        if (strlen($level) > 30) {
            $level = substr($level, 0, 30);
        }

        $db = Database::getConnection();
        $id = bin2hex(random_bytes(16));
        $stmt = $db->prepare('
            INSERT INTO fv_sensor_status_messages
            (id, registered_device_id, device_id, message, level, ip_address, metadata, reported_at)
            VALUES (:id, :dev_pk, :device_id, :msg, :lvl, :ip, :meta, NOW())
        ');
        $stmt->execute([
            'id' => $id,
            'dev_pk' => $device['id'],
            'device_id' => $device['device_id'],
            'msg' => $message,
            'lvl' => $level,
            'ip' => $ip,
            'meta' => $metadata ? json_encode($metadata) : null
        ]);

        // Refresh device last_seen_at
        $upd = $db->prepare('UPDATE fv_registered_devices SET last_seen_at = NOW() WHERE id = :id');
        $upd->execute(['id' => $device['id']]);

        return [
            'id' => $id,
            'deviceId' => $device['device_id'],
            'message' => $message,
            'level' => $level,
            'reportedAt' => date('c')
        ];
    }

    /**
     * Lists all unique sensor IDs along with their latest status message, total count, and full message history.
     * Mirrors the grouped Registration History pattern.
     */
    public static function listGroupedSensorStatuses(?string $search = null, int $page = 1, int $perPage = 20): array
    {
        self::ensureSchema();
        $db = Database::getConnection();

        $where = [];
        $params = [];
        if (!empty($search)) {
            $where[] = '(d.device_id LIKE :search1 OR EXISTS (SELECT 1 FROM fv_sensor_status_messages sm WHERE sm.device_id = d.device_id AND sm.message LIKE :search2))';
            $q = '%' . trim($search) . '%';
            $params['search1'] = $q;
            $params['search2'] = $q;
        }
        $whereClause = !empty($where) ? 'WHERE ' . implode(' AND ', $where) : '';

        $countSql = "SELECT COUNT(DISTINCT d.device_id) FROM fv_registered_devices d {$whereClause}";
        $countStmt = $db->prepare($countSql);
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $offset = max(0, ($page - 1) * $perPage);

        $sensorsSql = "
            SELECT
                d.device_id,
                MAX(d.status) AS device_status,
                MAX(d.hardware_model) AS hardware_model,
                COUNT(m.id) AS total_messages,
                MAX(m.reported_at) AS latest_reported_at
            FROM fv_registered_devices d
            LEFT JOIN fv_sensor_status_messages m ON d.id = m.registered_device_id OR d.device_id = m.device_id
            {$whereClause}
            GROUP BY d.device_id
            ORDER BY (MAX(m.reported_at) IS NULL) ASC, latest_reported_at DESC, d.device_id ASC
            LIMIT {$perPage} OFFSET {$offset}
        ";
        $stmt = $db->prepare($sensorsSql);
        $stmt->execute($params);
        $grouped = $stmt->fetchAll();

        if (empty($grouped)) {
            return [
                'sensors' => [],
                'total' => $total,
                'page' => $page,
                'perPage' => $perPage,
                'totalPages' => (int)ceil($total / $perPage)
            ];
        }

        $deviceIds = array_column($grouped, 'device_id');
        $inPlaceholders = implode(',', array_fill(0, count($deviceIds), '?'));
        $msgSql = "
            SELECT *
            FROM fv_sensor_status_messages
            WHERE device_id IN ({$inPlaceholders})
            ORDER BY reported_at DESC
        ";
        $msgStmt = $db->prepare($msgSql);
        $msgStmt->execute($deviceIds);
        $allMsgs = $msgStmt->fetchAll();

        $msgsByDevice = [];
        foreach ($allMsgs as $m) {
            $msgsByDevice[$m['device_id']][] = $m;
        }

        $sensors = [];
        foreach ($grouped as $g) {
            $did = $g['device_id'];
            $devMsgs = $msgsByDevice[$did] ?? [];
            $latest = $devMsgs[0] ?? null;

            $sensors[] = [
                'device_id' => $did,
                'device_status' => $g['device_status'] ?? 'ACTIVE',
                'hardware_model' => $g['hardware_model'] ?? 'ESP32',
                'total_messages' => count($devMsgs),
                'latest_message' => $latest['message'] ?? null,
                'latest_level' => $latest['level'] ?? null,
                'latest_ip' => $latest['ip_address'] ?? null,
                'latest_reported_at' => $latest['reported_at'] ?? null,
                'messages' => $devMsgs
            ];
        }

        return [
            'sensors' => $sensors,
            'total' => $total,
            'page' => $page,
            'perPage' => $perPage,
            'totalPages' => (int)ceil($total / $perPage)
        ];
    }
}
