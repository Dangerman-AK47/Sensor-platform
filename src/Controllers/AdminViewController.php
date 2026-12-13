<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Services\AuthService;
use App\Services\DeviceService;
use App\Services\ConfigService;
use App\Services\StorageService;
use App\Services\AuditService;
use App\Services\SettingsService;
use App\Services\GroupService;
use App\Services\SensorStatusService;
use App\Services\HeartbeatService;
use App\Utils\View;

class AdminViewController
{
    private static function requireAuth(): array
    {
        $admin = AuthService::getAuthenticatedAdmin();
        if (!$admin) {
            header('Location: /admin/login');
            exit;
        }
        return $admin;
    }

    public static function login(): void
    {
        $admin = AuthService::getAuthenticatedAdmin();
        if ($admin) {
            header('Location: /admin/dashboard');
            exit;
        }
        View::render('admin.login', ['title' => 'Admin Login'], null);
    }

    public static function dashboard(): void
    {
        $admin = self::requireAuth();
        $stats = DeviceService::getStats();

        View::render('admin.dashboard', [
            'title' => 'Dashboard Overview',
            'admin' => $admin,
            'activeNav' => 'dashboard',
            'stats' => $stats
        ]);
    }

    public static function sensors(): void
    {
        $admin = self::requireAuth();
        $search = $_GET['search'] ?? null;
        $status = $_GET['status'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));

        $data = DeviceService::listDevices($search, $status, $page, 20);

        View::render('admin.sensors', [
            'title' => 'Sensors',
            'admin' => $admin,
            'activeNav' => 'sensors',
            'data' => $data,
            'search' => $search,
            'status' => $status,
            'encryptionEnabled' => SettingsService::getEncryptionSetting()
        ]);
    }

    public static function sensorDetail(string $id): void
    {
        $admin = self::requireAuth();
        $device = DeviceService::getDevice($id);

        if (!$device) {
            header('Location: /admin/sensors');
            exit;
        }

        View::render('admin.sensor-detail', [
            'title' => "Sensor {$device['device_id']}",
            'admin' => $admin,
            'activeNav' => 'sensors',
            'device' => $device
        ]);
    }

    public static function groups(): void
    {
        $admin = self::requireAuth();
        $groups = GroupService::listGroups();
        $sensors = GroupService::listRegisteredSensorsWithGroup();
        $configs = ConfigService::listConfigs();
        $activeStable = ConfigService::getActiveStableConfig();
        $activeBeta = ConfigService::getActiveBetaConfig();

        View::render('admin.groups', [
            'title' => 'Group Sensors',
            'admin' => $admin,
            'activeNav' => 'groups',
            'groups' => $groups,
            'sensors' => $sensors,
            'configs' => $configs,
            'activeStableConfig' => $activeStable,
            'activeBetaConfig' => $activeBeta
        ]);
    }

    public static function configs(): void
    {
        $admin = self::requireAuth();
        $configs = ConfigService::listConfigs();
        $activeConfig = ConfigService::getActiveConfig();
        $activeStable = ConfigService::getActiveStableConfig();
        $activeBeta = ConfigService::getActiveBetaConfig();
        $groups = GroupService::listGroups();

        View::render('admin.configs', [
            'title' => 'Configuration Settings',
            'admin' => $admin,
            'activeNav' => 'configs',
            'configs' => $configs,
            'activeConfig' => $activeConfig,
            'activeStableConfig' => $activeStable,
            'activeBetaConfig' => $activeBeta,
            'groups' => $groups
        ]);
    }

    public static function codeFiles(): void
    {
        $admin = self::requireAuth();
        $codeFiles = \App\Services\CodeFileService::listCodeFiles();
        $activeCode = \App\Services\CodeFileService::getActiveCodeFile();

        View::render('admin.code-files', [
            'title' => 'Code Files',
            'admin' => $admin,
            'activeNav' => 'code_files',
            'codeFiles' => $codeFiles,
            'activeCode' => $activeCode
        ]);
    }

    public static function history(): void
    {
        $admin = self::requireAuth();
        $status = $_GET['status'] ?? null;
        $search = $_GET['search'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));

        $data = DeviceService::listGroupedRequests($search, $status, $page, 20);

        View::render('admin.history', [
            'title' => 'Registration History',
            'admin' => $admin,
            'activeNav' => 'history',
            'data' => $data,
            'status' => $status,
            'search' => $search
        ]);
    }

    public static function sensorStatus(): void
    {
        $admin = self::requireAuth();
        $search = $_GET['search'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));

        $data = SensorStatusService::listGroupedSensorStatuses($search, $page, 20);

        View::render('admin.sensor-status', [
            'title' => 'Sensor Status',
            'admin' => $admin,
            'activeNav' => 'sensor_status',
            'data' => $data,
            'search' => $search
        ]);
    }

    public static function heartbeats(): void
    {
        $admin = self::requireAuth();
        $search = $_GET['search'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));

        $data = HeartbeatService::listGroupedHeartbeats($search, $page, 20);

        View::render('admin.heartbeats', [
            'title' => 'Heartbeats',
            'admin' => $admin,
            'activeNav' => 'heartbeats',
            'data' => $data,
            'search' => $search
        ]);
    }

    public static function files(): void
    {
        $admin = self::requireAuth();
        $search = $_GET['search'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));

        $data = StorageService::listFiles($search, $page, 20);

        View::render('admin.files', [
            'title' => 'Uploaded Files',
            'admin' => $admin,
            'activeNav' => 'files',
            'data' => $data,
            'search' => $search
        ]);
    }

    public static function metrics(): void
    {
        $admin = self::requireAuth();
        $metrics = AuditService::getVersionCheckMetrics();

        View::render('admin.metrics', [
            'title' => 'Version Check Metrics',
            'admin' => $admin,
            'activeNav' => 'metrics',
            'metrics' => $metrics
        ]);
    }

    public static function audit(): void
    {
        $admin = self::requireAuth();
        $search = $_GET['search'] ?? null;
        $page = max(1, (int)($_GET['page'] ?? 1));
        $data = AuditService::listGroupedAuditLogs($search, $page, 25);

        View::render('admin.audit', [
            'title' => 'Audit Logs',
            'admin' => $admin,
            'activeNav' => 'audit',
            'data' => $data,
            'search' => $search
        ]);
    }

    public static function settings(): void
    {
        $admin = self::requireAuth();
        $settings = SettingsService::getSettings();

        View::render('admin.settings', [
            'title' => 'Settings',
            'admin' => $admin,
            'activeNav' => 'settings',
            'settings' => $settings
        ]);
    }
}
