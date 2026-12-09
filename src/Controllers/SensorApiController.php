<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Services\AuthService;
use App\Services\DeviceService;
use App\Services\ConfigService;
use App\Services\CodeFileService;
use App\Services\StorageService;
use App\Services\AuditService;
use App\Services\SensorStatusService;
use App\Services\HeartbeatService;
use App\Utils\Response;
use App\Utils\DeviceIdValidator;
use Exception;

class SensorApiController
{
    private static ?array $cachedJsonBody = null;

    private static function getJsonBody(): ?array
    {
        if (self::$cachedJsonBody !== null) {
            return self::$cachedJsonBody;
        }
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return null;
        }
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            self::$cachedJsonBody = $decoded;
            return $decoded;
        }
        return null;
    }

    private static function getAuthHeader(): ?string
    {
        return $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
    }

    private static function getDeviceIdHeader(): ?string
    {
        return $_SERVER['HTTP_X_SENSOR_ID'] ?? $_SERVER['HTTP_X_DEVICE_ID'] ?? null;
    }

    private static function requireSensorAuth(?array $input = null): array
    {
        $authHeader = self::getAuthHeader();
        // Fallback to query param for file download GET requests
        if (empty($authHeader) && !empty($_GET['token'])) {
            $authHeader = 'Bearer ' . trim($_GET['token']);
        }

        // Priority: JSON body deviceId -> POST form deviceId -> query deviceId -> header fallback
        $bodyDeviceId = null;
        if (is_array($input) && !empty($input['deviceId'])) {
            $bodyDeviceId = trim((string)$input['deviceId']);
        } elseif (!empty($_POST['deviceId'])) {
            $bodyDeviceId = trim((string)$_POST['deviceId']);
        }

        $deviceIdHint = $bodyDeviceId ?? ($_GET['deviceId'] ?? null) ?? self::getDeviceIdHeader();
        $device = AuthService::authenticateSensor($authHeader, $deviceIdHint);

        if (!$device) {
            Response::error('Unauthorized: Invalid or missing sensor Bearer token', 401);
        }

        if ($device['status'] !== 'ACTIVE') {
            Response::error('Forbidden: Sensor is deactivated', 403, [
                'result' => 'SENSOR_DEACTIVATED'
            ]);
        }

        return $device;
    }

    public static function register(): void
    {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            Response::error('Invalid JSON payload', 400);
        }

        try {
            $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
            $result = DeviceService::submitRegistration($input, $ip);

            if ($result['status'] === 'CONFLICT') {
                Response::error($result['message'], 409);
            }

            Response::json($result, 201);
        } catch (Exception $e) {
            Response::error($e->getMessage(), 400);
        }
    }

    public static function heartbeat(): void
    {
        $input = self::getJsonBody();
        if (!is_array($input) || empty($input['deviceId'])) {
            Response::error('Missing deviceId in JSON body', 400);
        }

        $deviceId = DeviceIdValidator::normalize((string)$input['deviceId']);
        if ($deviceId === null) {
            Response::error('Invalid deviceId format', 400);
        }

        $device = DeviceService::getDevice($deviceId);
        if (!$device) {
            Response::error('Sensor device not found', 404);
        }

        if ($device['status'] !== 'ACTIVE') {
            Response::error('Forbidden: Sensor is deactivated', 403, [
                'result' => 'SENSOR_DEACTIVATED'
            ]);
        }

        $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
        $recorded = HeartbeatService::recordHeartbeatEvent($device, $ip);

        Response::success([
            'ok' => true,
            'deviceId' => $recorded['deviceId'],
            'sensorStatus' => $recorded['sensorStatus'],
            'serverTime' => $recorded['timestamp'],
            'timestamp' => $recorded['timestamp']
        ]);
    }

    public static function versionCheck(): void
    {
        $input = self::getJsonBody();
        $device = self::requireSensorAuth($input);

        if (!is_array($input) || (empty($input['currentVersion']) && empty($input['currentConfigVersion']))) {
            Response::error('Missing currentVersion in request body', 400);
        }

        $reported = trim((string)($input['currentVersion'] ?? $input['currentConfigVersion'] ?? ''));
        if (!empty($reported) && $reported !== '0.0.0') {
            DeviceService::updateSensorVersion($device['id'], $reported);
        }

        $channel = !empty($input['channel']) ? trim((string)$input['channel']) : ($_GET['channel'] ?? null);
        $result = ConfigService::checkVersion($device['device_id'], $reported ?: '0.0.0', $device['id'], $channel);

        Response::json($result);
    }

    public static function downloadConfiguration(): void
    {
        $input = self::getJsonBody();
        $device = self::requireSensorAuth($input);
        $channel = (!empty($input['channel']) ? trim((string)$input['channel']) : null) ?? ($_GET['channel'] ?? null);
        $activeConfig = ConfigService::getActiveConfigForDevice($device['id'], $channel);

        if (!$activeConfig) {
            Response::error('No active configuration available for download', 404);
        }

        $candidates = [
            dirname(__DIR__, 2) . '/storage/' . $activeConfig['storage_key'],
            dirname(dirname(__DIR__, 2)) . '/sensor_app/storage/' . $activeConfig['storage_key'],
            dirname(dirname(__DIR__, 2)) . '/storage/' . $activeConfig['storage_key'],
        ];
        $filePath = null;
        foreach ($candidates as $cand) {
            if (file_exists($cand)) {
                $filePath = $cand;
                break;
            }
        }
        if (!$filePath) {
            $targetPath = $candidates[0];
            $dir = dirname($targetPath);
            if (!is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            $fallbackConfig = [
                'version' => $activeConfig['config_version'],
                'telemetry_interval_sec' => 30,
                'sampling_rate_hz' => 10,
                'features' => [
                    'sleep_mode' => false,
                    'high_precision' => true
                ],
                'updatedAt' => date('c')
            ];
            @file_put_contents($targetPath, json_encode($fallbackConfig, JSON_PRETTY_PRINT));
            $filePath = $targetPath;
        }

        // Immediately update sensor_version in database upon configuration download!
        DeviceService::updateSensorVersion($device['id'], $activeConfig['config_version']);

        // Log immutable download audit record
        AuditService::logConfigDownload($activeConfig['id'], $device['device_id'], $activeConfig['config_version']);

        header("X-Config-Version: {$activeConfig['config_version']}");
        header("Access-Control-Expose-Headers: X-Config-Version");

        Response::file($filePath, $activeConfig['original_file_name'], $activeConfig['mime_type']);
    }

    public static function upload(): void
    {
        $device = self::requireSensorAuth();

        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            $err = $_FILES['file']['error'] ?? 'No file provided';
            Response::error("File upload failed or missing (code: {$err})", 400);
        }

        // Update sensor version if provided in header
        $sensorVersion = $_SERVER['HTTP_X_SENSOR_VERSION'] ?? null;
        if (!empty($sensorVersion) && $sensorVersion !== '0.0.0') {
            DeviceService::updateSensorVersion($device['id'], trim($sensorVersion));
        }

        try {
            $result = StorageService::saveUploadedFile($_FILES['file'], $device);
            Response::json(array_merge(['success' => true], $result), 201);
        } catch (Exception $e) {
            Response::error($e->getMessage(), 400);
        }
    }

    public static function downloadCodeFile(): void
    {
        $input = self::getJsonBody();
        $device = self::requireSensorAuth($input);
        $activeCode = CodeFileService::getActiveCodeFile();

        if (!$activeCode) {
            Response::error('No active code file available for download', 404);
        }

        $candidates = [
            dirname(__DIR__, 2) . '/storage/' . $activeCode['storage_key'],
            dirname(dirname(__DIR__, 2)) . '/sensor_app/storage/' . $activeCode['storage_key'],
            dirname(dirname(__DIR__, 2)) . '/storage/' . $activeCode['storage_key'],
        ];
        $filePath = null;
        foreach ($candidates as $cand) {
            if (file_exists($cand)) {
                $filePath = $cand;
                break;
            }
        }
        if (!$filePath) {
            $targetPath = $candidates[0];
            $dir = dirname($targetPath);
            if (!is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            $fallbackCode = "// Active Sensor Code Version: {$activeCode['code_version']}\n// Deployed for ESP32 Sensor Platform\nvoid setup() {\n  Serial.begin(115200);\n}\nvoid loop() {}\n";
            @file_put_contents($targetPath, $fallbackCode);
            $filePath = $targetPath;
        }

        // Allow unrestricted downloads anytime even if up to date
        header("X-Code-Version: {$activeCode['code_version']}");
        header("Access-Control-Expose-Headers: X-Code-Version");

        Response::file($filePath, $activeCode['original_file_name'], $activeCode['mime_type']);
    }

    public static function codeVersionCheck(): void
    {
        $input = self::getJsonBody() ?: [];
        $device = self::requireSensorAuth($input);

        $reported = trim((string)($input['currentVersion'] ?? $input['currentCodeVersion'] ?? ''));
        $result = CodeFileService::checkCodeVersion($device['device_id'], $reported ?: '0.0.0');

        Response::json($result);
    }

    public static function reportStatus(): void
    {
        $input = self::getJsonBody();
        $device = self::requireSensorAuth($input);
        if (!is_array($input)) {
            Response::error('Invalid JSON payload', 400);
        }

        $message = (string)($input['message'] ?? $input['statusMessage'] ?? $input['status_message'] ?? '');
        $metadata = is_array($input['metadata'] ?? null) ? $input['metadata'] : null;
        $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';

        try {
            $recorded = SensorStatusService::recordStatusMessage($device, $message, $metadata, $ip);
            Response::success($recorded, 'Sensor status message recorded', 201);
        } catch (Exception $e) {
            Response::error($e->getMessage(), 400);
        }
    }
}
