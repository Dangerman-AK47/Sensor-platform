<?php
declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use RuntimeException;
use PDO;

class SettingsService
{
    public static function getSettings(): array
    {
        AuthService::ensurePortalUserTable();
        $db = Database::getConnection();

        // Get primary admin
        $adminStmt = $db->query("SELECT id, username, role, is_active, last_login_at FROM fv_admin_accounts WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1");
        $admin = $adminStmt->fetch();
        if (!$admin) {
            $adminStmt = $db->query("SELECT id, username, role, is_active, last_login_at FROM fv_admin_accounts ORDER BY created_at ASC LIMIT 1");
            $admin = $adminStmt->fetch();
        }

        // Get primary portal user
        $userStmt = $db->query("SELECT id, username, role, is_active, last_login_at, updated_at FROM fv_portal_users ORDER BY created_at ASC LIMIT 1");
        $user = $userStmt->fetch();

        return [
            'admin' => [
                'id' => $admin['id'] ?? 'admin-root-0001',
                'username' => $admin['username'] ?? 'admin',
                'role' => $admin['role'] ?? 'SUPER_ADMIN',
                'lastLogin' => $admin['last_login_at'] ?? null
            ],
            'portalUser' => [
                'id' => $user['id'] ?? 'user-portal-0001',
                'username' => $user['username'] ?? 'user',
                'role' => $user['role'] ?? 'USER',
                'updatedAt' => $user['updated_at'] ?? null
            ]
        ];
    }

    public static function updateAdminCredentials(string $adminId, string $newUsername, ?string $newPassword = null): array
    {
        $newUsername = trim($newUsername);
        if (strlen($newUsername) < 3 || !preg_match('/^[a-zA-Z0-9_\-\.]+$/', $newUsername)) {
            throw new RuntimeException("Invalid admin username. Must be at least 3 alphanumeric characters.");
        }

        $db = Database::getConnection();

        // Check if username taken by another admin
        $check = $db->prepare("SELECT id FROM fv_admin_accounts WHERE username = :u AND id != :id LIMIT 1");
        $check->execute(['u' => $newUsername, 'id' => $adminId]);
        if ($check->fetch()) {
            throw new RuntimeException("Username '{$newUsername}' is already taken by another administrator.");
        }

        if (!empty($newPassword)) {
            if (strlen($newPassword) < 4) {
                throw new RuntimeException("Admin password must be at least 4 characters.");
            }
            $hash = password_hash($newPassword, PASSWORD_DEFAULT);
            $stmt = $db->prepare("UPDATE fv_admin_accounts SET username = :u, password_hash = :p, updated_at = NOW() WHERE id = :id");
            $stmt->execute(['u' => $newUsername, 'p' => $hash, 'id' => $adminId]);
        } else {
            $stmt = $db->prepare("UPDATE fv_admin_accounts SET username = :u, updated_at = NOW() WHERE id = :id");
            $stmt->execute(['u' => $newUsername, 'id' => $adminId]);
        }

        // Update active session username if matching
        AuthService::startSession();
        if (!empty($_SESSION['admin_id']) && $_SESSION['admin_id'] === $adminId) {
            $_SESSION['username'] = $newUsername;
        }

        AuditService::log($adminId, 'UPDATE_ADMIN_CREDENTIALS', 'ADMIN_ACCOUNT', $adminId, [
            'username' => $newUsername,
            'password_updated' => !empty($newPassword)
        ]);

        return [
            'id' => $adminId,
            'username' => $newUsername,
            'passwordUpdated' => !empty($newPassword)
        ];
    }

