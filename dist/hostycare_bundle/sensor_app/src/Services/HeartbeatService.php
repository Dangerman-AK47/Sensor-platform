<?php
declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use PDO;

class HeartbeatService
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
                CREATE TABLE IF NOT EXISTS `fv_sensor_heartbeat_events` (
                    `id` VARCHAR(36) NOT NULL,
                    `registered_device_id` VARCHAR(36) NOT NULL,
                    `device_id` VARCHAR(100) NOT NULL,
                    `ip_address` VARCHAR(45) NULL,
                    `received_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    KEY `idx_hb_device_id` (`device_id`),
                    KEY `idx_hb_received_at` (`received_at`),
                    CONSTRAINT `fk_hb_device` FOREIGN KEY (`registered_device_id`) REFERENCES `fv_registered_devices` (`id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");
            self::$schemaChecked = true;
        } catch (\Throwable $e) {
            error_log('HeartbeatService ensureSchema failed: ' . $e->getMessage());
        }
    }

    public static function recordHeartbeatEvent(array $device, ?string $ip = null): array
    {
        self::ensureSchema();
        $db = Database::getConnection();
        $id = bin2hex(random_bytes(16));

        $ins = $db->prepare('
            INSERT INTO fv_sensor_heartbeat_events
            (id, registered_device_id, device_id, ip_address, received_at)
            VALUES (:id, :dev_pk, :device_id, :ip, NOW())
        ');
        $ins->execute([
            'id' => $id,
            'dev_pk' => $device['id'],
            'device_id' => $device['device_id'],
            'ip' => $ip
        ]);

        if (empty($device['first_seen_at'])) {
            $upd = $db->prepare('UPDATE fv_registered_devices SET first_seen_at = NOW(), last_seen_at = NOW() WHERE id = :id');
        } else {
            $upd = $db->prepare('UPDATE fv_registered_devices SET last_seen_at = NOW() WHERE id = :id');
        }
        $upd->execute(['id' => $device['id']]);

        return [
            'id' => $id,
            'deviceId' => $device['device_id'],
            'sensorStatus' => $device['status'],
            'timestamp' => date('c')
        ];
    }

    public static function listGroupedHeartbeats(?string $search = null, int $page = 1, int $perPage = 20): array
    {
        self::ensureSchema();
        $db = Database::getConnection();

        $where = [];
        $params = [];
        if (!empty($search)) {
            $where[] = '(d.device_id LIKE :search1 OR d.status LIKE :search2)';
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
                MAX(d.sensor_version) AS sensor_version,
                MAX(d.firmware_version) AS firmware_version,
                MAX(d.registered_at) AS registered_at,
                MAX(d.last_seen_at) AS last_seen_at,
                COUNT(h.id) AS total_heartbeats,
                MAX(h.received_at) AS latest_heartbeat_at
            FROM fv_registered_devices d
            LEFT JOIN fv_sensor_heartbeat_events h ON d.id = h.registered_device_id OR d.device_id = h.device_id
            {$whereClause}
            GROUP BY d.device_id
            ORDER BY (COALESCE(MAX(h.received_at), MAX(d.last_seen_at)) IS NULL) ASC, COALESCE(MAX(h.received_at), MAX(d.last_seen_at)) DESC, d.device_id ASC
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
        $evSql = "
            SELECT *
            FROM fv_sensor_heartbeat_events
            WHERE device_id IN ({$inPlaceholders})
            ORDER BY received_at DESC
        ";
        $evStmt = $db->prepare($evSql);
        $evStmt->execute($deviceIds);
        $allEvents = $evStmt->fetchAll();

        $eventsByDevice = [];
        foreach ($allEvents as $ev) {
            $eventsByDevice[$ev['device_id']][] = $ev;
        }

        $sensors = [];
        foreach ($grouped as $g) {
            $did = $g['device_id'];
            $devEvents = $eventsByDevice[$did] ?? [];
            $latestTs = $devEvents[0]['received_at'] ?? ($g['last_seen_at'] ?? null);

            $sensors[] = [
                'device_id' => $did,
                'device_status' => $g['device_status'] ?? 'ACTIVE',
                'hardware_model' => $g['hardware_model'] ?? 'ESP32',
                'sensor_version' => $g['sensor_version'] ?? '—',
                'firmware_version' => $g['firmware_version'] ?? '—',
                'registered_at' => $g['registered_at'] ?? null,
                'total_heartbeats' => count($devEvents),
                'latest_heartbeat_at' => $latestTs,
                'events' => $devEvents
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
