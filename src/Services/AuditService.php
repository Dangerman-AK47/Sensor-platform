<?php
declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use PDO;

class AuditService
{
    public static function log(?string $adminId, string $action, string $entityType, ?string $entityId = null, ?array $metadata = null): void
    {
        try {
            $db = Database::getConnection();
            $username = 'SYSTEM';

            if (!empty($adminId)) {
                $stmt = $db->prepare('SELECT username FROM fv_admin_accounts WHERE id = :id LIMIT 1');
                $stmt->execute(['id' => $adminId]);
                $username = $stmt->fetchColumn() ?: 'admin';
            }

            $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
            $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? 'Web Browser', 0, 255);

            $metaArr = $metadata ?? [];
            if (!isset($metaArr['user_agent'])) {
                $metaArr['user_agent'] = $ua;
            }

            // Primary insert matching production_install.sql schema (without user_agent column)
            try {
                $ins = $db->prepare('
                    INSERT INTO fv_admin_audit_events
                    (id, admin_id, username, action, entity_type, entity_id, metadata, ip_address, created_at)
                    VALUES (:id, :admin_id, :user, :action, :type, :ent_id, :meta, :ip, NOW())
                ');
                $ins->execute([
                    'id' => bin2hex(random_bytes(16)),
                    'admin_id' => $adminId,
                    'user' => $username,
                    'action' => $action,
                    'type' => $entityType,
                    'ent_id' => $entityId,
                    'meta' => json_encode($metaArr),
                    'ip' => $ip
                ]);
            } catch (\Throwable $e) {
                // Fallback in case schema with user_agent column is present
                $ins = $db->prepare('
                    INSERT INTO fv_admin_audit_events
                    (id, admin_id, username, action, entity_type, entity_id, metadata, ip_address, user_agent, created_at)
                    VALUES (:id, :admin_id, :user, :action, :type, :ent_id, :meta, :ip, :ua, NOW())
                ');
                $ins->execute([
                    'id' => bin2hex(random_bytes(16)),
                    'admin_id' => $adminId,
                    'user' => $username,
                    'action' => $action,
                    'type' => $entityType,
                    'ent_id' => $entityId,
                    'meta' => json_encode($metaArr),
                    'ip' => $ip,
                    'ua' => $ua
                ]);
            }
        } catch (\Throwable $e) {
            error_log("Failed to write audit event: " . $e->getMessage());
        }
    }

    public static function listGroupedAuditLogs(?string $search = null, int $page = 1, int $perPage = 25): array
    {
        $db = Database::getConnection();

        // Seed initial baseline audit event if table is currently empty
        $overallTotal = (int)$db->query('SELECT COUNT(*) FROM fv_admin_audit_events')->fetchColumn();
        if ($overallTotal === 0) {
            self::log(null, 'SYSTEM_INIT', 'PLATFORM', 'PROD-INSTANCE', [
                'event' => 'FileVault & ESP32 Sensor Platform production instance online',
                'host' => $_SERVER['HTTP_HOST'] ?? 'realtimeprojectsolutions.com'
            ]);
        }

        $where = [];
        $params = [];

        if (!empty($search)) {
            $where[] = '(ip_address LIKE :search1 OR username LIKE :search2 OR action LIKE :search3 OR entity_id LIKE :search4)';
            $searchVal = '%' . trim($search) . '%';
            $params['search1'] = $searchVal;
            $params['search2'] = $searchVal;
            $params['search3'] = $searchVal;
            $params['search4'] = $searchVal;
        }

        $whereClause = !empty($where) ? 'WHERE ' . implode(' AND ', $where) : '';

        // 1. Count unique IP addresses
        $countSql = "SELECT COUNT(DISTINCT COALESCE(NULLIF(ip_address, ''), '127.0.0.1')) FROM fv_admin_audit_events {$whereClause}";
        $countStmt = $db->prepare($countSql);
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $offset = max(0, ($page - 1) * $perPage);

        // 2. Fetch distinct IP groups ordered by newest activity
        $groupsSql = "
            SELECT 
                COALESCE(NULLIF(ip_address, ''), '127.0.0.1') as ip_addr,
                COUNT(*) as total_events,
                MAX(created_at) as latest_activity,
                MIN(created_at) as first_activity
            FROM fv_admin_audit_events
            {$whereClause}
            GROUP BY COALESCE(NULLIF(ip_address, ''), '127.0.0.1')
            ORDER BY latest_activity DESC
            LIMIT {$perPage} OFFSET {$offset}
        ";
        $grpStmt = $db->prepare($groupsSql);
        $grpStmt->execute($params);
        $distinctIps = $grpStmt->fetchAll();

        if (empty($distinctIps)) {
            return [
                'ipGroups' => [],
                'total' => $total,
                'page' => $page,
                'perPage' => $perPage,
                'totalPages' => (int)ceil($total / $perPage)
            ];
        }

        // 3. Fetch all events for these distinct IPs
        $ipList = array_column($distinctIps, 'ip_addr');
        $inPlaceholders = implode(',', array_fill(0, count($ipList), '?'));

        $eventsSql = "
            SELECT * FROM fv_admin_audit_events
            WHERE COALESCE(NULLIF(ip_address, ''), '127.0.0.1') IN ({$inPlaceholders})
            ORDER BY created_at DESC
        ";
        $evStmt = $db->prepare($eventsSql);
        $evStmt->execute($ipList);
        $allEvents = $evStmt->fetchAll();

        $eventsByIp = [];
        foreach ($allEvents as $ev) {
            $evIp = !empty($ev['ip_address']) ? $ev['ip_address'] : '127.0.0.1';
            $eventsByIp[$evIp][] = $ev;
        }

        $ipGroups = [];
        foreach ($distinctIps as $grp) {
            $ip = $grp['ip_addr'];
            $evList = $eventsByIp[$ip] ?? [];
            $latest = $evList[0] ?? null;

            // Collect distinct usernames for this IP
            $users = [];
            foreach ($evList as $e) {
                if (!empty($e['username']) && !in_array($e['username'], $users, true)) {
                    $users[] = $e['username'];
                }
            }

            $ipGroups[] = [
                'ip_address' => $ip,
                'total_events' => (int)$grp['total_events'],
                'latest_activity' => $grp['latest_activity'],
                'first_activity' => $grp['first_activity'],
                'distinct_users' => implode(', ', $users),
                'latest_action' => $latest['action'] ?? 'UNKNOWN',
                'latest_entity' => $latest['entity_type'] ?? '—',
                'latest_target' => $latest['entity_id'] ?? '—',
                'events' => $evList
            ];
        }

        return [
            'ipGroups' => $ipGroups,
            'total' => $total,
            'page' => $page,
            'perPage' => $perPage,
            'totalPages' => (int)ceil($total / $perPage)
        ];
    }

    public static function listAuditLogs(int $page = 1, int $perPage = 25): array
    {
        $db = Database::getConnection();
        $total = (int)$db->query('SELECT COUNT(*) FROM fv_admin_audit_events')->fetchColumn();

        if ($total === 0) {
            // Seed initial baseline audit event if table is currently empty
            self::log(null, 'SYSTEM_INIT', 'PLATFORM', 'PROD-INSTANCE', [
                'event' => 'FileVault & ESP32 Sensor Platform production instance online',
                'host' => $_SERVER['HTTP_HOST'] ?? 'realtimeprojectsolutions.com'
            ]);
            $total = (int)$db->query('SELECT COUNT(*) FROM fv_admin_audit_events')->fetchColumn();
        }

        $offset = max(0, ($page - 1) * $perPage);
        $stmt = $db->prepare("
            SELECT * FROM fv_admin_audit_events
            ORDER BY created_at DESC
            LIMIT {$perPage} OFFSET {$offset}
        ");
        $stmt->execute();
        $logs = $stmt->fetchAll();

        return [
            'logs' => $logs,
            'total' => $total,
            'page' => $page,
            'perPage' => $perPage,
            'totalPages' => (int)ceil($total / $perPage)
        ];
    }

    public static function logConfigDownload(string $configId, string $deviceId, string $version): void
    {
        try {
            $db = Database::getConnection();
            $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';

            try {
                $stmt = $db->prepare('
                    INSERT INTO fv_sensor_config_download_audits
                    (id, config_id, device_id, downloaded_version, ip_address, downloaded_at)
                    VALUES (:id, :cfg, :dev, :ver, :ip, NOW())
                ');
                $stmt->execute([
                    'id' => bin2hex(random_bytes(16)),
                    'cfg' => $configId,
                    'dev' => $deviceId,
                    'ver' => $version,
                    'ip' => $ip
                ]);
            } catch (\Throwable $e) {
                $stmt = $db->prepare('
                    INSERT INTO fv_sensor_config_download_events
                    (id, config_id, device_id, config_version, ip_address, downloaded_at)
                    VALUES (:id, :cfg, :dev, :ver, :ip, NOW())
                ');
                $stmt->execute([
                    'id' => bin2hex(random_bytes(16)),
                    'cfg' => $configId,
                    'dev' => $deviceId,
                    'ver' => $version,
                    'ip' => $ip
                ]);
            }
        } catch (\Exception $e) {
            error_log("Failed to log config download event: " . $e->getMessage());
        }
    }

    public static function getVersionCheckMetrics(): array
    {
        $db = Database::getConnection();
        try {
            $stmt = $db->query('
                SELECT device_id, result, SUM(total_checks) as total_checks, MAX(metric_date) as last_date
                FROM fv_daily_sensor_version_check_metrics
                GROUP BY device_id, result
                ORDER BY last_date DESC, total_checks DESC
            ');
            return $stmt->fetchAll();
        } catch (\Throwable $e) {
            try {
                $stmt = $db->query('
                    SELECT device_id, result, SUM(check_count) as total_checks, MAX(metric_date) as last_date
                    FROM fv_daily_sensor_version_check_metrics
                    GROUP BY device_id, result
                    ORDER BY last_date DESC, total_checks DESC
                ');
                return $stmt->fetchAll();
            } catch (\Throwable $e2) {
                return [];
            }
        }
    }
}