    public static function updatePortalUserCredentials(string $newUsername, ?string $newPassword = null, ?string $adminId = null): array
    {
        AuthService::ensurePortalUserTable();
        $newUsername = trim($newUsername);
        if (strlen($newUsername) < 3 || !preg_match('/^[a-zA-Z0-9_\-\.]+$/', $newUsername)) {
            throw new RuntimeException("Invalid user username. Must be at least 3 alphanumeric characters.");
        }

        $db = Database::getConnection();

        // Get primary portal user id
        $stmt = $db->query("SELECT id FROM fv_portal_users ORDER BY created_at ASC LIMIT 1");
        $userId = $stmt->fetchColumn() ?: 'user-portal-0001';

        if (!empty($newPassword)) {
            if (strlen($newPassword) < 4) {
                throw new RuntimeException("User password must be at least 4 characters.");
            }
            $hash = password_hash($newPassword, PASSWORD_DEFAULT);
            $upd = $db->prepare("
                INSERT INTO fv_portal_users (id, username, password_hash, role, is_active, created_at, updated_at)
                VALUES (:id, :u, :p, 'USER', 1, NOW(), NOW())
                ON DUPLICATE KEY UPDATE username = :u2, password_hash = :p2, is_active = 1, updated_at = NOW()
            ");
            $upd->execute([
                'id' => $userId,
                'u' => $newUsername,
                'p' => $hash,
                'u2' => $newUsername,
                'p2' => $hash
            ]);
        } else {
            $upd = $db->prepare("
                UPDATE fv_portal_users SET username = :u, updated_at = NOW() WHERE id = :id
            ");
            $upd->execute(['u' => $newUsername, 'id' => $userId]);
        }

        // Invalidate or update active portal user session if currently logged in
        AuthService::startSession();
        if (!empty($_SESSION['portal_user_id']) && $_SESSION['portal_user_id'] === $userId) {
            $_SESSION['portal_username'] = $newUsername;
        }

        AuditService::log($adminId, 'UPDATE_USER_CREDENTIALS', 'PORTAL_USER', $userId, [
            'username' => $newUsername,
            'password_updated' => !empty($newPassword)
        ]);

        return [
            'id' => $userId,
            'username' => $newUsername,
            'passwordUpdated' => !empty($newPassword)
        ];
    }

    public static function ensurePlatformSettingsTable(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        try {
            $db = Database::getConnection();
            $db->exec("
                CREATE TABLE IF NOT EXISTS `fv_platform_settings` (
                    `setting_key` VARCHAR(64) NOT NULL,
                    `setting_value` TEXT NOT NULL,
                    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (`setting_key`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");

            $ins = $db->prepare("INSERT IGNORE INTO `fv_platform_settings` (`setting_key`, `setting_value`) VALUES (:k, :v)");
            $ins->execute(['k' => 'sensor_seq_enabled', 'v' => '0']);
            $ins->execute(['k' => 'sensor_seq_next', 'v' => '1']);
            $ins->execute(['k' => 'sensor_encryption_enabled', 'v' => '0']);
            $checked = true;
        } catch (\Throwable $e) {
            error_log("Failed to ensure fv_platform_settings table: " . $e->getMessage());
        }
    }

    public static function getSequentialSettings(): array
    {
        self::ensurePlatformSettingsTable();
        $db = Database::getConnection();
        $stmt = $db->query("SELECT setting_key, setting_value FROM fv_platform_settings WHERE setting_key IN ('sensor_seq_enabled', 'sensor_seq_next')");
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[$r['setting_key']] = $r['setting_value'];
        }

        $enabled = ($rows['sensor_seq_enabled'] ?? '0') === '1';
        $next = max(1, (int)($rows['sensor_seq_next'] ?? 1));

        return [
            'enabled' => $enabled,
            'nextNumber' => $next,
            'formattedNext' => (string)$next
        ];
    }

    public static function updateSequentialSettings(string $action, string $adminId): array
    {
        self::ensurePlatformSettingsTable();
        $action = strtolower(trim($action));
        if (!in_array($action, ['start', 'reset', 'stop'], true)) {
            throw new RuntimeException("Invalid sequential action: {$action}");
        }

        $db = Database::getConnection();
        $upsert = $db->prepare("
            INSERT INTO fv_platform_settings (setting_key, setting_value)
            VALUES (:k, :v)
            ON DUPLICATE KEY UPDATE setting_value = :v2
        ");

        if ($action === 'start') {
            $current = self::getSequentialSettings();
            if ($current['nextNumber'] < 1) {
                $upsert->execute(['k' => 'sensor_seq_next', 'v' => '1', 'v2' => '1']);
            }
            $upsert->execute(['k' => 'sensor_seq_enabled', 'v' => '1', 'v2' => '1']);
            $msg = 'Sequential number series started.';
        } elseif ($action === 'reset') {
            $upsert->execute(['k' => 'sensor_seq_next', 'v' => '1', 'v2' => '1']);
            $upsert->execute(['k' => 'sensor_seq_enabled', 'v' => '1', 'v2' => '1']);
            $msg = 'Sequential number series reset to 1 and started.';
        } else {
            $upsert->execute(['k' => 'sensor_seq_enabled', 'v' => '0', 'v2' => '0']);
            $msg = 'Sequential number series stopped. Registrations will not include sequential numbers.';
        }

        $state = self::getSequentialSettings();
        AuditService::log($adminId, 'UPDATE_SEQUENTIAL_SETTINGS', 'PLATFORM_SETTINGS', 'sensor_seq', [
            'action' => $action,
            'enabled' => $state['enabled'],
            'nextNumber' => $state['formattedNext']
        ]);

        return array_merge($state, ['message' => $msg]);
    }

    /**
     * Atomically consumes the next 5-digit sequential number if enabled, or returns null if stopped.
     */
    public static function consumeNextSequentialNumber(): ?string
    {
        self::ensurePlatformSettingsTable();
        $db = Database::getConnection();
        $ownTx = !$db->inTransaction();
        if ($ownTx) {
            $db->beginTransaction();
        }

        try {
            $stmt = $db->query("SELECT setting_key, setting_value FROM fv_platform_settings WHERE setting_key IN ('sensor_seq_enabled', 'sensor_seq_next') FOR UPDATE");
            $rows = [];
            foreach ($stmt->fetchAll() as $r) {
                $rows[$r['setting_key']] = $r['setting_value'];
            }

            $enabled = ($rows['sensor_seq_enabled'] ?? '0') === '1';
            if (!$enabled) {
                if ($ownTx) {
                    $db->commit();
                }
                return null;
            }

            $current = max(1, (int)($rows['sensor_seq_next'] ?? 1));
            $nextVal = (string)($current + 1);

            $upd = $db->prepare("
                INSERT INTO fv_platform_settings (setting_key, setting_value)
                VALUES ('sensor_seq_next', :v)
                ON DUPLICATE KEY UPDATE setting_value = :v2
            ");
            $upd->execute(['v' => $nextVal, 'v2' => $nextVal]);

            if ($ownTx) {
                $db->commit();
            }

            return (string)$current;
        } catch (\Throwable $e) {
            if ($ownTx && $db->inTransaction()) {
                $db->rollBack();
            }
            error_log('consumeNextSequentialNumber failed: ' . $e->getMessage());
            return null;
        }
    }

    public static function getEncryptionSetting(): bool
    {
        self::ensurePlatformSettingsTable();
        $db = Database::getConnection();
        $stmt = $db->prepare("SELECT setting_value FROM fv_platform_settings WHERE setting_key = 'sensor_encryption_enabled' LIMIT 1");
        $stmt->execute();
        return ($stmt->fetchColumn() === '1');
    }

    public static function setEncryptionSetting(bool $enabled, string $adminId): array
    {
        self::ensurePlatformSettingsTable();
        $db = Database::getConnection();
        $val = $enabled ? '1' : '0';
        $stmt = $db->prepare("
            INSERT INTO fv_platform_settings (setting_key, setting_value)
            VALUES ('sensor_encryption_enabled', :v)
            ON DUPLICATE KEY UPDATE setting_value = :v2
        ");
        $stmt->execute(['v' => $val, 'v2' => $val]);

        AuditService::log($adminId, 'TOGGLE_ENCRYPTION_SWITCH', 'PLATFORM_SETTINGS', 'sensor_encryption_enabled', [
            'enabled' => $enabled
        ]);

        return [
            'enabled' => $enabled,
            'message' => $enabled ? 'Encryption Data switch turned ON' : 'Encryption Data switch turned OFF'
        ];
    }
}
