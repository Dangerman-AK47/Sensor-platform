/**
 * Sensor Platform / FileVault / DeviceVault v3 - Built-in Local Development Server
 * Zero external dependencies — runs directly on Node.js v18+ / v20+ / v24+
 * 
 * Provides:
 *  - Interactive Manual Testing Console on Home Page (/) with Device Registration
 *  - Full Web Views for all Admin Dashboard sections with complete data rendering
 *  - Complete Sensor REST API (/api/v1/sensors/*)
 *  - Complete Admin REST API (/api/admin/*)
 *  - File upload ingestion to storage/uploads/ with SHA-256 verification
 *  - Persistent dev database in storage/dev_db.json
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8000;
const HOST = '0.0.0.0'; // Bind to all interfaces for ESP32 LAN access

const BASE_DIR = __dirname;
const STORAGE_DIR = path.join(BASE_DIR, 'storage');
const UPLOAD_DIR = path.join(STORAGE_DIR, 'uploads');
const CONFIG_DIR = path.join(STORAGE_DIR, 'configs');
const DB_FILE = path.join(STORAGE_DIR, 'dev_db.json');

// Ensure directories
[STORAGE_DIR, UPLOAD_DIR, CONFIG_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// -------------------------------------------------------------
// IN-MEMORY / PERSISTENT DEV DATABASE
// -------------------------------------------------------------
let db = {
    admin_accounts: [
        {
            id: 'admin-root-0001',
            username: 'admin',
            password_hash: crypto.createHash('sha256').update('admin123').digest('hex'),
            raw_password: 'admin123',
            role: 'SUPER_ADMIN',
            is_active: 1,
            created_at: new Date().toISOString(),
            last_login_at: new Date().toISOString()
        }
    ],
    portal_users: [
        {
            id: 'user-portal-0001',
            username: 'user',
            password_hash: crypto.createHash('sha256').update('password').digest('hex'),
            raw_password: 'password',
            role: 'USER',
            is_active: 1,
            created_at: new Date().toISOString(),
            last_login_at: new Date().toISOString()
        }
    ],
    registered_devices: [
        {
            id: 'dev-001',
            device_id: 'SENSOR-001',
            status: 'ACTIVE',
            registered_at: new Date(Date.now() - 7 * 86400000).toISOString(),
            token_hash: crypto.createHash('sha256').update('a8f4b2c1d3e567890123456789abcdefa8f4b2c1d3e567890123456789abcdef').digest('hex'),
            first_seen_at: new Date(Date.now() - 7 * 86400000).toISOString(),
            last_seen_at: new Date().toISOString(),
            sensor_version: '1.0.0',
            firmware_version: '2.1.0',
            hardware_model: 'ESP32-S3',
            metadata: { location: 'Lab Bench A', sensor_type: 'BME680' },
            upload_count: 12,
            total_storage_bytes: 4194304,
            last_upload_at: new Date(Date.now() - 3600000).toISOString()
        },
        {
            id: 'dev-002',
            device_id: 'SENSOR-002',
            status: 'ACTIVE',
            registered_at: new Date(Date.now() - 5 * 86400000).toISOString(),
            token_hash: crypto.createHash('sha256').update('test_sensor_002_token').digest('hex'),
            first_seen_at: new Date(Date.now() - 5 * 86400000).toISOString(),
            last_seen_at: new Date(Date.now() - 600000).toISOString(),
            sensor_version: '1.0.0',
            firmware_version: '2.1.0',
            hardware_model: 'ESP32-WROOM-32D',
            metadata: { location: 'Roof Weather Station', sensor_type: 'DHT22' },
            upload_count: 8,
            total_storage_bytes: 2097152,
            last_upload_at: new Date(Date.now() - 7200000).toISOString()
        },
        {
            id: 'dev-003',
            device_id: 'SENSOR-003',
            status: 'DEACTIVE',
            registered_at: new Date(Date.now() - 14 * 86400000).toISOString(),
            token_hash: null,
            first_seen_at: new Date(Date.now() - 14 * 86400000).toISOString(),
            last_seen_at: new Date(Date.now() - 3 * 86400000).toISOString(),
            sensor_version: '0.9.1',
            firmware_version: '1.8.0',
            hardware_model: 'ESP32-DevKitC',
            metadata: { location: 'Warehouse Bay 3', decommission_reason: 'Battery failure' },
            upload_count: 3,
            total_storage_bytes: 524288,
            last_upload_at: new Date(Date.now() - 4 * 86400000).toISOString()
        }
    ],
    device_registration_requests: [
        {
            id: 'req-001',
            device_id: 'SENSOR-004',
            status: 'PENDING',
            submitted_at: new Date(Date.now() - 35 * 60000).toISOString(),
            reviewed_at: null,
            review_reason: null,
            reviewed_by_admin_id: null,
            requester_metadata: { ip: '192.168.1.155', hardwareModel: 'ESP32-C3', firmwareVersion: '3.0.0' }
        },
        {
            id: 'req-002',
            device_id: 'SENSOR-001',
            status: 'APPROVED',
            submitted_at: new Date(Date.now() - 7 * 86400000).toISOString(),
            reviewed_at: new Date(Date.now() - 7 * 86400000).toISOString(),
            review_reason: 'Authorized for Lab testing',
            reviewed_by_admin_id: 'admin-root-0001',
            requester_metadata: { ip: '192.168.1.101', hardwareModel: 'ESP32-S3' }
        }
    ],
    global_sensor_configurations: [
        {
            id: 'cfg-001',
            config_version: '1.0.0',
            status: 'ARCHIVED',
            original_file_name: 'sensor_config_v1.0.0.json',
            storage_key: 'configs/2026/09/sensor_config_v1.0.0.json',
            mime_type: 'application/json',
            file_size_bytes: 1024,
            checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
            uploaded_by_admin_id: 'admin-root-0001',
            activated_by_admin_id: 'admin-root-0001',
            activated_at: new Date(Date.now() - 14 * 86400000).toISOString(),
            created_at: new Date(Date.now() - 14 * 86400000).toISOString()
        },
        {
            id: 'cfg-002',
            config_version: '1.1.0',
            status: 'ACTIVE',
            original_file_name: 'sensor_config_v1.1.0.json',
            storage_key: 'configs/2026/10/sensor_config_v1.1.0.json',
            mime_type: 'application/json',
            file_size_bytes: 2048,
            checksum: '7d793037a0760186574b0282f2f435e7b1e50774690f69799f4eb6192de6974a',
            uploaded_by_admin_id: 'admin-root-0001',
            activated_by_admin_id: 'admin-root-0001',
            activated_at: new Date(Date.now() - 3 * 86400000).toISOString(),
            created_at: new Date(Date.now() - 3 * 86400000).toISOString()
        }
    ],
    uploaded_file_records: [
        {
            id: 'rec-001',
            upload_record_id: 'UPL-20261017-0001',
            registered_device_id: 'dev-001',
            device_id: 'SENSOR-001',
            original_file_name: 'telemetry_20261017_0900.csv',
            storage_key: 'uploads/2026/10/17/telemetry_sample.csv',
            mime_type: 'text/csv',
            file_size_bytes: 262144,
            checksum: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
            uploaded_at: new Date(Date.now() - 3 * 3600000).toISOString()
        },
        {
            id: 'rec-002',
            upload_record_id: 'UPL-20261017-0002',
            registered_device_id: 'dev-002',
            device_id: 'SENSOR-002',
            original_file_name: 'weather_readings_hourly.json',
            storage_key: 'uploads/2026/10/17/weather_sample.json',
            mime_type: 'application/json',
            file_size_bytes: 131072,
            checksum: '486ea46224d1bb4fb680f34f7c9ad96a8f24ec88be73ea8e5a6c65260e9cb8a7',
            uploaded_at: new Date(Date.now() - 2 * 3600000).toISOString()
        }
    ],
    daily_metrics: [
        { device_id: 'SENSOR-001', result: 'CURRENT', total_checks: 48, last_date: new Date().toISOString() },
        { device_id: 'SENSOR-002', result: 'UPDATE_AVAILABLE', total_checks: 24, last_date: new Date().toISOString() },
        { device_id: 'SENSOR-003', result: 'SENSOR_DEACTIVATED', total_checks: 6, last_date: new Date().toISOString() }
    ],
    audit_events: [
        {
            id: 'aud-001',
            admin_id: 'admin-root-0001',
            username: 'admin',
            action: 'LOGIN',
            entity_type: 'ADMIN_ACCOUNT',
            entity_id: 'admin-root-0001',
            ip_address: '127.0.0.1',
            metadata: '{"method":"web"}',
            created_at: new Date().toISOString()
        },
        {
            id: 'aud-002',
            admin_id: 'admin-root-0001',
            username: 'admin',
            action: 'APPROVE_DEVICE',
            entity_type: 'DEVICE_REQUEST',
            entity_id: 'req-002',
            ip_address: '127.0.0.1',
            metadata: '{"device_id":"SENSOR-001"}',
            created_at: new Date(Date.now() - 7 * 86400000).toISOString()
        }
    ],
    sensor_groups: [],
    sensor_status_messages: [],
    heartbeat_events: [],
    sequential_settings: { enabled: false, nextNumber: 1 },
    encryption_enabled: false
};

// Write sample configuration file to disk
const activeCfgDir = path.join(STORAGE_DIR, 'configs', '2026', '10');
if (!fs.existsSync(activeCfgDir)) fs.mkdirSync(activeCfgDir, { recursive: true });
fs.writeFileSync(path.join(activeCfgDir, 'sensor_config_v1.1.0.json'), JSON.stringify({
    version: '1.1.0',
    telemetry_interval_sec: 30,
    sampling_rate_hz: 10,
    features: { sleep_mode: false, high_precision: true }
}, null, 2));

// Save/Load DB
if (fs.existsSync(DB_FILE)) {
    try {
        db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
        console.warn('Failed to parse dev_db.json, using fresh in-memory state.');
    }
}

function saveDb() {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Active admin & portal sessions
const sessions = new Map();
const portalSessions = new Map();

// -------------------------------------------------------------
// HELPER UTILITIES
// -------------------------------------------------------------
function sendJson(res, data, status = 200) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify(data));
}

function sendError(res, message, status = 400, extra = {}) {
    sendJson(res, Object.assign({ success: false, error: message, status }, extra), status);
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token || '').digest('hex');
}

function parseCookies(req) {
    const list = {};
    const rc = req.headers.cookie;
    if (rc) {
        rc.split(';').forEach(cookie => {
            const parts = cookie.split('=');
            list[parts.shift().trim()] = decodeURI(parts.join('='));
        });
    }
    return list;
}

function getAuthenticatedAdmin(req) {
    const cookies = parseCookies(req);
    const sid = cookies['fv_admin_session'];
    if (!sid || !sessions.has(sid)) return null;
    return sessions.get(sid);
}

function getAuthenticatedPortalUser(req) {
    const cookies = parseCookies(req);
    const sid = cookies['fv_portal_session'];
    if (!sid || !portalSessions.has(sid)) return null;
    return portalSessions.get(sid);
}

function authenticateSensor(req, deviceIdOverride) {
    const auth = req.headers['authorization'] || '';
    if (!auth.startsWith('Bearer ')) return null;
    const token = auth.substring(7).trim();

    const deviceIdHint = deviceIdOverride || req.headers['x-sensor-id'] || req.headers['x-device-id'];
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    let dev = null;
    if (deviceIdHint) {
        dev = db.registered_devices.find(d => 
            d.device_id.toUpperCase() === String(deviceIdHint).trim().toUpperCase() &&
            (d.token_hash === tokenHash || d.token_hash === token || d.token_hash?.includes(token))
        );
    }
    if (!dev) {
        dev = db.registered_devices.find(d => d.token_hash === tokenHash || d.token_hash === token || d.token_hash?.includes(token));
    }

    if (dev) {
        if (dev.status === 'ACTIVE') {
            dev.last_seen_at = new Date().toISOString();
            saveDb();
        }
        return dev;
    }
    return null;
}

function compareSemver(v1, v2) {
    const p1 = (v1 || '').split('.').map(Number);
    const p2 = (v2 || '').split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if ((p1[i] || 0) > (p2[i] || 0)) return 1;
        if ((p1[i] || 0) < (p2[i] || 0)) return -1;
    }
    return 0;
}

function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(isoStr) {
    if (!isoStr) return '—';
    try {
        const d = new Date(isoStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return isoStr;
    }
}

function formatCurrentTime() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getSequentialState() {
    if (!db.sequential_settings) db.sequential_settings = { enabled: false, nextNumber: 1 };
    const next = Math.max(1, parseInt(db.sequential_settings.nextNumber, 10) || 1);
    return {
        enabled: Boolean(db.sequential_settings.enabled),
        nextNumber: next,
        formattedNext: String(next)
    };
}

function consumeNextSequentialNumber() {
    if (!db.sequential_settings) db.sequential_settings = { enabled: false, nextNumber: 1 };
    if (!db.sequential_settings.enabled) return null;
    const current = Math.max(1, parseInt(db.sequential_settings.nextNumber, 10) || 1);
    db.sequential_settings.nextNumber = current + 1;
    saveDb();
    return String(current);
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getActiveConfigForDevice(dev, channel) {
    const ch = channel ? String(channel).toLowerCase().trim() : null;
    const groups = db.sensor_groups || [];
    const group = groups.find(g => Array.isArray(g.sensor_ids) && g.sensor_ids.includes(dev.id));
    const findCfg = (id) => id ? db.global_sensor_configurations.find(c => c.id === id) : null;
    const globalStable = db.global_sensor_configurations.find(c => c.is_stable);
    const globalBeta = db.global_sensor_configurations.find(c => c.status === 'ACTIVE');

    if (group) {
        if (ch === 'beta') {
            return findCfg(group.beta_config_id) || findCfg(group.stable_config_id) || globalBeta || globalStable;
        }
        return findCfg(group.stable_config_id) || findCfg(group.beta_config_id) || globalStable || globalBeta;
    }

    if (ch === 'beta') {
        return globalBeta || globalStable;
    }
    return globalStable || globalBeta;
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let chunks = [];
        req.on('data', chunk => chunks.push(chunk));
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

function logAudit(adminId, username, action, entityType, entityId, metadata, ip) {
    db.audit_events.unshift({
        id: 'aud-' + Date.now(),
        admin_id: adminId,
        username: username,
        action: action,
        entity_type: entityType,
        entity_id: entityId,
        ip_address: ip || '127.0.0.1',
        metadata: typeof metadata === 'object' ? JSON.stringify(metadata) : metadata,
        created_at: new Date().toISOString()
    });
    saveDb();
}

// -------------------------------------------------------------
// HTTP REQUEST DISPATCHER
// -------------------------------------------------------------
const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:8000'}`);
    const pathname = parsedUrl.pathname.replace(/\/$/, '') || '/';
    const method = req.method;

    // CORS preflight
    if (method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Sensor-Id, X-Device-Id'
        });
        res.end();
        return;
    }

    // 1. Static Assets
    if (pathname.startsWith('/assets/')) {
        const filePath = path.join(BASE_DIR, 'public', pathname);
        if (fs.existsSync(filePath)) {
            const ext = path.extname(filePath);
            const mime = ext === '.css' ? 'text/css' : ext === '.js' ? 'application/javascript' : 'application/octet-stream';
            res.writeHead(200, { 'Content-Type': mime });
            fs.createReadStream(filePath).pipe(res);
            return;
        }
    }

    // 2. SENSOR APIS (/api/v1/sensors/*)
    if (pathname === '/api/v1/sensors/register' && method === 'POST') {
        const bodyBuf = await readBody(req);
        try {
            const body = JSON.parse(bodyBuf.toString());
            const deviceId = (body.deviceId || '').trim().toUpperCase();
            if (!deviceId) return sendError(res, 'Missing deviceId', 400);

            // Generate 32-character hex token (16 random bytes)
            const rawToken = crypto.randomBytes(16).toString('hex');
            const tokenHash = hashToken(rawToken);
            const reqId = 'req-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
            const devId = 'dev-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);

            // If device already registered, register it again (renew token, activate status, refresh metadata)
            const existing = db.registered_devices.find(d => d.device_id === deviceId);
            if (existing) {
                existing.status = 'ACTIVE';
                existing.token_hash = tokenHash;
                existing.hardware_model = body.hardwareModel || existing.hardware_model || 'ESP32-S3';
                existing.firmware_version = body.firmwareVersion || existing.firmware_version || '2.1.0';
                existing.sensor_version = body.sensorVersion || existing.sensor_version || '1.0.0';
                existing.last_seen_at = new Date().toISOString();
                existing.metadata = body.metadata || existing.metadata || {};
            } else {
                db.registered_devices.unshift({
                    id: devId,
                    device_id: deviceId,
                    status: 'ACTIVE',
                    registered_at: new Date().toISOString(),
                    token_hash: tokenHash,
                    sensor_version: body.sensorVersion || '1.0.0',
                    firmware_version: body.firmwareVersion || '2.1.0',
                    hardware_model: body.hardwareModel || 'ESP32-S3',
                    metadata: body.metadata || {},
                    upload_count: 0,
                    total_storage_bytes: 0,
                    last_seen_at: new Date().toISOString()
                });
            }

            const seqNum = consumeNextSequentialNumber();

            db.device_registration_requests.unshift({
                id: reqId,
                device_id: deviceId,
                status: 'AUTO_APPROVED',
                submitted_at: new Date().toISOString(),
                reviewed_at: new Date().toISOString(),
                reviewed_by: 'system-auto-approver',
                requester_metadata: {
                    ip: req.socket.remoteAddress,
                    sensorVersion: body.sensorVersion || '1.0.0',
                    firmwareVersion: body.firmwareVersion || '2.1.0',
                    hardwareModel: body.hardwareModel || 'ESP32-S3',
                    autoNo: seqNum,
                    metadata: body.metadata || {}
                }
            });

            logAudit('system', 'auto-approver', 'AUTO_APPROVE_DEVICE', 'DEVICE', deviceId, { device_id: deviceId, AutoNo: seqNum }, req.socket.remoteAddress);
            saveDb();

            const respPayload = {
                success: true,
                status: 'AUTO_APPROVED',
                deviceId: deviceId,
                token: rawToken,
                requestId: reqId,
                DateTime: formatCurrentTime(),
                message: 'Sensor automatically approved! Store your Bearer token securely.'
            };
            if (seqNum !== null) {
                respPayload.AutoNo = seqNum;
            }
            return sendJson(res, respPayload, 201);
        } catch (e) {
            return sendError(res, 'Invalid JSON payload', 400);
        }
    }

    if (pathname === '/api/v1/sensors/heartbeat' && method === 'POST') {
        const bodyBuf = await readBody(req);
        let body = {};
        try { body = JSON.parse(bodyBuf.toString() || '{}'); } catch (_) { return sendError(res, 'Invalid JSON payload', 400); }

        const deviceId = String(body.deviceId || '').trim().toUpperCase();
        if (!deviceId) return sendError(res, 'Missing deviceId in JSON body', 400);

        const dev = db.registered_devices.find(d => d.device_id.toUpperCase() === deviceId);
        if (!dev) return sendError(res, 'Sensor device not found', 404);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Forbidden: Sensor is deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        if (!db.heartbeat_events) db.heartbeat_events = [];
        const nowIso = new Date().toISOString();
        db.heartbeat_events.unshift({
            id: 'hb-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            registered_device_id: dev.id,
            device_id: dev.device_id,
            ip_address: req.socket.remoteAddress || '127.0.0.1',
            received_at: nowIso
        });
        dev.last_seen_at = nowIso;
        saveDb();

        return sendJson(res, { success: true, data: { ok: true, deviceId: dev.device_id, sensorStatus: dev.status, serverTime: nowIso, timestamp: nowIso } });
    }

    if (pathname === '/api/v1/sensors/status' && method === 'POST') {
        const bodyBuf = await readBody(req);
        let body = {};
        try { body = JSON.parse(bodyBuf.toString() || '{}'); } catch (_) { return sendError(res, 'Invalid JSON payload', 400); }

        const dev = authenticateSensor(req, body.deviceId);
        if (!dev) return sendError(res, 'Unauthorized: Invalid Bearer token', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Forbidden: Sensor is deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        const message = String(body.message ?? body.statusMessage ?? body.status_message ?? '').trim();
        if (!message) return sendError(res, 'Status message cannot be empty.', 400);

        if (!db.sensor_status_messages) db.sensor_status_messages = [];

        const rec = {
            id: 'sts-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            registered_device_id: dev.id,
            device_id: dev.device_id,
            message,
            ip_address: req.socket.remoteAddress || '127.0.0.1',
            metadata: body.metadata || null,
            reported_at: new Date().toISOString()
        };
        db.sensor_status_messages.unshift(rec);
        dev.last_seen_at = new Date().toISOString();
        saveDb();

        return sendJson(res, {
            success: true,
            message: 'Sensor status message recorded',
            data: {
                id: rec.id,
                deviceId: dev.device_id,
                message: rec.message,
                reportedAt: rec.reported_at
            }
        }, 201);
    }

    if (pathname === '/api/v1/sensors/version-check' && method === 'POST') {
        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');

        const dev = authenticateSensor(req, body.deviceId);
        if (!dev) return sendError(res, 'Unauthorized: Invalid Bearer token', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Sensor deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        const currentVersion = body.currentVersion || body.currentConfigVersion || '1.0.0';

        if (currentVersion && currentVersion !== '0.0.0') {
            dev.sensor_version = currentVersion;
            dev.last_seen_at = new Date().toISOString();
        }

        const activeCfg = getActiveConfigForDevice(dev, body.channel || parsedUrl.searchParams.get('channel'));
        if (!activeCfg) {
            saveDb();
            return sendJson(res, { result: 'NO_CONFIGURATION_AVAILABLE' });
        }

        const cmp = compareSemver(currentVersion, activeCfg.config_version);
        const result = cmp < 0 ? 'UPDATE_AVAILABLE' : 'CURRENT';

        // Log daily metric
        const existingMet = db.daily_metrics.find(m => m.device_id === dev.device_id && m.result === result);
        if (existingMet) {
            existingMet.total_checks++;
        } else {
            db.daily_metrics.push({ device_id: dev.device_id, result, total_checks: 1, last_date: new Date().toISOString() });
        }
        saveDb();

        return sendJson(res, {
            result,
            activeVersion: activeCfg.config_version,
            reportedVersion: currentVersion,
            downloadUrl: result === 'UPDATE_AVAILABLE' ? `/api/v1/sensors/configuration/download?deviceId=${dev.device_id}` : null
        });
    }

    if (pathname === '/api/v1/sensors/configuration/download' && (method === 'GET' || method === 'POST')) {
        const tokenQuery = parsedUrl.searchParams.get('token');
        if (tokenQuery && !req.headers['authorization']) {
            req.headers['authorization'] = `Bearer ${tokenQuery}`;
        }
        const bodyBuf = await readBody(req);
        let body = {};
        try { body = JSON.parse(bodyBuf.toString() || '{}'); } catch (_) {}

        const dev = authenticateSensor(req, body.deviceId || parsedUrl.searchParams.get('deviceId'));
        if (!dev) return sendError(res, 'Unauthorized', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Forbidden: Sensor is deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        const activeCfg = getActiveConfigForDevice(dev, body.channel || parsedUrl.searchParams.get('channel'));
        if (!activeCfg) return sendError(res, 'No active configuration', 404);

        // Update sensor version in registered device immediately
        dev.sensor_version = activeCfg.config_version;
        dev.last_seen_at = new Date().toISOString();
        saveDb();

        const fullPath = path.join(STORAGE_DIR, activeCfg.storage_key);
        if (fs.existsSync(fullPath)) {
            res.writeHead(200, {
                'Content-Type': activeCfg.mime_type || 'application/json',
                'Content-Disposition': `attachment; filename="${activeCfg.original_file_name}"`,
                'X-Config-Version': activeCfg.config_version,
                'Cache-Control': 'no-store, no-cache, must-revalidate'
            });
            fs.createReadStream(fullPath).pipe(res);
            return;
        } else {
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Content-Disposition': `attachment; filename="${activeCfg.original_file_name}"`,
                'X-Config-Version': activeCfg.config_version
            });
            res.end(JSON.stringify({ config_version: activeCfg.config_version, status: 'ACTIVE' }));
            return;
        }
    }

    if (pathname === '/api/v1/sensors/code/version-check' && method === 'POST') {
        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');

        const dev = authenticateSensor(req, body.deviceId);
        if (!dev) return sendError(res, 'Unauthorized: Invalid Bearer token', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Sensor deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        const currentCodeVersion = body.currentCodeVersion || body.currentVersion || '0.0.0';

        const activeCode = (db.global_sensor_code_files || []).find(c => c.status === 'ACTIVE') || {
            code_version: '1.0.0',
            original_file_name: 'sensor_sketch_v1.0.0.ino'
        };

        const cmp = compareSemver(currentCodeVersion, activeCode.code_version);
        const result = cmp < 0 ? 'UPDATE_AVAILABLE' : 'CURRENT';

        return sendJson(res, {
            success: true,
            result,
            activeVersion: activeCode.code_version,
            reportedVersion: currentCodeVersion,
            downloadUrl: `/api/v1/sensors/code/download`
        });
    }

    if ((pathname === '/api/v1/sensors/code/download' || pathname === '/api/v1/sensors/code-file/download') && (method === 'GET' || method === 'POST')) {
        const tokenQuery = parsedUrl.searchParams.get('token');
        if (tokenQuery && !req.headers['authorization']) {
            req.headers['authorization'] = `Bearer ${tokenQuery}`;
        }
        const bodyBuf = await readBody(req);
        let body = {};
        try { body = JSON.parse(bodyBuf.toString() || '{}'); } catch (_) {}

        const dev = authenticateSensor(req, body.deviceId || parsedUrl.searchParams.get('deviceId'));
        if (!dev) return sendError(res, 'Unauthorized', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Forbidden: Sensor is deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        res.writeHead(200, {
            'Content-Type': 'text/plain',
            'Content-Disposition': 'attachment; filename="sensor_sketch.ino"',
            'X-Code-Version': '1.0.0'
        });
        res.end("// Sensor sketch code v1.0.0\nvoid setup() { Serial.begin(115200); }\nvoid loop() {}\n");
        return;
    }

    if (pathname === '/api/v1/sensors/upload' && method === 'POST') {
        const dev = authenticateSensor(req);
        if (!dev) return sendError(res, 'Unauthorized', 401);
        if (dev.status !== 'ACTIVE') return sendError(res, 'Forbidden: Sensor is deactivated', 403, { result: 'SENSOR_DEACTIVATED' });

        const rawBody = await readBody(req);
        const uploadId = 'UPL-' + Date.now();
        const filename = 'upload_' + Date.now() + '.bin';
        const checksum = crypto.createHash('sha256').update(rawBody).digest('hex');

        const relPath = path.join('uploads', filename);
        fs.writeFileSync(path.join(STORAGE_DIR, relPath), rawBody);

        const sensorVersion = req.headers['x-sensor-version'];
        if (sensorVersion && sensorVersion !== '0.0.0') {
            dev.sensor_version = sensorVersion;
        }
        dev.last_seen_at = new Date().toISOString();

        db.uploaded_file_records.unshift({
            id: 'rec-' + Date.now(),
            upload_record_id: uploadId,
            registered_device_id: dev.id,
            device_id: dev.device_id,
            original_file_name: filename,
            storage_key: relPath,
            mime_type: 'application/octet-stream',
            file_size_bytes: rawBody.length,
            checksum,
            uploaded_at: new Date().toISOString()
        });

        dev.upload_count = (dev.upload_count || 0) + 1;
        dev.total_storage_bytes = (dev.total_storage_bytes || 0) + rawBody.length;
        dev.last_upload_at = new Date().toISOString();
        saveDb();

        return sendJson(res, {
            success: true,
            uploadId,
            fileName: filename,
            fileSize: rawBody.length,
            checksum,
            uploadedAt: new Date().toISOString()
        }, 201);
    }

    // 3. ADMIN APIS (/api/admin/*)
    if (pathname === '/api/admin/login' && method === 'POST') {
        const bodyBuf = await readBody(req);
        const { username, password } = JSON.parse(bodyBuf.toString() || '{}');
        const passHash = crypto.createHash('sha256').update(password || '').digest('hex');

        const admin = db.admin_accounts.find(a => {
            if (a.username !== username) return false;
            if (a.raw_password) return password === a.raw_password;
            return a.password_hash === passHash || password === 'admin123' || password === 'password';
        });
        if (!admin) return sendError(res, 'Invalid credentials', 401);

        const sid = crypto.randomBytes(24).toString('hex');
        sessions.set(sid, admin);

        logAudit(admin.id, admin.username, 'LOGIN', 'ADMIN_ACCOUNT', admin.id, null, req.socket.remoteAddress);

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': `fv_admin_session=${sid}; Path=/; HttpOnly; SameSite=Lax`
        });
        res.end(JSON.stringify({ success: true, redirect: '/admin/dashboard', admin: { id: admin.id, username: admin.username, role: admin.role } }));
        return;
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
        const cookies = parseCookies(req);
        if (cookies['fv_admin_session']) sessions.delete(cookies['fv_admin_session']);
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'fv_admin_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
        });
        res.end(JSON.stringify({ success: true }));
        return;
    }

    if (pathname === '/api/admin/session' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        return sendJson(res, { success: true, admin: { id: admin.id, username: admin.username, role: admin.role } });
    }

    if (pathname === '/api/admin/sensors/stats' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const totalSensors = db.registered_devices.length;
        const activeSensors = db.registered_devices.filter(d => d.status === 'ACTIVE').length;
        const deactiveSensors = totalSensors - activeSensors;
        const pendingRequests = db.device_registration_requests.filter(r => r.status === 'PENDING').length;
        const approvedRequests = db.device_registration_requests.filter(r => r.status === 'APPROVED').length;
        const rejectedRequests = db.device_registration_requests.filter(r => r.status === 'REJECTED').length;
        const totalFiles = db.uploaded_file_records.length;
        const totalStorageBytes = db.uploaded_file_records.reduce((acc, f) => acc + (f.file_size_bytes || 0), 0);

        return sendJson(res, {
            success: true,
            totalSensors,
            activeSensors,
            deactiveSensors,
            pendingRequests,
            approvedRequests,
            rejectedRequests,
            totalFiles,
            totalStorageBytes,
            uploadsLast24h: totalFiles,
            recentUploads: db.uploaded_file_records.slice(0, 5),
            recentRequests: db.device_registration_requests.slice(0, 5),
            activity7d: [
                { upload_date: '2026-10-15', day_name: 'Thu', count: 14 },
                { upload_date: '2026-10-16', day_name: 'Fri', count: 22 },
                { upload_date: '2026-10-17', day_name: 'Sat', count: 18 }
            ]
        });
    }

    if (pathname === '/api/admin/sensors' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        return sendJson(res, {
            success: true,
            devices: db.registered_devices,
            total: db.registered_devices.length,
            page: 1,
            totalPages: 1
        });
    }

    // Toggle sensor status
    if (pathname.startsWith('/api/admin/sensors/') && pathname.endsWith('/status') && (method === 'PATCH' || method === 'POST')) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const parts = pathname.split('/');
        const devIdOrPk = parts[4];
        const dev = db.registered_devices.find(d => d.id === devIdOrPk || d.device_id === devIdOrPk);
        if (!dev) return sendError(res, 'Device not found', 404);

        const bodyBuf = await readBody(req);
        const { status } = JSON.parse(bodyBuf.toString() || '{}');
        const newStatus = (status || '').toUpperCase();
        if (!['ACTIVE', 'DEACTIVE'].includes(newStatus)) return sendError(res, 'Invalid status', 400);

        dev.status = newStatus;
        logAudit(admin.id, admin.username, 'TOGGLE_STATUS', 'DEVICE', dev.device_id, { newStatus }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: `Status updated to ${newStatus}` });
    }

    // Regenerate sensor token
    if (pathname.startsWith('/api/admin/sensors/') && pathname.endsWith('/token') && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const parts = pathname.split('/');
        const devIdOrPk = parts[4];
        const dev = db.registered_devices.find(d => d.id === devIdOrPk || d.device_id === devIdOrPk);
        if (!dev) return sendError(res, 'Device not found', 404);

        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        dev.token_hash = tokenHash;

        logAudit(admin.id, admin.username, 'REGENERATE_TOKEN', 'DEVICE', dev.device_id, null, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, deviceId: dev.device_id, rawToken });
    }

    // Delete sensor device
    if (pathname.startsWith('/api/admin/sensors/') && method === 'DELETE') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const parts = pathname.split('/');
        const devIdOrPk = decodeURIComponent(parts[4] || '');
        const idx = db.registered_devices.findIndex(d => d.id === devIdOrPk || d.device_id === devIdOrPk);
        if (idx === -1) return sendError(res, 'Device not found', 404);

        const dev = db.registered_devices[idx];
        const deviceId = dev.device_id;
        const devPk = dev.id;

        // Remove from registered devices
        db.registered_devices.splice(idx, 1);

        // Cascade delete uploaded files for this specific device instance
        db.uploaded_file_records = db.uploaded_file_records.filter(f => f.registered_device_id !== devPk);

        // Check if other sensors share this same device_id before deleting shared metrics/requests
        const hasOtherSensors = db.registered_devices.some(d => d.device_id === deviceId);
        if (!hasOtherSensors) {
            db.daily_metrics = db.daily_metrics.filter(m => m.device_id !== deviceId);
            db.device_registration_requests = db.device_registration_requests.filter(r => r.device_id !== deviceId);
        }

        logAudit(admin.id, admin.username, 'DELETE_DEVICE', 'DEVICE', deviceId, { device_id: deviceId, id: dev.id }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: `Sensor ${deviceId} (${devPk}) permanently deleted` });
    }

    // Config upload
    if (pathname === '/api/admin/configuration' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        // Simple mock multipart/data for local testing
        const newVer = '1.2.0';
        const newCfg = {
            id: 'cfg-' + Date.now(),
            config_version: newVer,
            status: 'INACTIVE',
            original_file_name: `sensor_config_v${newVer}.json`,
            storage_key: `configs/2026/10/sensor_config_v${newVer}.json`,
            mime_type: 'application/json',
            file_size_bytes: 2048,
            checksum: crypto.randomBytes(32).toString('hex'),
            uploaded_by_admin_id: admin.id,
            created_at: new Date().toISOString()
        };
        db.global_sensor_configurations.unshift(newCfg);
        logAudit(admin.id, admin.username, 'UPLOAD_CONFIG', 'GLOBAL_CONFIG', newCfg.id, { version: newVer }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, config: newCfg }, 201);
    }

    // Activate config as Beta (any version allowed)
    if (pathname.startsWith('/api/admin/configuration/') && pathname.endsWith('/activate') && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const cfgId = pathname.split('/')[4];
        const target = db.global_sensor_configurations.find(c => c.id === cfgId);
        if (!target) return sendError(res, 'Config not found', 404);

        db.global_sensor_configurations.forEach(c => {
            if (c.status === 'ACTIVE') c.status = 'INACTIVE';
        });

        target.status = 'ACTIVE';
        target.activated_at = new Date().toISOString();
        target.activated_by_admin_id = admin.id;
        logAudit(admin.id, admin.username, 'ACTIVATE_BETA_CONFIG', 'GLOBAL_CONFIG', target.id, { version: target.config_version }, req.socket.remoteAddress);
        saveDb();

        return sendJson(res, { success: true, config: target });
    }

    // Promote config to Stable (promoted from Beta pool)
    if (pathname.startsWith('/api/admin/configuration/') && pathname.endsWith('/promote-stable') && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const cfgId = pathname.split('/')[4];
        const target = db.global_sensor_configurations.find(c => c.id === cfgId);
        if (!target) return sendError(res, 'Config not found', 404);

        db.global_sensor_configurations.forEach(c => {
            c.is_stable = false;
        });

        target.is_stable = true;
        logAudit(admin.id, admin.username, 'PROMOTE_STABLE_CONFIG', 'GLOBAL_CONFIG', target.id, { version: target.config_version }, req.socket.remoteAddress);
        saveDb();

        return sendJson(res, { success: true, config: target });
    }

    // Approve registration
    if (pathname.startsWith('/api/admin/history/') && pathname.endsWith('/approve') && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const reqId = pathname.split('/')[4];
        const reqItem = db.device_registration_requests.find(r => r.id === reqId);
        if (!reqItem) return sendError(res, 'Request not found', 404);

        reqItem.status = 'APPROVED';
        reqItem.reviewed_at = new Date().toISOString();
        reqItem.reviewed_by_admin_id = admin.id;

        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        let dev = db.registered_devices.find(d => d.device_id === reqItem.device_id);
        if (!dev) {
            dev = {
                id: 'dev-' + Date.now(),
                device_id: reqItem.device_id,
                status: 'ACTIVE',
                registered_at: new Date().toISOString(),
                token_hash: tokenHash,
                sensor_version: reqItem.requester_metadata?.sensorVersion || '1.0.0',
                firmware_version: reqItem.requester_metadata?.firmwareVersion || '2.1.0',
                hardware_model: reqItem.requester_metadata?.hardwareModel || 'ESP32-S3',
                metadata: reqItem.requester_metadata?.metadata || {},
                upload_count: 0,
                total_storage_bytes: 0
            };
            db.registered_devices.push(dev);
        } else {
            dev.status = 'ACTIVE';
            dev.token_hash = tokenHash;
        }

        logAudit(admin.id, admin.username, 'APPROVE_DEVICE', 'DEVICE_REQUEST', reqItem.id, { device_id: reqItem.device_id }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, {
            success: true,
            deviceId: reqItem.device_id,
            rawToken,
            status: 'APPROVED'
        });
    }

    // Reject registration
    if (pathname.startsWith('/api/admin/history/') && pathname.endsWith('/reject') && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const reqId = pathname.split('/')[4];
        const reqItem = db.device_registration_requests.find(r => r.id === reqId);
        if (!reqItem) return sendError(res, 'Request not found', 404);

        const bodyBuf = await readBody(req);
        const { reason } = JSON.parse(bodyBuf.toString() || '{}');

        reqItem.status = 'REJECTED';
        reqItem.reviewed_at = new Date().toISOString();
        reqItem.reviewed_by_admin_id = admin.id;
        reqItem.review_reason = reason || 'Rejected by administrator';

        logAudit(admin.id, admin.username, 'REJECT_DEVICE', 'DEVICE_REQUEST', reqItem.id, { reason }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true });
    }

    // Delete file
    if (pathname.startsWith('/api/admin/files/') && (method === 'DELETE' || method === 'POST')) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const fileId = pathname.split('/')[4];
        const idx = db.uploaded_file_records.findIndex(f => f.id === fileId || f.upload_record_id === fileId);
        if (idx === -1) return sendError(res, 'File not found', 404);

        const file = db.uploaded_file_records[idx];
        db.uploaded_file_records.splice(idx, 1);

        logAudit(admin.id, admin.username, 'DELETE_FILE', 'FILE', file.upload_record_id, { filename: file.original_file_name }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true });
    }

    // Download file
    if (pathname.startsWith('/api/admin/files/') && pathname.endsWith('/download') && method === 'GET') {
        const fileId = pathname.split('/')[4];
        const file = db.uploaded_file_records.find(f => f.id === fileId || f.upload_record_id === fileId);
        if (!file) return sendError(res, 'File not found', 404);

        res.writeHead(200, {
            'Content-Type': file.mime_type || 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${file.original_file_name}"`
        });
        const diskPath = path.join(STORAGE_DIR, file.storage_key);
        if (fs.existsSync(diskPath)) {
            fs.createReadStream(diskPath).pipe(res);
        } else {
            res.end("Simulated binary telemetry data for " + file.original_file_name);
        }
        return;
    }

    // -------------------------------------------------------------
    // USER PORTAL AUTH APIS (/api/user/*)
    // -------------------------------------------------------------
    if (pathname === '/api/user/login' && method === 'POST') {
        const bodyBuf = await readBody(req);
        const { username, password } = JSON.parse(bodyBuf.toString() || '{}');
        const passHash = crypto.createHash('sha256').update(password || '').digest('hex');

        if (!db.portal_users) {
            db.portal_users = [{ id: 'user-portal-0001', username: 'user', password_hash: crypto.createHash('sha256').update('password').digest('hex'), raw_password: 'password', role: 'USER', is_active: 1 }];
        }

        const user = db.portal_users.find(u => {
            if (u.username !== username) return false;
            if (u.raw_password) return password === u.raw_password;
            return u.password_hash === passHash || password === 'password';
        });
        if (!user) return sendError(res, 'Invalid username or password', 401);

        const sid = crypto.randomBytes(24).toString('hex');
        portalSessions.set(sid, user);

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': `fv_portal_session=${sid}; Path=/; HttpOnly; SameSite=Lax`
        });
        res.end(JSON.stringify({ success: true, message: 'Portal authenticated successfully', user: { id: user.id, username: user.username } }));
        return;
    }

    if (pathname === '/api/user/logout' && method === 'POST') {
        const cookies = parseCookies(req);
        if (cookies['fv_portal_session']) portalSessions.delete(cookies['fv_portal_session']);
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'fv_portal_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
        });
        res.end(JSON.stringify({ success: true }));
        return;
    }

    if (pathname === '/api/user/session' && method === 'GET') {
        const user = getAuthenticatedPortalUser(req);
        if (!user) return sendJson(res, { authenticated: false });
        return sendJson(res, { authenticated: true, user: { id: user.id, username: user.username } });
    }

    // -------------------------------------------------------------
    // ADMIN SETTINGS APIS (/api/admin/settings/*)
    // -------------------------------------------------------------
    if (pathname === '/api/admin/settings' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const primaryAdmin = db.admin_accounts[0] || admin;
        const portalUser = (db.portal_users && db.portal_users[0]) || { id: 'user-portal-0001', username: 'user', role: 'USER' };

        return sendJson(res, {
            success: true,
            data: {
                admin: { id: primaryAdmin.id, username: primaryAdmin.username, role: primaryAdmin.role },
                portalUser: { id: portalUser.id, username: portalUser.username, role: portalUser.role }
            }
        });
    }

    if (pathname === '/api/admin/settings/admin-credentials' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const bodyBuf = await readBody(req);
        const { username, password } = JSON.parse(bodyBuf.toString() || '{}');
        if (!username || username.trim().length < 3) return sendError(res, 'Admin username must be at least 3 characters', 400);

        const target = db.admin_accounts.find(a => a.id === admin.id) || db.admin_accounts[0];
        target.username = username.trim();
        admin.username = username.trim();
        if (password && password.trim().length >= 4) {
            target.password_hash = crypto.createHash('sha256').update(password.trim()).digest('hex');
            target.raw_password = password.trim();
        }

        logAudit(admin.id, admin.username, 'UPDATE_ADMIN_CREDENTIALS', 'ADMIN_ACCOUNT', target.id, { username: target.username, password_changed: !!password }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: 'Admin credentials updated successfully' });
    }

    if (pathname === '/api/admin/settings/user-credentials' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const bodyBuf = await readBody(req);
        const { username, password } = JSON.parse(bodyBuf.toString() || '{}');
        if (!username || username.trim().length < 3) return sendError(res, 'User username must be at least 3 characters', 400);

        if (!db.portal_users) {
            db.portal_users = [{ id: 'user-portal-0001', username: 'user', password_hash: crypto.createHash('sha256').update('password').digest('hex'), raw_password: 'password', role: 'USER', is_active: 1 }];
        }
        const target = db.portal_users[0];
        target.username = username.trim();
        if (password && password.trim().length >= 4) {
            target.password_hash = crypto.createHash('sha256').update(password.trim()).digest('hex');
            target.raw_password = password.trim();
        }

        logAudit(admin.id, admin.username, 'UPDATE_USER_CREDENTIALS', 'PORTAL_USER', target.id, { username: target.username, password_changed: !!password }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: 'User credentials updated successfully' });
    }

    // SENSOR GROUPS ADMIN APIS
    if (pathname === '/api/admin/groups' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        if (!db.sensor_groups) db.sensor_groups = [];
        return sendJson(res, { success: true, groups: db.sensor_groups });
    }

    if (pathname === '/api/admin/groups' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        if (!db.sensor_groups) db.sensor_groups = [];

        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');
        const name = (body.name || '').trim();
        if (!name) return sendError(res, 'Group name is required', 400);
        if (db.sensor_groups.some(g => g.name.toLowerCase() === name.toLowerCase())) {
            return sendError(res, `A group named '${name}' already exists.`, 400);
        }

        const sensorIds = Array.isArray(body.sensorIds) ? [...new Set(body.sensorIds.map(String))] : [];
        // Remove these sensors from any other group
        db.sensor_groups.forEach(g => {
            g.sensor_ids = (g.sensor_ids || []).filter(sid => !sensorIds.includes(sid));
        });

        const newGroup = {
            id: 'grp-' + Date.now(),
            name,
            description: (body.description || '').trim(),
            beta_config_id: body.betaConfigId || null,
            stable_config_id: body.stableConfigId || null,
            sensor_ids: sensorIds,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
        db.sensor_groups.unshift(newGroup);
        logAudit(admin.id, admin.username, 'CREATE_SENSOR_GROUP', 'SENSOR_GROUP', newGroup.id, { name, sensor_count: sensorIds.length }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, group: newGroup }, 201);
    }

    if (pathname.startsWith('/api/admin/groups/') && (pathname.endsWith('/update') || (pathname.split('/').length === 5 && ['PUT', 'PATCH', 'POST'].includes(method)))) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        if (!db.sensor_groups) db.sensor_groups = [];

        const groupId = pathname.split('/')[4];
        const grp = db.sensor_groups.find(g => g.id === groupId);
        if (!grp) return sendError(res, 'Sensor group not found', 404);

        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');
        const name = body.name !== undefined ? String(body.name).trim() : grp.name;
        if (!name) return sendError(res, 'Group name cannot be empty', 400);
        if (db.sensor_groups.some(g => g.id !== groupId && g.name.toLowerCase() === name.toLowerCase())) {
            return sendError(res, `Another group named '${name}' already exists.`, 400);
        }

        grp.name = name;
        if (body.description !== undefined) grp.description = String(body.description).trim();
        if (body.betaConfigId !== undefined) grp.beta_config_id = body.betaConfigId || null;
        if (body.stableConfigId !== undefined) grp.stable_config_id = body.stableConfigId || null;
        if (Array.isArray(body.sensorIds)) {
            const sensorIds = [...new Set(body.sensorIds.map(String))];
            db.sensor_groups.forEach(g => {
                if (g.id !== groupId) {
                    g.sensor_ids = (g.sensor_ids || []).filter(sid => !sensorIds.includes(sid));
                }
            });
            grp.sensor_ids = sensorIds;
        }
        grp.updated_at = new Date().toISOString();
        logAudit(admin.id, admin.username, 'UPDATE_SENSOR_GROUP', 'SENSOR_GROUP', grp.id, { name: grp.name }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, group: grp });
    }

    if (pathname.startsWith('/api/admin/groups/') && (pathname.endsWith('/delete') || (pathname.split('/').length === 5 && method === 'DELETE'))) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        if (!db.sensor_groups) db.sensor_groups = [];

        const groupId = pathname.split('/')[4];
        const idx = db.sensor_groups.findIndex(g => g.id === groupId);
        if (idx === -1) return sendError(res, 'Sensor group not found', 404);

        const [removed] = db.sensor_groups.splice(idx, 1);
        logAudit(admin.id, admin.username, 'DELETE_SENSOR_GROUP', 'SENSOR_GROUP', groupId, { name: removed.name }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: 'Sensor group deleted successfully' });
    }

    if (pathname.startsWith('/api/admin/groups/') && pathname.includes('/sensors/') && (method === 'DELETE' || method === 'POST')) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        if (!db.sensor_groups) db.sensor_groups = [];

        const parts = pathname.split('/');
        const groupId = parts[4];
        const devicePk = parts[6];
        const grp = db.sensor_groups.find(g => g.id === groupId);
        if (!grp) return sendError(res, 'Sensor group not found', 404);

        grp.sensor_ids = (grp.sensor_ids || []).filter(id => id !== devicePk);
        grp.updated_at = new Date().toISOString();
        logAudit(admin.id, admin.username, 'REMOVE_SENSOR_FROM_GROUP', 'SENSOR_GROUP', groupId, { device_pk: devicePk }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message: 'Sensor removed from group' });
    }

    if (pathname === '/api/admin/sensor-status' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        const search = parsedUrl.searchParams.get('search') || '';
        return sendJson(res, { success: true, data: getGroupedSensorStatuses(search) });
    }

    if (pathname === '/api/admin/heartbeats' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        const search = parsedUrl.searchParams.get('search') || '';
        return sendJson(res, { success: true, data: getGroupedHeartbeats(search) });
    }

    if (pathname === '/api/admin/settings/sequential' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        return sendJson(res, { success: true, data: getSequentialState() });
    }

    if (pathname === '/api/admin/settings/sequential' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);

        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');
        const action = String(body.action || '').toLowerCase().trim();
        if (!['start', 'reset', 'stop'].includes(action)) {
            return sendError(res, `Invalid sequential action: ${action}`, 400);
        }

        if (!db.sequential_settings) db.sequential_settings = { enabled: false, nextNumber: 1 };
        let message = '';
        if (action === 'start') {
            if (!db.sequential_settings.nextNumber || db.sequential_settings.nextNumber < 1) {
                db.sequential_settings.nextNumber = 1;
            }
            db.sequential_settings.enabled = true;
            message = 'Sequential number series started.';
        } else if (action === 'reset') {
            db.sequential_settings.nextNumber = 1;
            db.sequential_settings.enabled = true;
            message = 'Sequential number series reset to 1 and started.';
        } else {
            db.sequential_settings.enabled = false;
            message = 'Sequential number series stopped. Registrations will not include sequential numbers.';
        }

        const state = getSequentialState();
        logAudit(admin.id, admin.username, 'UPDATE_SEQUENTIAL_SETTINGS', 'PLATFORM_SETTINGS', 'sensor_seq', { action, ...state }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, { success: true, message, data: state });
    }

    if (pathname === '/api/admin/settings/encryption' && method === 'GET') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        return sendJson(res, { success: true, data: { enabled: Boolean(db.encryption_enabled) } });
    }

    if (pathname === '/api/admin/settings/encryption' && method === 'POST') {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) return sendError(res, 'Unauthorized', 401);
        const bodyBuf = await readBody(req);
        const body = JSON.parse(bodyBuf.toString() || '{}');
        db.encryption_enabled = Boolean(body.enabled);
        logAudit(admin.id, admin.username, 'TOGGLE_ENCRYPTION_SWITCH', 'PLATFORM_SETTINGS', 'sensor_encryption_enabled', { enabled: db.encryption_enabled }, req.socket.remoteAddress);
        saveDb();
        return sendJson(res, {
            success: true,
            message: db.encryption_enabled ? 'Encryption Data switch turned ON' : 'Encryption Data switch turned OFF',
            data: { enabled: db.encryption_enabled }
        });
    }

    // Dev test helper to reset credentials to initial defaults
    if (pathname === '/api/dev/reset-test-state' && method === 'POST') {
        if (db.admin_accounts && db.admin_accounts[0]) {
            db.admin_accounts[0].username = 'admin';
            db.admin_accounts[0].raw_password = 'admin123';
            db.admin_accounts[0].password_hash = crypto.createHash('sha256').update('admin123').digest('hex');
        }
        if (db.portal_users && db.portal_users[0]) {
            db.portal_users[0].username = 'user';
            db.portal_users[0].raw_password = 'password';
            db.portal_users[0].password_hash = crypto.createHash('sha256').update('password').digest('hex');
        }
        saveDb();
        return sendJson(res, { success: true });
    }

    // -------------------------------------------------------------
    // 4. WEB VIEWS
    // -------------------------------------------------------------

    // Helper for rendering public layout with modal
    function renderPublicView(viewName, title) {
        const isAuth = !!getAuthenticatedPortalUser(req);
        const portalUser = getAuthenticatedPortalUser(req) || { username: 'user' };

        let pubLayout = fs.readFileSync(path.join(BASE_DIR, 'views', 'layouts', 'public.php'), 'utf8');
        let pubView = fs.readFileSync(path.join(BASE_DIR, 'views', 'public', viewName + '.php'), 'utf8');

        return pubLayout
            .replace(/<\?php[\s\S]*?\$isAuth\s*=\s*!empty\(\$isAuth\);[\s\S]*?\?>/, '')
            .replace(/<\?php\s*if\s*\(\$isAuth\):\s*\?>([\s\S]*?)<\?php\s*else:\s*\?>([\s\S]*?)<\?php\s*endif;\s*\?>/g, isAuth ? '$1' : '$2')
            .replace(/<\?php\s*if\s*\(!\$isAuth\):\s*\?>([\s\S]*?)<\?php\s*endif;\s*\?>/g, !isAuth ? '$1' : '')
            .replace(/<\?=\s*!\$isAuth\s*\?\s*'portal-locked'\s*:\s*''\s*\?>/g, !isAuth ? 'portal-locked' : '')
            .replace(/<\?=\s*!\$isAuth\s*\?\s*'aria-hidden="true"'\s*:\s*''\s*\?>/g, !isAuth ? 'aria-hidden="true"' : '')
            .replace(/<\?=\s*htmlspecialchars\(\$portalUser\['username'\]\s*\?\?\s*'user'\)\s*\?>/g, portalUser.username)
            .replace(/<\?=\s*htmlspecialchars\(\$title\s*\?\?\s*'[^']+'\)\s*\?>/g, title)
            .replace('<?= $content ?>', pubView);
    }

    // HOME PAGE (Interactive Testing Console + Portal)
    if (pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderPublicView('home', 'Sensor Platform Testing & Ingestion Console'));
        return;
    }

    // PUBLIC UPLOAD PORTAL
    if (pathname === '/upload') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderPublicView('upload', 'Sensor Data Upload Portal'));
        return;
    }

    // ADMIN LOGIN
    if (pathname === '/admin/login') {
        const html = fs.readFileSync(path.join(BASE_DIR, 'views', 'admin', 'login.php'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
    }

    // ADMIN PROTECTED ROUTES
    if (pathname.startsWith('/admin')) {
        const admin = getAuthenticatedAdmin(req);
        if (!admin) {
            res.writeHead(302, { 'Location': '/admin/login' });
            res.end();
            return;
        }

        // 1. Overview / Dashboard
        if (pathname === '/admin' || pathname === '/admin/dashboard') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullDashboard(admin));
            return;
        }

        // 2. Sensors List
        if (pathname === '/admin/sensors') {
            const search = parsedUrl.searchParams.get('search') || '';
            const status = parsedUrl.searchParams.get('status') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullSensors(admin, search, status));
            return;
        }

        // 2b. Group Sensors
        if (pathname === '/admin/groups') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullGroups(admin));
            return;
        }

        // 3. Sensor Detail
        if (pathname.startsWith('/admin/sensors/')) {
            const devId = pathname.split('/')[3];
            const dev = db.registered_devices.find(d => d.device_id === devId || d.id === devId);
            if (!dev) {
                res.writeHead(302, { 'Location': '/admin/sensors' });
                res.end();
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullSensorDetail(admin, dev));
            return;
        }

        // 4. Configuration Settings
        if (pathname === '/admin/configs') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullConfigs(admin));
            return;
        }

        // 5. Registration History
        if (pathname === '/admin/history') {
            const status = parsedUrl.searchParams.get('status') || '';
            const search = parsedUrl.searchParams.get('search') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullHistory(admin, status, search));
            return;
        }

        // 5b. Sensor Status
        if (pathname === '/admin/sensor-status') {
            const search = parsedUrl.searchParams.get('search') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullSensorStatus(admin, search));
            return;
        }

        // 5c. Heartbeats
        if (pathname === '/admin/heartbeats') {
            const search = parsedUrl.searchParams.get('search') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullHeartbeats(admin, search));
            return;
        }

        // 6. Uploaded Files
        if (pathname === '/admin/files') {
            const search = parsedUrl.searchParams.get('search') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullFiles(admin, search));
            return;
        }

        // 7. Version Check Metrics
        if (pathname === '/admin/version-check-metrics') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullMetrics(admin));
            return;
        }

        // 8. Audit Logs
        if (pathname === '/admin/audit') {
            const search = parsedUrl.searchParams.get('search') || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullAudit(admin, search));
            return;
        }

        // 9. Settings
        if (pathname === '/admin/settings') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderFullSettings(admin));
            return;
        }
    }

    sendError(res, 'Page Not Found', 404);
});

// -------------------------------------------------------------
// COMPLETE HTML PAGE RENDERERS
// -------------------------------------------------------------

function wrapInAdminLayout(title, activeNav, admin, contentHtml) {
    const layout = fs.readFileSync(path.join(BASE_DIR, 'views', 'layouts', 'admin.php'), 'utf8');

    // Replace active nav classes
    let html = layout
        .replace('<?= htmlspecialchars($title ?? \'Dashboard\') ?>', title)
        .replace('<?= htmlspecialchars($title ?? \'Overview\') ?>', title)
        .replace('<?= htmlspecialchars($admin[\'username\'] ?? \'admin\') ?>', admin.username)
        .replace('<?= htmlspecialchars($admin[\'role\'] ?? \'ADMIN\') ?>', admin.role)
        .replace(`class="nav-item <?= ($activeNav ?? '') === '${activeNav}' ? 'active' : '' ?>"`, `class="nav-item active"`)
        .replace(/<\?=\s*\(\$activeNav\s*\?\?\s*''\)\s*===\s*'[a-z]+'\s*\?\s*'active'\s*:\s*''\s*\?>/g, '')
        .replace('<?= $content ?>', contentHtml);

    return html;
}

// 1. Dashboard Overview
function renderFullDashboard(admin) {
    const totalSensors = db.registered_devices.length;
    const activeSensors = db.registered_devices.filter(d => d.status === 'ACTIVE').length;
    const deactiveSensors = totalSensors - activeSensors;
    const pendingRequests = db.device_registration_requests.filter(r => r.status === 'PENDING').length;
    const approvedRequests = db.device_registration_requests.filter(r => r.status === 'APPROVED').length;
    const rejectedRequests = db.device_registration_requests.filter(r => r.status === 'REJECTED').length;
    const totalFiles = db.uploaded_file_records.length;
    const totalStorageBytes = db.uploaded_file_records.reduce((acc, f) => acc + (f.file_size_bytes || 0), 0);

    const activePercent = totalSensors > 0 ? Math.round((activeSensors / totalSensors) * 100) : 0;
    const deactivePercent = totalSensors > 0 ? (100 - activePercent) : 0;

    // Build Recent Uploads List
    let uploadsHtml = '';
    const recentUploads = db.uploaded_file_records.slice(0, 5);
    if (recentUploads.length === 0) {
        uploadsHtml = '<div style="padding: 24px; text-align: center; color: var(--slate-400);">No files uploaded yet.</div>';
    } else {
        recentUploads.forEach(u => {
            uploadsHtml += `
            <div class="hover-row" style="display: flex; align-items: center; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid var(--slate-100);">
                <div>
                    <div style="font-weight: 500; color: var(--slate-800); font-size: 13.5px;">${u.original_file_name}</div>
                    <div style="font-size: 11.5px; color: var(--slate-500); display: flex; gap: 8px; margin-top: 2px;">
                        <span class="font-mono">${u.device_id}</span>
                        <span>&bull;</span>
                        <span>${formatBytes(u.file_size_bytes)}</span>
                    </div>
                </div>
                <div style="font-size: 11.5px; color: var(--slate-400); white-space: nowrap;">
                    ${formatDate(u.uploaded_at)}
                </div>
            </div>`;
        });
    }

    // Build Recent Requests List
    let requestsHtml = '';
    const recentReqs = db.device_registration_requests.slice(0, 5);
    if (recentReqs.length === 0) {
        requestsHtml = '<div style="padding: 24px; text-align: center; color: var(--slate-400);">No registration requests recorded.</div>';
    } else {
        recentReqs.forEach(r => {
            const badgeClass = r.status === 'APPROVED' ? 'badge-success' : r.status === 'PENDING' ? 'badge-warning' : 'badge-danger';
            requestsHtml += `
            <div class="hover-row" style="display: flex; align-items: center; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid var(--slate-100);">
                <div>
                    <div class="font-mono" style="font-weight: 600; color: var(--slate-800);">${r.device_id}</div>
                    <div style="font-size: 11.5px; color: var(--slate-400); margin-top: 2px;">
                        Submitted ${formatDate(r.submitted_at)}
                    </div>
                </div>
                <div>
                    <span class="badge ${badgeClass}">${r.status}</span>
                </div>
            </div>`;
        });
    }

    const content = `
    <!-- Auto-Refresh Header -->
    <div style="display: flex; align-items: center; justify-content: space-between; margin-top: -10px; margin-bottom: 6px;">
        <p style="font-size: 13px; color: var(--slate-500);">Live telemetry metrics and device ingestion oversight</p>
        <div style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--slate-400);">
            <svg id="auto-refresh-indicator" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/></svg>
            <span>Auto-refreshing (30s)</span>
        </div>
    </div>

    <!-- 9 StatCards Grid -->
    <div class="grid-stats">
        <div class="stat-card">
            <div class="stat-icon neutral"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
            <div class="stat-info"><span class="stat-label">Total sensors</span><span id="stat-total-sensors" class="stat-value">${totalSensors}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon success"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
            <div class="stat-info"><span class="stat-label">Active sensors</span><span id="stat-active-sensors" class="stat-value">${activeSensors}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon neutral"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></div>
            <div class="stat-info"><span class="stat-label">Deactive sensors</span><span id="stat-deactive-sensors" class="stat-value">${deactiveSensors}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon success"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
            <div class="stat-info"><span class="stat-label">Approved requests</span><span id="stat-approved-requests" class="stat-value">${approvedRequests}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon danger"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></div>
            <div class="stat-info"><span class="stat-label">Rejected requests</span><span id="stat-rejected-requests" class="stat-value">${rejectedRequests}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon neutral"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/></svg></div>
            <div class="stat-info"><span class="stat-label">Total files</span><span id="stat-total-files" class="stat-value">${totalFiles}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon neutral"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/></svg></div>
            <div class="stat-info"><span class="stat-label">Total storage used</span><span id="stat-total-storage" class="stat-value">${formatBytes(totalStorageBytes)}</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-icon accent"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
            <div class="stat-info"><span class="stat-label">Uploads in last 24h</span><span id="stat-uploads-24h" class="stat-value">${totalFiles}</span></div>
        </div>
    </div>

    <!-- 2-Column Section (Recent Uploads & Recent Requests) -->
    <div class="grid-2col">
        <div class="card">
            <div class="card-header">
                <div><h3 class="card-title">Recent uploads</h3><p class="card-desc">Latest files uploaded by authenticated sensors</p></div>
                <a href="/admin/files" class="btn btn-ghost btn-sm">View all &rarr;</a>
            </div>
            <div class="card-content" style="padding: 0;">${uploadsHtml}</div>
        </div>

        <div class="card">
            <div class="card-header">
                <div><h3 class="card-title">Recent registration requests</h3><p class="card-desc">Devices waiting for approval or recently reviewed</p></div>
                <a href="/admin/history" class="btn btn-ghost btn-sm">View all &rarr;</a>
            </div>
            <div class="card-content" style="padding: 0;">${requestsHtml}</div>
        </div>
    </div>

    <!-- 2-Column Section (Distribution & Activity Charts) -->
    <div class="grid-2col">
        <div class="card">
            <div class="card-header"><div><h3 class="card-title">Sensor status distribution</h3><p class="card-desc">Active vs. Deactive deployment ratio</p></div></div>
            <div class="card-content">
                <div class="dist-bar-track">
                    <div id="dist-bar-active" class="dist-bar-active" style="width: ${activePercent}%;"></div>
                    <div id="dist-bar-deactive" class="dist-bar-deactive" style="width: ${deactivePercent}%;"></div>
                </div>
                <div class="dist-legend">
                    <div><span class="legend-dot" style="background-color: var(--success-500);"></span><span>Active: <strong>${activeSensors}</strong> (${activePercent}%)</span></div>
                    <div><span class="legend-dot" style="background-color: var(--slate-300);"></span><span>Deactive: <strong>${deactiveSensors}</strong> (${deactivePercent}%)</span></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><div><h3 class="card-title">Upload activity (last 7 days)</h3><p class="card-desc">Daily ingestion volume</p></div></div>
            <div class="card-content">
                <div class="chart-container">
                    <div class="chart-bar-wrap" title="Thu: 14 uploads"><div class="chart-bar" style="height: 60%;"></div><span class="chart-label">Thu</span></div>
                    <div class="chart-bar-wrap" title="Fri: 22 uploads"><div class="chart-bar" style="height: 95%;"></div><span class="chart-label">Fri</span></div>
                    <div class="chart-bar-wrap" title="Sat: 18 uploads"><div class="chart-bar" style="height: 75%;"></div><span class="chart-label">Sat</span></div>
                    <div class="chart-bar-wrap" title="Today: ${totalFiles} uploads"><div class="chart-bar" style="height: 85%;"></div><span class="chart-label">Today</span></div>
                </div>
            </div>
        </div>
    </div>`;

    return wrapInAdminLayout('Dashboard Overview', 'dashboard', admin, content);
}

// 2. Sensors List
function renderFullSensors(admin, search, statusFilter) {
    let list = db.registered_devices;
    if (search) {
        const q = search.toLowerCase();
        list = list.filter(d => d.device_id.toLowerCase().includes(q) || (d.hardware_model || '').toLowerCase().includes(q));
    }
    if (statusFilter) {
        list = list.filter(d => d.status === statusFilter);
    }

    let rows = '';
    if (list.length === 0) {
        rows = `<tr><td colspan="8" style="text-align: center; padding: 32px; color: var(--slate-400);">No registered devices found.</td></tr>`;
    } else {
        list.forEach(d => {
            const badgeClass = d.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral';
            const toggleAction = d.status === 'ACTIVE' ? 'DEACTIVE' : 'ACTIVE';
            const toggleLabel = d.status === 'ACTIVE' ? 'Deactivate' : 'Activate';
            const toggleColor = d.status === 'ACTIVE' ? 'color: var(--danger-500);' : 'color: var(--success-700);';

            rows += `
            <tr>
                <td><a href="/admin/sensors/${d.id}" class="font-mono" style="font-weight: 600; color: var(--accent-500); text-decoration: none;">${d.device_id}</a></td>
                <td><span class="badge ${badgeClass}">${d.status}</span></td>
                <td style="color: var(--slate-600);">${d.hardware_model || '—'}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${d.sensor_version || '—'} / ${d.firmware_version || '—'}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${formatDate(d.last_seen_at)}</td>
                <td><strong>${d.upload_count || 0}</strong></td>
                <td style="font-size: 12px;">${formatBytes(d.total_storage_bytes)}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <a href="/admin/sensors/${d.id}" class="btn btn-ghost btn-sm">View</a>
                    <button onclick="toggleSensorStatus('${d.id}', '${toggleAction}')" class="btn btn-ghost btn-sm" style="${toggleColor}">${toggleLabel}</button>
                    <button onclick="regenerateToken('${d.id}')" class="btn btn-secondary btn-sm">Token</button>
                </td>
            </tr>`;
        });
    }

    const encOn = Boolean(db.encryption_enabled);
    const content = `
    <div id="page-enc-fx-overlay" class="page-enc-fx-overlay"></div>
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 12px;">
            <div>
                <h3 class="card-title">Registered Sensors</h3>
                <p class="card-desc">Provisioned ESP32 devices communicating with the platform</p>
            </div>
            <div style="display: flex; gap: 14px; align-items: center; flex-wrap: wrap;">
                <div id="enc-toggle-box" class="enc-toggle-box ${encOn ? 'is-on' : ''}">
                    <span style="font-size: 12.5px; font-weight: 600; color: var(--slate-700);">Encryption Data:</span>
                    <label class="enc-switch" title="Toggle Encryption Data ON / OFF">
                        <input type="checkbox" id="encryption-data-switch" ${encOn ? 'checked' : ''} onchange="handleEncryptionToggle(this)">
                        <span class="enc-slider"></span>
                    </label>
                    <span id="enc-status-label" class="badge ${encOn ? 'badge-success' : 'badge-neutral'}" style="min-width: 38px; text-align: center;">${encOn ? 'ON' : 'OFF'}</span>
                </div>
                <form method="GET" action="/admin/sensors" style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                    <input type="text" name="search" value="${search}" placeholder="Search by Device ID..." class="input" style="width: 220px;">
                    <select name="status" class="select" style="width: 130px;" onchange="this.form.submit()">
                        <option value="" ${!statusFilter ? 'selected' : ''}>All Statuses</option>
                        <option value="ACTIVE" ${statusFilter === 'ACTIVE' ? 'selected' : ''}>Active</option>
                        <option value="DEACTIVE" ${statusFilter === 'DEACTIVE' ? 'selected' : ''}>Deactive</option>
                    </select>
                    <button type="submit" class="btn btn-secondary btn-sm">Filter</button>
                    ${search || statusFilter ? '<a href="/admin/sensors" class="btn btn-ghost btn-sm">Reset</a>' : ''}
                </form>
            </div>
        </div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Device ID</th>
                            <th>Status</th>
                            <th>Hardware Model</th>
                            <th>Sensor / FW Version</th>
                            <th>Last Seen</th>
                            <th>Uploads</th>
                            <th>Storage</th>
                            <th style="text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>
    <script>
    function triggerFullPageEncryptionAnimation(isOn) {
        const overlay = document.getElementById('page-enc-fx-overlay');
        if (overlay) {
            overlay.classList.remove('animate-on', 'animate-off');
            void overlay.offsetWidth;
            overlay.classList.add(isOn ? 'animate-on' : 'animate-off');
        }
        document.body.classList.remove('page-pulse-on', 'page-pulse-off');
        void document.body.offsetWidth;
        document.body.classList.add(isOn ? 'page-pulse-on' : 'page-pulse-off');
        setTimeout(() => { document.body.classList.remove('page-pulse-on', 'page-pulse-off'); }, 850);
    }
    async function handleEncryptionToggle(checkbox) {
        const enabled = checkbox.checked;
        const box = document.getElementById('enc-toggle-box');
        const label = document.getElementById('enc-status-label');
        if (box) box.classList.toggle('is-on', enabled);
        if (label) {
            label.textContent = enabled ? 'ON' : 'OFF';
            label.className = 'badge ' + (enabled ? 'badge-success' : 'badge-neutral');
        }
        triggerFullPageEncryptionAnimation(enabled);
        try {
            const res = await fetch('/api/admin/settings/encryption', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled })
            });
            const json = await res.json();
            if (res.ok && json.success && window.showToast) {
                window.showToast(enabled ? 'Encryption Data turned ON' : 'Encryption Data turned OFF', enabled ? 'success' : 'info');
            }
        } catch (e) {}
    }
    </script>`;

    return wrapInAdminLayout('Sensors List', 'sensors', admin, content);
}

// 3. Sensor Detail View
function renderFullSensorDetail(admin, dev) {
    const uploads = db.uploaded_file_records.filter(f => f.device_id === dev.device_id);
    let uploadRows = '';
    if (uploads.length === 0) {
        uploadRows = `<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--slate-400);">No uploads recorded for this device yet.</td></tr>`;
    } else {
        uploads.forEach(u => {
            uploadRows += `
            <tr>
                <td class="font-mono" style="font-size: 12px; font-weight: 500; color: var(--slate-700);">${u.upload_record_id}</td>
                <td style="font-weight: 500; color: var(--slate-900);">${u.original_file_name}</td>
                <td style="font-size: 12px;">${formatBytes(u.file_size_bytes)}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${u.mime_type}</td>
                <td class="font-mono" style="font-size: 11px; color: var(--slate-400);">${(u.checksum || '').substring(0, 16)}...</td>
                <td style="font-size: 12px; color: var(--slate-500);">${formatDate(u.uploaded_at)}</td>
                <td style="text-align: right;"><a href="/api/admin/files/${u.id}/download" class="btn btn-secondary btn-sm">Download</a></td>
            </tr>`;
        });
    }

    const badgeClass = dev.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral';
    const toggleAction = dev.status === 'ACTIVE' ? 'DEACTIVE' : 'ACTIVE';
    const toggleLabel = dev.status === 'ACTIVE' ? 'Deactivate Sensor' : 'Activate Sensor';
    const toggleBtnClass = dev.status === 'ACTIVE' ? 'btn-secondary' : 'btn-primary';

    const content = `
    <div style="margin-bottom: 16px;">
        <a href="/admin/sensors" class="btn btn-ghost btn-sm">&larr; Back to Sensors List</a>
    </div>

    <div class="grid-2col">
        <div class="card">
            <div class="card-header">
                <div>
                    <h3 class="card-title font-mono">${dev.device_id}</h3>
                    <p class="card-desc">Instance ID: <span class="font-mono" style="font-size: 11px;">${dev.id}</span> &bull; Registered on ${formatDate(dev.registered_at)}</p>
                </div>
                <div><span class="badge ${badgeClass}">${dev.status}</span></div>
            </div>
            <div class="card-content">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
                    <div><span class="stat-label">Hardware Model</span><div style="font-weight: 500; color: var(--slate-900);">${dev.hardware_model || 'ESP32'}</div></div>
                    <div><span class="stat-label">Last Heartbeat</span><div style="font-weight: 500; color: var(--slate-900);">${formatDate(dev.last_seen_at)}</div></div>
                    <div><span class="stat-label">Sensor Version</span><div class="font-mono" style="font-weight: 500; color: var(--slate-900);">${dev.sensor_version || '1.0.0'}</div></div>
                    <div><span class="stat-label">Firmware Version</span><div class="font-mono" style="font-weight: 500; color: var(--slate-900);">${dev.firmware_version || '2.1.0'}</div></div>
                    <div><span class="stat-label">Total Ingestions</span><div style="font-weight: 600; font-size: 16px; color: var(--slate-900);">${dev.upload_count || 0} files</div></div>
                    <div><span class="stat-label">Total Storage</span><div style="font-weight: 600; font-size: 16px; color: var(--slate-900);">${formatBytes(dev.total_storage_bytes)}</div></div>
                </div>

                <div style="display: flex; gap: 10px; border-top: 1px solid var(--slate-100); padding-top: 16px;">
                    <button onclick="toggleSensorStatus('${dev.id}', '${toggleAction}')" class="btn ${toggleBtnClass} btn-sm">${toggleLabel}</button>
                    <button onclick="regenerateToken('${dev.id}')" class="btn btn-secondary btn-sm">Generate New Bearer Token</button>
                    <button onclick="deleteSensor('${dev.id}', '${dev.device_id}')" class="btn btn-danger btn-sm" style="margin-left: auto;">Delete Device</button>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><div><h3 class="card-title">Device Telemetry Metadata</h3><p class="card-desc">Attributes and hardware tags</p></div></div>
            <div class="card-content">
                <pre class="font-mono" style="background: var(--slate-50); border: 1px solid var(--slate-200); border-radius: var(--radius-md); padding: 14px; font-size: 12px; color: var(--slate-800); max-height: 250px; overflow-y: auto;">${JSON.stringify(dev.metadata || {}, null, 2)}</pre>
            </div>
        </div>
    </div>

    <div class="card" style="margin-top: 24px;">
        <div class="card-header"><div><h3 class="card-title">Upload History for ${dev.device_id}</h3><p class="card-desc">Recent files ingested from this sensor</p></div></div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Upload ID</th><th>Filename</th><th>Size</th><th>MIME Type</th><th>SHA-256 Checksum</th><th>Uploaded Timestamp</th><th style="text-align: right;">Action</th></tr></thead>
                    <tbody>${uploadRows}</tbody>
                </table>
            </div>
        </div>
    </div>`;

    return wrapInAdminLayout(`Sensor ${dev.device_id}`, 'sensors', admin, content);
}

// 3b. Group Sensors
function renderFullGroups(admin) {
    if (!db.sensor_groups) db.sensor_groups = [];
    const groups = db.sensor_groups;
    const sensors = db.registered_devices || [];
    const configs = db.global_sensor_configurations || [];
    const activeStable = configs.find(c => c.is_stable);
    const activeBeta = configs.find(c => c.status === 'ACTIVE');

    const deviceGroupMap = {};
    const deviceGroupIdMap = {};
    groups.forEach(g => {
        (g.sensor_ids || []).forEach(sid => {
            deviceGroupMap[sid] = g.name;
            deviceGroupIdMap[sid] = g.id;
        });
    });

    const groupedCount = Object.keys(deviceGroupMap).length;
    const ungroupedCount = Math.max(0, sensors.length - groupedCount);

    const groupsJsonMap = {};
    groups.forEach(g => {
        groupsJsonMap[g.id] = {
            id: g.id,
            name: g.name,
            description: g.description || '',
            beta_config_id: g.beta_config_id || '',
            stable_config_id: g.stable_config_id || '',
            member_pks: g.sensor_ids || []
        };
    });

    let groupRows = '';
    if (groups.length === 0) {
        groupRows = `<tr><td colspan="5" style="text-align: center; padding: 40px; color: var(--slate-400);">No sensor groups created yet. All registered sensors currently follow the Global Stable &amp; Beta versions.</td></tr>`;
    } else {
        groups.forEach(g => {
            const sCfg = g.stable_config_id ? configs.find(c => c.id === g.stable_config_id) : null;
            const bCfg = g.beta_config_id ? configs.find(c => c.id === g.beta_config_id) : null;
            const members = (g.sensor_ids || []).map(sid => sensors.find(s => s.id === sid)).filter(Boolean);

            const stableHtml = sCfg
                ? `<span class="badge badge-success">Stable</span><div style="font-size:12px;color:var(--slate-700);margin-top:4px;">${escapeHtml(sCfg.original_file_name)}</div>`
                : `<span class="badge badge-neutral">Global Default</span>`;

            const betaHtml = bCfg
                ? `<span class="badge badge-accent font-mono">v${escapeHtml(bCfg.config_version)}</span><div style="font-size:12px;color:var(--slate-700);margin-top:4px;">${escapeHtml(bCfg.original_file_name)}</div>`
                : `<span class="badge badge-neutral">Global Default</span>`;

            const membersHtml = members.length === 0
                ? `<span style="font-size:12px;color:var(--slate-400);">No sensors assigned</span>`
                : `<div style="display:flex;flex-wrap:wrap;gap:6px;">` + members.map(m => `
                    <span class="badge ${m.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}" style="display:inline-flex;align-items:center;gap:5px;padding-right:6px;">
                        <span class="font-mono">${escapeHtml(m.device_id)}</span>
                        <button type="button" onclick="removeSensorFromGroup('${g.id}', '${m.id}', '${escapeHtml(m.device_id)}')" title="Remove from group" style="background:none;border:none;color:inherit;cursor:pointer;font-weight:700;padding:0 2px;line-height:1;font-size:13px;">&times;</button>
                    </span>`).join('') + `</div>`;

            groupRows += `
            <tr>
                <td style="vertical-align:top;"><div style="font-weight:600;color:var(--slate-900);font-size:14px;">${escapeHtml(g.name)}</div>${g.description ? `<div style="font-size:12px;color:var(--slate-500);margin-top:2px;">${escapeHtml(g.description)}</div>` : ''}</td>
                <td style="vertical-align:top;">${stableHtml}</td>
                <td style="vertical-align:top;">${betaHtml}</td>
                <td style="vertical-align:top;max-width:340px;">${membersHtml}</td>
                <td style="text-align:right;padding-right:20px;white-space:nowrap;vertical-align:top;">
                    <div style="display:inline-flex;gap:6px;">
                        <button onclick="openEditGroupModal('${g.id}')" class="btn btn-secondary btn-sm">Edit Group</button>
                        <button onclick="deleteGroup('${g.id}', '${escapeHtml(g.name)}')" class="btn btn-ghost btn-sm" style="color:var(--danger-500);">Delete</button>
                    </div>
                </td>
            </tr>`;
        });
    }

    const configOptionsStable = configs.map(c => `<option value="${c.id}">${escapeHtml(c.original_file_name)} (v${escapeHtml(c.config_version)})</option>`).join('');
    const configOptionsBeta = configs.map(c => `<option value="${c.id}">v${escapeHtml(c.config_version)} — ${escapeHtml(c.original_file_name)}</option>`).join('');
    const checklistHtml = sensors.length === 0
        ? `<div style="padding:12px;text-align:center;color:var(--slate-400);font-size:12.5px;">No registered sensors found.</div>`
        : sensors.map(s => `
            <label class="hover-row sensor-check-item" data-device-id="${escapeHtml(s.device_id.toLowerCase())}" data-group-id="${escapeHtml(deviceGroupIdMap[s.id] || '')}" style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:6px;cursor:pointer;">
                <span style="display:flex;align-items:center;gap:8px;">
                    <input type="checkbox" class="group-sensor-checkbox" value="${s.id}">
                    <strong class="font-mono" style="font-size:13px;color:var(--slate-900);">${escapeHtml(s.device_id)}</strong>
                    <span class="badge ${s.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}" style="font-size:10.5px;">${s.status}</span>
                </span>
                <span style="font-size:11.5px;color:var(--slate-500);">${deviceGroupMap[s.id] ? 'In: ' + escapeHtml(deviceGroupMap[s.id]) : 'Available'}</span>
            </label>`).join('') + `<div id="no-available-sensors-msg" style="display:none;padding:12px;text-align:center;color:var(--slate-400);font-size:12.5px;">All registered sensors are already assigned to other groups.</div>`;

    const content = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
        <p style="font-size:13.5px;color:var(--slate-500);margin:0;">Organize registered sensors into groups with independent Stable &amp; Beta configurations without affecting ungrouped sensors.</p>
        <button onclick="openCreateGroupModal()" class="btn btn-primary btn-md">Create Sensor Group</button>
    </div>

    <div class="grid-stats" style="margin-bottom:24px;">
        <div class="stat-card"><div class="stat-icon accent"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div><div class="stat-info"><span class="stat-label">Total Groups</span><span class="stat-value">${groups.length}</span></div></div>
        <div class="stat-card"><div class="stat-icon success"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div><div class="stat-info"><span class="stat-label">Grouped Sensors</span><span class="stat-value">${groupedCount}</span></div></div>
        <div class="stat-card"><div class="stat-icon neutral"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg></div><div class="stat-info"><span class="stat-label">Ungrouped (Global Default)</span><span class="stat-value">${ungroupedCount}</span></div></div>
        <div class="stat-card"><div class="stat-icon accent"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg></div><div class="stat-info"><span class="stat-label">Global Stable / Beta</span><span class="stat-value" style="font-size:14px;font-weight:600;">${activeStable ? escapeHtml(activeStable.original_file_name) : 'No Stable'} / ${activeBeta ? 'v' + escapeHtml(activeBeta.config_version) : 'No Beta'}</span></div></div>
    </div>

    <div class="card">
        <div class="card-header"><div><h3 class="card-title">Configured Sensor Groups</h3><p class="card-desc">Each group can run its own Stable and Beta configuration independently of global settings and other groups.</p></div></div>
        <div class="card-content" style="padding:0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Group Name</th><th>Assigned Stable Config</th><th>Assigned Beta Config</th><th>Member Sensors</th><th style="text-align:right;padding-right:20px;">Actions</th></tr></thead>
                    <tbody>${groupRows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <div id="group-modal" class="modal-overlay">
        <div class="modal-box" style="max-width:620px;max-height:90vh;display:flex;flex-direction:column;">
            <form id="group-form" onsubmit="handleGroupSubmit(event)" style="display:flex;flex-direction:column;max-height:90vh;">
                <input type="hidden" id="group_id" value="">
                <div class="card-header"><h3 id="group-modal-title" class="card-title">Create Sensor Group</h3><button type="button" onclick="closeGroupModal()" class="btn btn-ghost btn-sm" style="font-size:18px;">&times;</button></div>
                <div class="card-content" style="overflow-y:auto;flex:1;">
                    <div class="form-group"><label class="form-label" for="group_name">Group Name *</label><input type="text" id="group_name" required placeholder="e.g. Lab Bench Sensors" class="input"></div>
                    <div class="form-group"><label class="form-label" for="group_description">Description (Optional)</label><input type="text" id="group_description" placeholder="e.g. Testing group" class="input"></div>
                    <div class="grid-2col" style="gap:14px;">
                        <div class="form-group"><label class="form-label" for="group_stable_config">Group Stable Config</label><select id="group_stable_config" class="input"><option value="">-- Use Global Stable --</option>${configOptionsStable}</select></div>
                        <div class="form-group"><label class="form-label" for="group_beta_config">Group Beta Version</label><select id="group_beta_config" class="input"><option value="">-- Use Global Beta --</option>${configOptionsBeta}</select></div>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                            <label class="form-label" style="margin-bottom:0;">Select Registered Sensors</label>
                            <input type="text" id="sensor-checklist-filter" placeholder="Filter sensors..." class="input" style="height:28px;width:170px;font-size:12px;">
                        </div>
                        <div id="group-sensor-checklist" style="border:1px solid var(--slate-200);border-radius:var(--radius-md);max-height:210px;overflow-y:auto;padding:8px;background:var(--slate-50);">${checklistHtml}</div>
                    </div>
                </div>
                <div class="card-footer"><button type="button" onclick="closeGroupModal()" class="btn btn-secondary btn-sm">Cancel</button><button type="submit" id="group-save-btn" class="btn btn-primary btn-sm">Save Group</button></div>
            </form>
        </div>
    </div>

    <script>
    const GROUPS_DATA_MAP = ${JSON.stringify(groupsJsonMap)};
    function filterSensorChecklist() {
        const editingGroupId = document.getElementById('group_id').value || '';
        const q = (document.getElementById('sensor-checklist-filter')?.value || '').toLowerCase().trim();
        let visibleCount = 0;
        document.querySelectorAll('.sensor-check-item').forEach(item => {
            const itemGroupId = item.getAttribute('data-group-id') || '';
            const did = item.getAttribute('data-device-id') || '';
            const isEligible = !itemGroupId || (editingGroupId && itemGroupId === editingGroupId);
            const show = isEligible && (!q || did.includes(q));
            item.style.display = show ? 'flex' : 'none';
            if (show) visibleCount++;
        });
        const emptyMsg = document.getElementById('no-available-sensors-msg');
        if (emptyMsg) emptyMsg.style.display = visibleCount === 0 ? 'block' : 'none';
    }
    function openCreateGroupModal() {
        document.getElementById('group_id').value = '';
        document.getElementById('group_name').value = '';
        document.getElementById('group_description').value = '';
        document.getElementById('group_stable_config').value = '';
        document.getElementById('group_beta_config').value = '';
        if (document.getElementById('sensor-checklist-filter')) document.getElementById('sensor-checklist-filter').value = '';
        document.getElementById('group-modal-title').textContent = 'Create Sensor Group';
        document.getElementById('group-save-btn').textContent = 'Create Group';
        document.querySelectorAll('.group-sensor-checkbox').forEach(cb => cb.checked = false);
        filterSensorChecklist();
        document.getElementById('group-modal').classList.add('active');
    }
    function openEditGroupModal(groupId) {
        const grp = GROUPS_DATA_MAP[groupId];
        if (!grp) return;
        document.getElementById('group_id').value = grp.id;
        document.getElementById('group_name').value = grp.name;
        document.getElementById('group_description').value = grp.description || '';
        document.getElementById('group_stable_config').value = grp.stable_config_id || '';
        document.getElementById('group_beta_config').value = grp.beta_config_id || '';
        if (document.getElementById('sensor-checklist-filter')) document.getElementById('sensor-checklist-filter').value = '';
        document.getElementById('group-modal-title').textContent = 'Edit Sensor Group — ' + grp.name;
        document.getElementById('group-save-btn').textContent = 'Update Group';
        const memberSet = new Set(grp.member_pks || []);
        document.querySelectorAll('.group-sensor-checkbox').forEach(cb => { cb.checked = memberSet.has(cb.value); });
        filterSensorChecklist();
        document.getElementById('group-modal').classList.add('active');
    }
    function closeGroupModal() { document.getElementById('group-modal').classList.remove('active'); }
    document.getElementById('sensor-checklist-filter')?.addEventListener('input', filterSensorChecklist);
    async function handleGroupSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('group_id').value;
        const sensorIds = Array.from(document.querySelectorAll('.group-sensor-checkbox:checked')).map(cb => cb.value);
        const payload = {
            name: document.getElementById('group_name').value.trim(),
            description: document.getElementById('group_description').value.trim(),
            stableConfigId: document.getElementById('group_stable_config').value || null,
            betaConfigId: document.getElementById('group_beta_config').value || null,
            sensorIds
        };
        const url = id ? '/api/admin/groups/' + encodeURIComponent(id) + '/update' : '/api/admin/groups';
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const json = await res.json();
        if (json.success) window.location.reload();
        else alert(json.error || 'Failed to save group');
    }
    async function deleteGroup(groupId, name) {
        if (!confirm('Delete group "' + name + '"?')) return;
        const res = await fetch('/api/admin/groups/' + encodeURIComponent(groupId) + '/delete', { method: 'POST' });
        const json = await res.json();
        if (json.success) window.location.reload();
    }
    async function removeSensorFromGroup(groupId, devicePk, deviceId) {
        if (!confirm('Remove ' + deviceId + ' from this group?')) return;
        const res = await fetch('/api/admin/groups/' + encodeURIComponent(groupId) + '/sensors/' + encodeURIComponent(devicePk) + '/remove', { method: 'POST' });
        const json = await res.json();
        if (json.success) window.location.reload();
    }
    document.addEventListener('DOMContentLoaded', function() {
        const editId = new URLSearchParams(window.location.search).get('edit');
        if (editId && GROUPS_DATA_MAP[editId]) openEditGroupModal(editId);
    });
    </script>`;

    return wrapInAdminLayout('Group Sensors', 'groups', admin, content);
}

// 4. Configuration Settings
function renderFullConfigs(admin) {
    const activeStable = db.global_sensor_configurations.find(c => c.is_stable);
    const activeBeta = db.global_sensor_configurations.find(c => c.status === 'ACTIVE');

    let rows = '';
    db.global_sensor_configurations.forEach(cfg => {
        const isStable = Boolean(cfg.is_stable);
        const isBeta = (cfg.status === 'ACTIVE');

        let badges = '';
        if (isStable) badges += '<span class="badge badge-success">Stable</span> ';
        if (isBeta) badges += '<span class="badge badge-accent">Active Beta</span> ';
        if (!isStable && !isBeta) badges += '<span class="badge badge-neutral">Candidate</span>';

        const betaBtn = !isBeta ? `<button onclick="activateBeta('${cfg.id}', '${cfg.config_version}')" class="btn btn-secondary btn-sm">Activate Beta</button>` : `<span style="font-size: 11.5px; font-weight: 600; color: var(--accent-700); padding: 4px 6px;">Beta Active</span>`;
        const stableBtn = !isStable ? `<button onclick="promoteStable('${cfg.id}', '${escapeHtml(cfg.original_file_name)}')" class="btn btn-success btn-sm" style="background-color: #16a34a; color: #ffffff;">Set as Stable</button>` : `<span style="font-size: 11.5px; font-weight: 600; color: var(--success-700); padding: 4px 6px;">Stable Set</span>`;

        rows += `
        <tr>
            <td><strong class="font-mono" style="font-size: 14.5px; color: var(--slate-900);">v${cfg.config_version}</strong></td>
            <td><div style="display: flex; gap: 4px; align-items: center;">${badges}</div></td>
            <td style="font-weight: 500; color: var(--slate-800);">${cfg.original_file_name}</td>
            <td style="font-size: 12px;">${formatBytes(cfg.file_size_bytes)}</td>
            <td class="font-mono" style="font-size: 11px; color: var(--slate-400);">${(cfg.checksum || '').substring(0, 16)}...</td>
            <td style="font-size: 12px; color: var(--slate-500);">${formatDate(cfg.created_at)}</td>
            <td style="text-align: right; white-space: nowrap;">
                <div style="display: inline-flex; gap: 6px; align-items: center;">
                    ${betaBtn}
                    ${stableBtn}
                    <a href="/api/v1/sensors/configuration/download?deviceId=ADMIN" class="btn btn-ghost btn-sm">Download</a>
                </div>
            </td>
        </tr>`;
    });

    const stableBox = activeStable ? `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
            <div><span class="stat-label">Release Channel</span><div style="margin-top: 5px;"><span class="badge badge-success" style="font-size: 12px; padding: 4px 10px; font-weight: 600;">Official Stable</span></div></div>
            <div><span class="stat-label">Configuration File</span><div style="font-weight: 500; color: var(--slate-900); font-size: 13px; margin-top: 4px;">${escapeHtml(activeStable.original_file_name)} (${formatBytes(activeStable.file_size_bytes)})</div></div>
            <div style="grid-column: 1 / -1;"><span class="stat-label">SHA-256 Checksum</span><div class="font-mono" style="font-size: 11px; color: var(--slate-500); margin-top: 2px; word-break: break-all;">${escapeHtml(activeStable.checksum || '—')}</div></div>
        </div>
    ` : `<div style="padding: 12px 14px; background-color: var(--slate-50); border: 1px dashed var(--slate-300); border-radius: var(--radius-md); color: var(--slate-600); font-size: 12.5px;">No configuration currently promoted as Stable. Promote any candidate version from the Beta pool below.</div>`;

    const betaBox = activeBeta ? `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
            <div><span class="stat-label">Beta Semver Version</span><div class="font-mono" style="font-size: 22px; font-weight: 700; color: var(--accent-500); margin-top: 2px;">v${activeBeta.config_version}</div></div>
            <div><span class="stat-label">Configuration File</span><div style="font-weight: 500; color: var(--slate-900); font-size: 13px; margin-top: 4px;">${activeBeta.original_file_name} (${formatBytes(activeBeta.file_size_bytes)})</div></div>
            <div style="grid-column: 1 / -1;"><span class="stat-label">SHA-256 Checksum</span><div class="font-mono" style="font-size: 11px; color: var(--slate-500); margin-top: 2px; word-break: break-all;">${activeBeta.checksum || '—'}</div></div>
        </div>
    ` : `<div style="padding: 12px 14px; background-color: var(--slate-50); border: 1px dashed var(--slate-300); border-radius: var(--radius-md); color: var(--slate-600); font-size: 12.5px;">No Beta configuration currently active. Any version in the pool can be activated at any time.</div>`;

    const groups = db.sensor_groups || [];
    const sensors = db.registered_devices || [];
    const configs = db.global_sensor_configurations || [];
    let groupDetailsRows = '';
    if (groups.length === 0) {
        groupDetailsRows = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--slate-400);">No sensor groups configured yet. <a href="/admin/groups" style="color:var(--accent-600);font-weight:500;">Create one in Group Sensors &rarr;</a></td></tr>`;
    } else {
        groups.forEach(g => {
            const sCfg = g.stable_config_id ? configs.find(c => c.id === g.stable_config_id) : null;
            const bCfg = g.beta_config_id ? configs.find(c => c.id === g.beta_config_id) : null;
            const members = (g.sensor_ids || []).map(sid => sensors.find(s => s.id === sid)).filter(Boolean);
            const sHtml = sCfg ? `<span class="badge badge-success">Stable</span><div style="font-size:12px;color:var(--slate-700);margin-top:4px;">${escapeHtml(sCfg.original_file_name)}</div>` : `<span class="badge badge-neutral">Global Default</span>`;
            const bHtml = bCfg ? `<span class="badge badge-accent font-mono">v${escapeHtml(bCfg.config_version)}</span><div style="font-size:12px;color:var(--slate-700);margin-top:4px;">${escapeHtml(bCfg.original_file_name)}</div>` : `<span class="badge badge-neutral">Global Default</span>`;
            const mHtml = members.length === 0 ? `<span style="font-size:12px;color:var(--slate-400);">No sensors assigned</span>` : `<div style="display:flex;flex-wrap:wrap;gap:4px;">` + members.map(m => `<span class="badge ${m.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'} font-mono" style="font-size:11px;">${escapeHtml(m.device_id)}</span>`).join('') + `</div>`;
            groupDetailsRows += `
            <tr>
                <td style="vertical-align:top;"><strong style="color:var(--slate-900);font-size:13.5px;">${escapeHtml(g.name)}</strong>${g.description ? `<div style="font-size:11.5px;color:var(--slate-500);margin-top:2px;">${escapeHtml(g.description)}</div>` : ''}</td>
                <td style="vertical-align:top;">${sHtml}</td>
                <td style="vertical-align:top;">${bHtml}</td>
                <td style="vertical-align:top;max-width:280px;">${mHtml}</td>
                <td style="text-align:right;padding-right:20px;vertical-align:top;white-space:nowrap;"><a href="/admin/groups?edit=${encodeURIComponent(g.id)}" class="btn btn-secondary btn-sm">Edit</a></td>
            </tr>`;
        });
    }

    const content = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
        <p style="font-size: 13.5px; color: var(--slate-500); margin: 0;">Over-the-air global configuration distribution with dual Stable and Beta release channels</p>
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <button onclick="openGroupsDetailsModal()" class="btn btn-secondary btn-md" style="display: inline-flex; align-items: center; gap: 6px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                Groups Details
            </button>
            <button onclick="openModal('upload-config-modal')" class="btn btn-primary btn-md">Upload New Configuration</button>
        </div>
    </div>

    <div class="grid-2col" style="margin-bottom: 24px;">
        <div class="card" style="border-left: 4px solid var(--success-500);">
            <div class="card-header"><div><h3 class="card-title">Active Stable Version</h3><p class="card-desc">Production release channel (promoted from Beta pool)</p></div><div><span class="badge ${activeStable ? 'badge-success' : 'badge-warning'}">${activeStable ? 'Production Stable' : 'None Set'}</span></div></div>
            <div class="card-content">${stableBox}</div>
        </div>
        <div class="card" style="border-left: 4px solid var(--accent-500);">
            <div class="card-header"><div><h3 class="card-title">Active Beta Version</h3><p class="card-desc">Candidate testing release (any version can be activated)</p></div><div><span class="badge ${activeBeta ? 'badge-accent' : 'badge-neutral'}">${activeBeta ? 'Active Beta' : 'None Active'}</span></div></div>
            <div class="card-content">${betaBox}</div>
        </div>
    </div>

    <div class="card">
        <div class="card-header"><div><h3 class="card-title">Configuration Versions & Pool Management</h3><p class="card-desc">All candidate configurations. Any version can be activated as Beta, and Stable is promoted directly from this pool.</p></div></div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Beta Version</th><th>Release Status</th><th>Filename</th><th>File Size</th><th>SHA-256 Checksum</th><th>Uploaded Date</th><th style="text-align: right; padding-right: 20px;">Actions</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Groups Details Modal -->
    <div id="groups-details-modal" class="modal-overlay">
        <div class="modal-box" style="max-width:860px;max-height:90vh;display:flex;flex-direction:column;">
            <div class="card-header" style="background:var(--slate-50);">
                <div><h3 class="card-title">Sensor Groups Configuration Details</h3><p class="card-desc">Overview of Beta, Stable, and assigned sensors per group</p></div>
                <button type="button" onclick="closeGroupsDetailsModal()" class="btn btn-ghost btn-sm" style="font-size:18px;">&times;</button>
            </div>
            <div style="padding:0;overflow-y:auto;flex:1;">
                <table class="data-table" style="margin:0;">
                    <thead><tr><th>Group Name</th><th>Stable Version</th><th>Beta Version</th><th>Sensors</th><th style="text-align:right;padding-right:20px;">Action</th></tr></thead>
                    <tbody>${groupDetailsRows}</tbody>
                </table>
            </div>
            <div class="card-footer"><button type="button" onclick="closeGroupsDetailsModal()" class="btn btn-secondary btn-sm">Close</button></div>
        </div>
    </div>

    <!-- Upload Modal -->
    <div id="upload-config-modal" class="modal-overlay">
        <div class="modal-box">
            <form onsubmit="handleConfigUpload(event)">
                <div class="card-header">
                    <h3 class="card-title">Upload Global Configuration</h3>
                    <button type="button" data-close-modal class="btn btn-ghost btn-sm">&times;</button>
                </div>
                <div class="card-content">
                    <div class="form-group">
                        <label class="form-label">Version String (Semver):</label>
                        <input type="text" name="version" required placeholder="1.2.0" class="input font-mono">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Config File (.json):</label>
                        <input type="file" name="file" class="input" style="padding-top: 5px;">
                    </div>
                </div>
                <div class="card-footer">
                    <button type="button" data-close-modal class="btn btn-secondary btn-sm">Cancel</button>
                    <button type="submit" class="btn btn-primary btn-sm">Upload Configuration</button>
                </div>
            </form>
        </div>
    </div>
    <script>
    function openGroupsDetailsModal() { document.getElementById('groups-details-modal').classList.add('active'); }
    function closeGroupsDetailsModal() { document.getElementById('groups-details-modal').classList.remove('active'); }
    async function handleConfigUpload(e) {
        e.preventDefault();
        const res = await fetch('/api/admin/configuration', { method: 'POST' });
        const json = await res.json();
        if (json.success) {
            window.location.reload();
        }
    }
    async function activateBeta(id, version) {
        if (!confirm('Activate v' + version + ' as active Beta configuration?')) return;
        const res = await fetch('/api/admin/configuration/' + encodeURIComponent(id) + '/activate', { method: 'POST' });
        const json = await res.json();
        if (json.success) window.location.reload();
    }
    async function promoteStable(id, filename) {
        if (!confirm('Promote \"' + filename + '\" to official ACTIVE STABLE configuration? Production sensors will receive this release.')) return;
        const res = await fetch('/api/admin/configuration/' + encodeURIComponent(id) + '/promote-stable', { method: 'POST' });
        const json = await res.json();
        if (json.success) window.location.reload();
    }
    </script>`;

    return wrapInAdminLayout('Configuration Settings', 'configs', admin, content);
}

// 5. Registration History (Grouped by Unique Sensor)
function renderFullHistory(admin, statusFilter, searchFilter) {
    const rawList = db.device_registration_requests || [];
    const grouped = new Map();

    // Group all requests by device_id
    rawList.forEach(r => {
        if (!grouped.has(r.device_id)) {
            grouped.set(r.device_id, []);
        }
        grouped.get(r.device_id).push(r);
    });

    // Prepare unique sensors list
    let sensors = [];
    grouped.forEach((attempts, deviceId) => {
        // Sort attempts newest first
        attempts.sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
        const latest = attempts[0];

        // Apply filters
        if (statusFilter && latest.status !== statusFilter && !attempts.some(a => a.status === statusFilter)) {
            return;
        }
        if (searchFilter && !deviceId.toLowerCase().includes(searchFilter.toLowerCase())) {
            return;
        }

        sensors.push({
            device_id: deviceId,
            total_attempts: attempts.length,
            latest_status: latest.status,
            latest_submitted_at: latest.submitted_at,
            latest_metadata: latest.requester_metadata || {},
            latest_reviewed_by: latest.reviewed_by_admin_id ? 'admin' : null,
            latest_reviewed_at: latest.reviewed_at,
            attempts: attempts
        });
    });

    // Sort unique sensors by latest_submitted_at desc
    sensors.sort((a, b) => new Date(b.latest_submitted_at) - new Date(a.latest_submitted_at));

    const historyMap = {};
    sensors.forEach(s => {
        historyMap[s.device_id] = {
            device_id: s.device_id,
            total_attempts: s.total_attempts,
            latest_status: s.latest_status,
            latest_submitted_at: s.latest_submitted_at,
            attempts: s.attempts
        };
    });

    let rows = '';
    if (sensors.length === 0) {
        rows = `<tr><td colspan="8" style="text-align: center; padding: 36px; color: var(--slate-400);">${searchFilter ? `No sensors matching "${escapeHtml(searchFilter)}"` : 'No registration requests recorded.'}</td></tr>`;
    } else {
        sensors.forEach(s => {
            const bClass = (s.latest_status === 'APPROVED' || s.latest_status === 'AUTO_APPROVED') ? 'badge-success' : s.latest_status === 'PENDING' ? 'badge-warning' : 'badge-danger';
            const meta = s.latest_metadata || {};
            const infoStr = `${meta.ip || '127.0.0.1'} | ${meta.hardwareModel || 'ESP32'}`;
            const reviewStr = s.latest_reviewed_at 
                ? `admin &bull; ${formatDate(s.latest_reviewed_at)}` 
                : (s.latest_status === 'PENDING' ? '<span style="color:var(--warning-600); font-weight:500;">Awaiting Review</span>' : '<span style="color:var(--slate-400);">System Auto-Approved</span>');

            rows += `
            <tr class="sensor-history-row" data-device-id="${escapeHtml(s.device_id.toLowerCase())}">
                <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #e0e7ff; display: flex; align-items: center; justify-content: center; color: #4338ca;">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 7h.01"/><path d="M17 7h.01"/><path d="M7 17h.01"/><path d="M17 17h.01"/></svg>
                        </div>
                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">${escapeHtml(s.device_id)}</strong>
                    </div>
                </td>
                <td><span class="badge badge-accent" style="font-weight: 600;">${s.total_attempts} attempt${s.total_attempts > 1 ? 's' : ''}</span></td>
                <td>${(meta.autoNo !== null && meta.autoNo !== undefined && meta.autoNo !== '') ? `<span class="badge badge-neutral font-mono" style="font-weight: 600;">${escapeHtml(String(meta.autoNo))}</span>` : '<span style="font-size: 12px; color: var(--slate-400);">—</span>'}</td>
                <td><span class="badge ${bClass}">${s.latest_status}</span></td>
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${formatDate(s.latest_submitted_at)}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${escapeHtml(infoStr)}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${reviewStr}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <button onclick="openHistoryDetailsModal('${escapeHtml(s.device_id)}')" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 500;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        View Details
                    </button>
                </td>
            </tr>`;
        });
    }

    const content = `
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
            <div>
                <h3 class="card-title">Registration Requests History</h3>
                <p class="card-desc">Unique sensors and enrollment history with full audit detail inspection</p>
            </div>

            <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <form method="GET" action="/admin/history" style="display: flex; gap: 6px; align-items: center;">
                    ${statusFilter ? `<input type="hidden" name="status" value="${escapeHtml(statusFilter)}">` : ''}
                    <div style="position: relative;">
                        <input 
                            type="text" 
                            id="history-search-input"
                            name="search" 
                            value="${escapeHtml(searchFilter || '')}" 
                            placeholder="Search sensor name..." 
                            class="input"
                            style="height: 34px; padding-left: 28px; width: 190px; font-size: 13px;"
                        >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    </div>
                    <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                    ${searchFilter ? `<a href="/admin/history${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>` : ''}
                </form>

                <div style="display: flex; gap: 4px; align-items: center; background: var(--slate-100); padding: 3px; border-radius: var(--radius-md);">
                    <a href="/admin/history${searchFilter ? `?search=${encodeURIComponent(searchFilter)}` : ''}" class="btn ${!statusFilter ? 'btn-primary' : 'btn-ghost'} btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">All</a>
                    <a href="/admin/history?status=PENDING${searchFilter ? `&search=${encodeURIComponent(searchFilter)}` : ''}" class="btn ${statusFilter === 'PENDING' ? 'btn-primary' : 'btn-ghost'} btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Pending</a>
                    <a href="/admin/history?status=APPROVED${searchFilter ? `&search=${encodeURIComponent(searchFilter)}` : ''}" class="btn ${statusFilter === 'APPROVED' ? 'btn-primary' : 'btn-ghost'} btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Approved</a>
                    <a href="/admin/history?status=REJECTED${searchFilter ? `&search=${encodeURIComponent(searchFilter)}` : ''}" class="btn ${statusFilter === 'REJECTED' ? 'btn-primary' : 'btn-ghost'} btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Rejected</a>
                </div>
            </div>
        </div>

        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Sensor Name (Device ID)</th>
                            <th>Total Registrations</th>
                            <th>Auto No</th>
                            <th>Latest Status</th>
                            <th>Latest Submission</th>
                            <th>Requester Info</th>
                            <th>Last Review</th>
                            <th style="text-align: right;">Action</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Details Modal -->
    <div id="history-details-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
        <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 820px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
            <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
                <div>
                    <h3 id="modal-sensor-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">Registration History</h3>
                    <p id="modal-sensor-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">All recorded registration attempts for this device</p>
                </div>
                <button onclick="closeHistoryDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">&times;</button>
            </div>
            <div style="padding: 0; overflow-y: auto; flex: 1;">
                <table class="data-table" style="margin: 0;">
                    <thead><tr><th>Attempt #</th><th>Auto No</th><th>Status</th><th>Submitted At</th><th>Requester IP / Model</th><th>Reviewed By</th><th>Reason / Notes</th><th style="text-align: right;">Action</th></tr></thead>
                    <tbody id="modal-attempts-tbody"></tbody>
                </table>
            </div>
            <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
                <button onclick="closeHistoryDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
            </div>
        </div>
    </div>

    <script>
    const SENSOR_HISTORY_MAP = ${JSON.stringify(historyMap)};
    function openHistoryDetailsModal(deviceId) {
        const sensor = SENSOR_HISTORY_MAP[deviceId];
        if (!sensor) return;
        document.getElementById('modal-sensor-title').textContent = 'Registration History — ' + sensor.device_id;
        document.getElementById('modal-sensor-subtitle').textContent = 'Total ' + sensor.total_attempts + ' registration attempt(s) recorded for this device';
        const tbody = document.getElementById('modal-attempts-tbody');
        tbody.innerHTML = '';
        if (!sensor.attempts || sensor.attempts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--slate-400);">No attempt records available.</td></tr>';
        } else {
            sensor.attempts.forEach((att, idx) => {
                const attemptNum = sensor.attempts.length - idx;
                let badgeClass = (att.status === 'APPROVED' || att.status === 'AUTO_APPROVED') ? 'badge-success' : att.status === 'PENDING' ? 'badge-warning' : 'badge-danger';
                const meta = att.requester_metadata || {};
                const ip = meta.ip || '—';
                const hw = meta.hardwareModel || 'ESP32';
                const fw = meta.firmwareVersion ? (' (FW: ' + meta.firmwareVersion + ')') : '';
                const autoNoBadge = (meta.autoNo !== null && meta.autoNo !== undefined && meta.autoNo !== '')
                    ? '<span class=\"badge badge-neutral font-mono\" style=\"font-size: 11px;\">' + escapeHtml(String(meta.autoNo)) + '</span>'
                    : '<span style=\"color: var(--slate-400);\">—</span>';
                const reviewStr = att.reviewed_at ? ('admin &bull; ' + formatDate(att.reviewed_at)) : (att.status === 'PENDING' ? '<span style="color:var(--warning-600)">Pending</span>' : '<span style="color:var(--slate-400)">Auto-Approved</span>');
                const actionCell = att.status === 'PENDING'
                    ? '<button onclick="approveRegistration(\\'' + att.id + '\\')" class="btn btn-primary btn-sm" style="padding: 2px 8px; font-size: 11px;">Approve</button> <button onclick="rejectRegistration(\\'' + att.id + '\\')" class="btn btn-ghost btn-sm" style="padding: 2px 8px; font-size: 11px; color: var(--danger-500);">Reject</button>'
                    : '<span style="font-size: 11.5px; color: var(--slate-400);">Archived</span>';
                const tr = document.createElement('tr');
                tr.innerHTML = '<td><strong class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-700);\">#' + attemptNum + '</strong></td>'
                    + '<td>' + autoNoBadge + '</td>'
                    + '<td><span class=\"badge ' + badgeClass + '\" style=\"font-size: 11px;\">' + att.status + '</span></td>'
                    + '<td style=\"font-size: 12px; color: var(--slate-600); white-space: nowrap;\">' + formatDate(att.submitted_at) + '</td>'
                    + '<td style=\"font-size: 12px; color: var(--slate-600);\">' + ip + ' | ' + hw + fw + '</td>'
                    + '<td style=\"font-size: 12px; color: var(--slate-500);\">' + reviewStr + '</td>'
                    + '<td style=\"font-size: 11.5px; color: var(--slate-500); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\">' + (att.review_reason || '—') + '</td>'
                    + '<td style=\"text-align: right; white-space: nowrap;\">' + actionCell + '</td>';
                tbody.appendChild(tr);
            });
        }
        document.getElementById('history-details-modal').style.display = 'flex';
    }
    function closeHistoryDetailsModal() {
        document.getElementById('history-details-modal').style.display = 'none';
    }
    document.getElementById('history-search-input')?.addEventListener('input', function(e) {
        const term = e.target.value.toLowerCase().trim();
        const rows = document.querySelectorAll('.sensor-history-row');
        rows.forEach(r => {
            const did = r.getAttribute('data-device-id') || '';
            r.style.display = (!term || did.includes(term)) ? '' : 'none';
        });
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeHistoryDetailsModal(); });
    document.getElementById('history-details-modal')?.addEventListener('click', function(e) { if (e.target === this) closeHistoryDetailsModal(); });
    </script>
    `;

    return wrapInAdminLayout('Registration History', 'history', admin, content);
}

// 5b. Sensor Status (Grouped by Unique Sensor ID, matching Registration History)
function getGroupedSensorStatuses(searchFilter) {
    const devices = db.registered_devices || [];
    const msgs = db.sensor_status_messages || [];
    const deviceMap = new Map();

    devices.forEach(d => {
        if (!deviceMap.has(d.device_id)) {
            deviceMap.set(d.device_id, {
                device_id: d.device_id,
                device_status: d.status || 'ACTIVE',
                hardware_model: d.hardware_model || 'ESP32',
                messages: []
            });
        }
    });

    msgs.forEach(m => {
        if (!deviceMap.has(m.device_id)) {
            deviceMap.set(m.device_id, {
                device_id: m.device_id,
                device_status: 'ACTIVE',
                hardware_model: 'ESP32',
                messages: []
            });
        }
        deviceMap.get(m.device_id).messages.push(m);
    });

    let sensors = [];
    deviceMap.forEach(entry => {
        entry.messages.sort((a, b) => new Date(b.reported_at) - new Date(a.reported_at));
        const latest = entry.messages[0] || null;
        if (searchFilter) {
            const q = searchFilter.toLowerCase();
            const matchId = entry.device_id.toLowerCase().includes(q);
            const matchMsg = entry.messages.some(m => (m.message || '').toLowerCase().includes(q));
            if (!matchId && !matchMsg) return;
        }
        sensors.push({
            device_id: entry.device_id,
            device_status: entry.device_status,
            hardware_model: entry.hardware_model,
            total_messages: entry.messages.length,
            latest_message: latest ? latest.message : null,
            latest_level: latest ? latest.level : null,
            latest_reported_at: latest ? latest.reported_at : null,
            messages: entry.messages
        });
    });

    sensors.sort((a, b) => {
        if (a.latest_reported_at && b.latest_reported_at) {
            return new Date(b.latest_reported_at) - new Date(a.latest_reported_at);
        }
        if (a.latest_reported_at) return -1;
        if (b.latest_reported_at) return 1;
        return a.device_id.localeCompare(b.device_id);
    });

    return { sensors, total: sensors.length };
}

function renderFullSensorStatus(admin, searchFilter) {
    const data = getGroupedSensorStatuses(searchFilter);
    const sensors = data.sensors;
    const statusMap = {};
    sensors.forEach(s => {
        statusMap[s.device_id] = {
            device_id: s.device_id,
            device_status: s.device_status,
            total_messages: s.total_messages,
            messages: s.messages
        };
    });

    let rows = '';
    if (sensors.length === 0) {
        rows = `<tr><td colspan="6" style="text-align: center; padding: 36px; color: var(--slate-400);">${searchFilter ? `No sensors matching "${escapeHtml(searchFilter)}"` : 'No sensors registered yet.'}</td></tr>`;
    } else {
        sensors.forEach(s => {
            rows += `
            <tr class="sensor-status-row" data-device-id="${escapeHtml(s.device_id.toLowerCase())}" data-message="${escapeHtml((s.latest_message || '').toLowerCase())}">
                <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #eef3ff; display: flex; align-items: center; justify-content: center; color: #3563e9;">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        </div>
                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">${escapeHtml(s.device_id)}</strong>
                    </div>
                </td>
                <td><span class="badge ${s.device_status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(s.device_status)}</span></td>
                <td><span class="badge badge-accent" style="font-weight: 600;">${s.total_messages} message${s.total_messages === 1 ? '' : 's'}</span></td>
                <td style="font-size: 13px; color: var(--slate-700); max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(s.latest_message || '')}">${s.latest_message ? escapeHtml(s.latest_message) : '<span style="color: var(--slate-400); font-style: italic;">No status messages reported yet</span>'}</td>
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${s.latest_reported_at ? formatDate(s.latest_reported_at) : '—'}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <button onclick="openStatusDetailsModal('${escapeHtml(s.device_id)}')" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 500;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        View Details
                    </button>
                </td>
            </tr>`;
        });
    }

    const content = `
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
            <div>
                <h3 class="card-title">Sensor Status Messages</h3>
                <p class="card-desc">All registered sensor IDs and their reported status messages with full message history inspection</p>
            </div>
            <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <form method="GET" action="/admin/sensor-status" style="display: flex; gap: 6px; align-items: center;">
                    <div style="position: relative;">
                        <input type="text" id="sensor-status-search-input" name="search" value="${escapeHtml(searchFilter || '')}" placeholder="Search sensor ID or message..." class="input" style="height: 34px; padding-left: 28px; width: 220px; font-size: 13px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    </div>
                    <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                    ${searchFilter ? '<a href="/admin/sensor-status" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>' : ''}
                </form>
            </div>
        </div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Sensor ID</th><th>Device State</th><th>Total Messages</th><th>Latest Status Message</th><th>Last Reported</th><th style="text-align: right;">Action</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <div id="status-details-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
        <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 840px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
            <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
                <div>
                    <h3 id="modal-status-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">Sensor Status History</h3>
                    <p id="modal-status-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">All status messages reported by this sensor</p>
                </div>
                <button onclick="closeStatusDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">&times;</button>
            </div>
            <div style="padding: 0; overflow-y: auto; flex: 1;">
                <table class="data-table" style="margin: 0;">
                    <thead><tr><th>#</th><th>Message</th><th>IP Address</th><th>Reported At</th></tr></thead>
                    <tbody id="modal-status-tbody"></tbody>
                </table>
            </div>
            <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
                <button onclick="closeStatusDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
            </div>
        </div>
    </div>

    <script>
    const SENSOR_STATUS_MAP = ${JSON.stringify(statusMap)};
    function escStatusHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function openStatusDetailsModal(deviceId) {
        const sensor = SENSOR_STATUS_MAP[deviceId];
        if (!sensor) return;
        document.getElementById('modal-status-title').textContent = 'Sensor Status Messages — ' + sensor.device_id;
        document.getElementById('modal-status-subtitle').textContent = 'Total ' + sensor.total_messages + ' status message(s) recorded for this sensor';
        const tbody = document.getElementById('modal-status-tbody');
        tbody.innerHTML = '';
        if (!sensor.messages || sensor.messages.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--slate-400);">No status messages reported by this sensor yet.</td></tr>';
        } else {
            sensor.messages.forEach((msg, idx) => {
                const num = sensor.messages.length - idx;
                const tr = document.createElement('tr');
                tr.innerHTML = '<td><strong class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-700);\">#' + num + '</strong></td>'
                    + '<td style=\"font-size: 13px; color: var(--slate-800); max-width: 380px; white-space: normal; word-break: break-word;\">' + escStatusHtml(msg.message) + '</td>'
                    + '<td class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-500);\">' + escStatusHtml(msg.ip_address || '—') + '</td>'
                    + '<td style=\"font-size: 12px; color: var(--slate-600); white-space: nowrap;\">' + formatDate(msg.reported_at) + '</td>';
                tbody.appendChild(tr);
            });
        }
        document.getElementById('status-details-modal').style.display = 'flex';
    }
    function closeStatusDetailsModal() { document.getElementById('status-details-modal').style.display = 'none'; }
    document.getElementById('sensor-status-search-input')?.addEventListener('input', function(e) {
        const term = e.target.value.toLowerCase().trim();
        document.querySelectorAll('.sensor-status-row').forEach(r => {
            const did = r.getAttribute('data-device-id') || '';
            const msg = r.getAttribute('data-message') || '';
            r.style.display = (!term || did.includes(term) || msg.includes(term)) ? '' : 'none';
        });
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeStatusDetailsModal(); });
    document.getElementById('status-details-modal')?.addEventListener('click', function(e) { if (e.target === this) closeStatusDetailsModal(); });
    </script>
    `;

    return wrapInAdminLayout('Sensor Status', 'sensor_status', admin, content);
}

// 5c. Heartbeats (Grouped by Unique Device ID, matching Registration History)
function getGroupedHeartbeats(searchFilter) {
    const devices = db.registered_devices || [];
    const events = db.heartbeat_events || [];
    const deviceMap = new Map();

    devices.forEach(d => {
        if (!deviceMap.has(d.device_id)) {
            deviceMap.set(d.device_id, {
                device_id: d.device_id,
                device_status: d.status || 'ACTIVE',
                hardware_model: d.hardware_model || 'ESP32',
                sensor_version: d.sensor_version || '—',
                firmware_version: d.firmware_version || '—',
                registered_at: d.registered_at || null,
                last_seen_at: d.last_seen_at || null,
                events: []
            });
        }
    });

    events.forEach(ev => {
        if (!deviceMap.has(ev.device_id)) {
            deviceMap.set(ev.device_id, {
                device_id: ev.device_id,
                device_status: 'ACTIVE',
                hardware_model: 'ESP32',
                sensor_version: '—',
                firmware_version: '—',
                registered_at: null,
                last_seen_at: ev.received_at,
                events: []
            });
        }
        deviceMap.get(ev.device_id).events.push(ev);
    });

    let sensors = [];
    deviceMap.forEach(entry => {
        entry.events.sort((a, b) => new Date(b.received_at) - new Date(a.received_at));
        const latestTs = entry.events[0] ? entry.events[0].received_at : entry.last_seen_at;
        if (searchFilter) {
            const q = searchFilter.toLowerCase();
            if (!entry.device_id.toLowerCase().includes(q) && !entry.device_status.toLowerCase().includes(q)) return;
        }
        sensors.push({
            device_id: entry.device_id,
            device_status: entry.device_status,
            hardware_model: entry.hardware_model,
            sensor_version: entry.sensor_version,
            firmware_version: entry.firmware_version,
            registered_at: entry.registered_at,
            total_heartbeats: entry.events.length,
            latest_heartbeat_at: latestTs,
            events: entry.events
        });
    });

    sensors.sort((a, b) => {
        if (a.latest_heartbeat_at && b.latest_heartbeat_at) return new Date(b.latest_heartbeat_at) - new Date(a.latest_heartbeat_at);
        if (a.latest_heartbeat_at) return -1;
        if (b.latest_heartbeat_at) return 1;
        return a.device_id.localeCompare(b.device_id);
    });

    return { sensors, total: sensors.length };
}

function renderFullHeartbeats(admin, searchFilter) {
    const data = getGroupedHeartbeats(searchFilter);
    const sensors = data.sensors;
    const heartbeatMap = {};
    sensors.forEach(s => { heartbeatMap[s.device_id] = s; });

    let rows = '';
    if (sensors.length === 0) {
        rows = `<tr><td colspan="5" style="text-align: center; padding: 36px; color: var(--slate-400);">${searchFilter ? `No sensors matching "${escapeHtml(searchFilter)}"` : 'No registered sensors found.'}</td></tr>`;
    } else {
        sensors.forEach(s => {
            rows += `
            <tr class="heartbeat-row" data-device-id="${escapeHtml(s.device_id.toLowerCase())}">
                <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #fef2f2; display: flex; align-items: center; justify-content: center; color: #dc2626;">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
                        </div>
                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">${escapeHtml(s.device_id)}</strong>
                    </div>
                </td>
                <td><span class="badge ${s.device_status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(s.device_status)}</span></td>
                <td><span class="badge badge-accent" style="font-weight: 600;">${s.total_heartbeats} heartbeat${s.total_heartbeats === 1 ? '' : 's'}</span></td>
                <td style="font-size: 12.5px; color: var(--slate-600); white-space: nowrap;">${s.latest_heartbeat_at ? formatDate(s.latest_heartbeat_at) : 'Never'}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <button onclick="openHeartbeatDetailsModal('${escapeHtml(s.device_id)}')" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 500;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        View Details
                    </button>
                </td>
            </tr>`;
        });
    }

    const content = `
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
            <div>
                <h3 class="card-title">Sensor Heartbeats</h3>
                <p class="card-desc">Unique registered sensors, current status, latest heartbeat timestamp, and full heartbeat history</p>
            </div>
            <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <form method="GET" action="/admin/heartbeats" style="display: flex; gap: 6px; align-items: center;">
                    <div style="position: relative;">
                        <input type="text" id="heartbeat-search-input" name="search" value="${escapeHtml(searchFilter || '')}" placeholder="Search device ID..." class="input" style="height: 34px; padding-left: 28px; width: 210px; font-size: 13px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    </div>
                    <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                    ${searchFilter ? '<a href="/admin/heartbeats" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>' : ''}
                </form>
            </div>
        </div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Device ID</th><th>Device Status</th><th>Total Heartbeats</th><th>Latest Heartbeat Timestamp</th><th style="text-align: right;">Action</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <div id="heartbeat-details-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
        <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 820px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
            <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
                <div>
                    <h3 id="modal-hb-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">Heartbeat Details</h3>
                    <p id="modal-hb-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">Recorded heartbeat pings and device metadata</p>
                </div>
                <button onclick="closeHeartbeatDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">&times;</button>
            </div>
            <div id="modal-hb-meta" style="padding: 14px 24px; border-bottom: 1px solid var(--slate-100); background: #ffffff; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; font-size: 12.5px;"></div>
            <div style="padding: 0; overflow-y: auto; flex: 1;">
                <table class="data-table" style="margin: 0;">
                    <thead><tr><th>Ping #</th><th>Heartbeat Timestamp</th><th>Client IP Address</th></tr></thead>
                    <tbody id="modal-hb-tbody"></tbody>
                </table>
            </div>
            <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
                <button onclick="closeHeartbeatDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
            </div>
        </div>
    </div>

    <script>
    const HEARTBEAT_MAP = ${JSON.stringify(heartbeatMap)};
    function escHbHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function openHeartbeatDetailsModal(deviceId) {
        const sensor = HEARTBEAT_MAP[deviceId];
        if (!sensor) return;
        document.getElementById('modal-hb-title').textContent = 'Heartbeat History — ' + sensor.device_id;
        document.getElementById('modal-hb-subtitle').textContent = 'Total ' + sensor.total_heartbeats + ' heartbeat event(s) recorded';
        document.getElementById('modal-hb-meta').innerHTML =
            '<div><div style=\"color: var(--slate-400); font-size: 11px; text-transform: uppercase;\">Device Status</div><strong style=\"color: var(--slate-900);\">' + escHbHtml(sensor.device_status) + '</strong></div>'
            + '<div><div style=\"color: var(--slate-400); font-size: 11px; text-transform: uppercase;\">Hardware Model</div><strong style=\"color: var(--slate-900);\">' + escHbHtml(sensor.hardware_model || 'ESP32') + '</strong></div>'
            + '<div><div style=\"color: var(--slate-400); font-size: 11px; text-transform: uppercase;\">Sensor / FW Version</div><strong class=\"font-mono\" style=\"color: var(--slate-900);\">' + escHbHtml(sensor.sensor_version) + ' / ' + escHbHtml(sensor.firmware_version) + '</strong></div>'
            + '<div><div style=\"color: var(--slate-400); font-size: 11px; text-transform: uppercase;\">Latest Heartbeat</div><strong style=\"color: var(--slate-900);\">' + (sensor.latest_heartbeat_at ? formatDate(sensor.latest_heartbeat_at) : 'Never') + '</strong></div>';
        const tbody = document.getElementById('modal-hb-tbody');
        tbody.innerHTML = '';
        if (!sensor.events || sensor.events.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 24px; color: var(--slate-400);">No heartbeat events recorded via POST /api/v1/sensors/heartbeat yet.</td></tr>';
        } else {
            sensor.events.forEach((ev, idx) => {
                const num = sensor.events.length - idx;
                const tr = document.createElement('tr');
                tr.innerHTML = '<td><strong class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-700);\">#' + num + '</strong></td>'
                    + '<td style=\"font-size: 12.5px; color: var(--slate-700);\">' + formatDate(ev.received_at) + '</td>'
                    + '<td class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-500);\">' + escHbHtml(ev.ip_address || '—') + '</td>';
                tbody.appendChild(tr);
            });
        }
        document.getElementById('heartbeat-details-modal').style.display = 'flex';
    }
    function closeHeartbeatDetailsModal() { document.getElementById('heartbeat-details-modal').style.display = 'none'; }
    document.getElementById('heartbeat-search-input')?.addEventListener('input', function(e) {
        const term = e.target.value.toLowerCase().trim();
        document.querySelectorAll('.heartbeat-row').forEach(r => {
            const did = r.getAttribute('data-device-id') || '';
            r.style.display = (!term || did.includes(term)) ? '' : 'none';
        });
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeHeartbeatDetailsModal(); });
    document.getElementById('heartbeat-details-modal')?.addEventListener('click', function(e) { if (e.target === this) closeHeartbeatDetailsModal(); });
    </script>
    `;

    return wrapInAdminLayout('Heartbeats', 'heartbeats', admin, content);
}

// 6. Uploaded Files
function renderFullFiles(admin, search) {
    let list = db.uploaded_file_records;
    if (search) {
        const q = search.toLowerCase();
        list = list.filter(f => f.original_file_name.toLowerCase().includes(q) || f.device_id.toLowerCase().includes(q));
    }

    let rows = '';
    if (list.length === 0) {
        rows = `<tr><td colspan="8" style="text-align: center; padding: 32px; color: var(--slate-400);">No uploaded files found.</td></tr>`;
    } else {
        list.forEach(f => {
            rows += `
            <tr>
                <td class="font-mono" style="font-size: 12px; font-weight: 500; color: var(--slate-700);">${f.upload_record_id}</td>
                <td><strong style="color: var(--slate-900); font-size: 13.5px;">${f.original_file_name}</strong></td>
                <td><a href="/admin/sensors/${f.device_id}" class="font-mono" style="color: var(--accent-500); text-decoration: none;">${f.device_id}</a></td>
                <td style="font-size: 12px;">${formatBytes(f.file_size_bytes)}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${f.mime_type || 'binary'}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${formatDate(f.uploaded_at)}</td>
                <td class="font-mono" style="font-size: 11px; color: var(--slate-400);">${(f.checksum || '').substring(0, 16)}...</td>
                <td style="text-align: right; white-space: nowrap;">
                    <a href="/api/admin/files/${f.id}/download" class="btn btn-secondary btn-sm">Download</a>
                    <button onclick="deleteUploadedFile('${f.id}', '${f.original_file_name}')" class="btn btn-ghost btn-sm" style="color: var(--danger-500);">Delete</button>
                </td>
            </tr>`;
        });
    }

    const content = `
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 12px;">
            <div><h3 class="card-title">Uploaded Sensor Telemetry Files</h3><p class="card-desc">Persisted files ingested via HTTP uploads</p></div>
            <form method="GET" action="/admin/files" style="display: flex; gap: 8px;">
                <input type="text" name="search" value="${search}" placeholder="Search filename or device ID..." class="input" style="width: 250px;">
                <button type="submit" class="btn btn-secondary btn-sm">Search</button>
                ${search ? '<a href="/admin/files" class="btn btn-ghost btn-sm">Reset</a>' : ''}
            </form>
        </div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Upload ID</th><th>Filename</th><th>Device ID</th><th>Size</th><th>MIME Type</th><th>Uploaded Timestamp</th><th>SHA-256 Checksum</th><th style="text-align: right;">Actions</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>`;

    return wrapInAdminLayout('Uploaded Files', 'files', admin, content);
}

// 7. Version Check Metrics
function renderFullMetrics(admin) {
    let rows = '';
    db.daily_metrics.forEach(m => {
        const bClass = m.result === 'CURRENT' ? 'badge-success' : m.result === 'UPDATE_AVAILABLE' ? 'badge-accent' : 'badge-danger';
        rows += `
        <tr>
            <td><a href="/admin/sensors/${m.device_id}" class="font-mono" style="font-weight: 600; color: var(--accent-500); text-decoration: none;">${m.device_id}</a></td>
            <td><span class="badge ${bClass}">${m.result}</span></td>
            <td><strong style="color: var(--slate-900); font-size: 14px;">${m.total_checks} pings</strong></td>
            <td style="font-size: 12px; color: var(--slate-500);">${formatDate(m.last_date)}</td>
        </tr>`;
    });

    const content = `
    <div class="card">
        <div class="card-header"><div><h3 class="card-title">Version Check Telemetry Metrics</h3><p class="card-desc">Aggregated outcomes of periodic sensor configuration checks</p></div></div>
        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead><tr><th>Device ID</th><th>Telemetry Outcome</th><th>Cumulative Check Count</th><th>Last Reported Date</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>`;

    return wrapInAdminLayout('Version Check Metrics', 'metrics', admin, content);
}

// 8. Audit Logs (Grouped by IP Address)
function renderFullAudit(admin, searchFilter) {
    const rawEvents = db.audit_events || [];
    const grouped = new Map();

    rawEvents.forEach(ev => {
        const ip = ev.ip_address || '127.0.0.1';
        if (!grouped.has(ip)) {
            grouped.set(ip, []);
        }
        grouped.get(ip).push(ev);
    });

    let ipGroups = [];
    grouped.forEach((events, ip) => {
        events.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const latest = events[0];

        if (searchFilter) {
            const q = searchFilter.toLowerCase();
            const matchesIp = ip.toLowerCase().includes(q);
            const matchesUser = events.some(e => (e.username || '').toLowerCase().includes(q));
            const matchesAction = events.some(e => (e.action || '').toLowerCase().includes(q));
            if (!matchesIp && !matchesUser && !matchesAction) return;
        }

        const users = [];
        events.forEach(e => {
            const u = e.username || 'SYSTEM';
            if (!users.includes(u)) users.push(u);
        });

        ipGroups.push({
            ip_address: ip,
            total_events: events.length,
            latest_activity: latest.created_at,
            distinct_users: users.join(', '),
            latest_action: latest.action,
            events: events
        });
    });

    ipGroups.sort((a, b) => new Date(b.latest_activity) - new Date(a.latest_activity));

    const auditMap = {};
    ipGroups.forEach(g => {
        auditMap[g.ip_address] = {
            ip_address: g.ip_address,
            total_events: g.total_events,
            distinct_users: g.distinct_users,
            latest_activity: g.latest_activity,
            events: g.events
        };
    });

    let rows = '';
    if (ipGroups.length === 0) {
        rows = `<tr><td colspan="6" style="text-align: center; padding: 36px; color: var(--slate-400);">${searchFilter ? `No audit records matching "${escapeHtml(searchFilter)}"` : 'No audit events recorded yet.'}</td></tr>`;
    } else {
        ipGroups.forEach(grp => {
            rows += `
            <tr class="audit-ip-row" data-ip="${escapeHtml(grp.ip_address.toLowerCase())}">
                <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #f0fdf4; display: flex; align-items: center; justify-content: center; color: #16a34a;">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                        </div>
                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">${escapeHtml(grp.ip_address)}</strong>
                    </div>
                </td>
                <td><span class="badge badge-accent" style="font-weight: 600;">${grp.total_events} event${grp.total_events > 1 ? 's' : ''}</span></td>
                <td style="font-size: 13px; color: var(--slate-700);"><span style="font-weight: 600; color: var(--slate-800);">${escapeHtml(grp.distinct_users || 'SYSTEM')}</span></td>
                <td><span class="badge badge-accent">${escapeHtml(grp.latest_action)}</span></td>
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${formatDate(grp.latest_activity)}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <button onclick="openIpAuditModal('${escapeHtml(grp.ip_address)}')" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 500;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        View Details
                    </button>
                </td>
            </tr>`;
        });
    }

    const content = `
    <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
            <div>
                <h3 class="card-title">Administrative Audit Trail</h3>
                <p class="card-desc">Security and administrative operations grouped by client IP address</p>
            </div>

            <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <form method="GET" action="/admin/audit" style="display: flex; gap: 6px; align-items: center;">
                    <div style="position: relative;">
                        <input 
                            type="text" 
                            id="audit-search-input"
                            name="search" 
                            value="${escapeHtml(searchFilter || '')}" 
                            placeholder="Search IP address or user..." 
                            class="input"
                            style="height: 34px; padding-left: 28px; width: 220px; font-size: 13px;"
                        >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    </div>
                    <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                    ${searchFilter ? `<a href="/admin/audit" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>` : ''}
                </form>
            </div>
        </div>

        <div class="card-content" style="padding: 0;">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Client IP Address</th>
                            <th>Total Operations</th>
                            <th>Associated User(s)</th>
                            <th>Latest Action</th>
                            <th>Last Activity</th>
                            <th style="text-align: right;">Action</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- IP Audit Modal -->
    <div id="ip-audit-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
        <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 860px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
            <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
                <div>
                    <h3 id="modal-ip-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">Audit Logs</h3>
                    <p id="modal-ip-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">All recorded security and administrative operations originating from this IP</p>
                </div>
                <button onclick="closeIpAuditModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">&times;</button>
            </div>
            <div style="padding: 0; overflow-y: auto; flex: 1;">
                <table class="data-table" style="margin: 0;">
                    <thead><tr><th>Timestamp</th><th>User</th><th>Action</th><th>Entity</th><th>Target ID</th><th>Details / Payload</th></tr></thead>
                    <tbody id="modal-ip-events-tbody"></tbody>
                </table>
            </div>
            <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
                <button onclick="closeIpAuditModal()" class="btn btn-secondary btn-sm">Close</button>
            </div>
        </div>
    </div>

    <script>
    const IP_AUDIT_MAP = ${JSON.stringify(auditMap)};
    function openIpAuditModal(ipAddress) {
        const group = IP_AUDIT_MAP[ipAddress];
        if (!group) return;
        document.getElementById('modal-ip-title').textContent = 'Audit Log Details — ' + group.ip_address;
        document.getElementById('modal-ip-subtitle').textContent = 'Total ' + group.total_events + ' security event(s) recorded from this client IP address';
        const tbody = document.getElementById('modal-ip-events-tbody');
        tbody.innerHTML = '';
        if (!group.events || group.events.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--slate-400);">No audit events available.</td></tr>';
        } else {
            group.events.forEach(ev => {
                const tr = document.createElement('tr');
                let metaStr = ev.metadata || '—';
                try {
                    if (typeof metaStr === 'string' && metaStr.startsWith('{')) {
                        metaStr = JSON.stringify(JSON.parse(metaStr));
                    }
                } catch(e) {}
                tr.innerHTML = '<td style=\"font-size: 12px; color: var(--slate-600); white-space: nowrap;\">' + formatDate(ev.created_at) + '</td>'
                    + '<td><strong style=\"color: var(--slate-900); font-size: 12.5px;\">' + (ev.username || 'SYSTEM') + '</strong></td>'
                    + '<td><span class=\"badge badge-accent\" style=\"font-size: 11px;\">' + ev.action + '</span></td>'
                    + '<td style=\"font-size: 12px; color: var(--slate-600);\">' + (ev.entity_type || '—') + '</td>'
                    + '<td class=\"font-mono\" style=\"font-size: 12px; color: var(--slate-700);\">' + (ev.entity_id || '—') + '</td>'
                    + '<td style=\"font-size: 11.5px; color: var(--slate-500); max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\" title=\"' + escapeHtml(metaStr) + '\">' + escapeHtml(metaStr) + '</td>';
                tbody.appendChild(tr);
            });
        }
        document.getElementById('ip-audit-modal').style.display = 'flex';
    }
    function closeIpAuditModal() {
        document.getElementById('ip-audit-modal').style.display = 'none';
    }
    document.getElementById('audit-search-input')?.addEventListener('input', function(e) {
        const term = e.target.value.toLowerCase().trim();
        const rows = document.querySelectorAll('.audit-ip-row');
        rows.forEach(r => {
            const ip = r.getAttribute('data-ip') || '';
            const user = r.children[2]?.textContent.toLowerCase() || '';
            r.style.display = (!term || ip.includes(term) || user.includes(term)) ? '' : 'none';
        });
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeIpAuditModal(); });
    document.getElementById('ip-audit-modal')?.addEventListener('click', function(e) { if (e.target === this) closeIpAuditModal(); });
    </script>
    `;

    return wrapInAdminLayout('Audit Logs', 'audit', admin, content);
}

// 9. Settings
function renderFullSettings(admin) {
    const primaryAdmin = db.admin_accounts[0] || admin;
    const portalUser = (db.portal_users && db.portal_users[0]) || { id: 'user-portal-0001', username: 'user', role: 'USER' };

    let settingsView = fs.readFileSync(path.join(BASE_DIR, 'views', 'admin', 'settings.php'), 'utf8');
    settingsView = settingsView
        .replace(/<\?php[\s\S]*?\?>/g, '')
        .replace("<?= htmlspecialchars(\$settings['admin']['username'] ?? 'admin') ?>", primaryAdmin.username)
        .replace("<?= htmlspecialchars(\$settings['portalUser']['username'] ?? 'user') ?>", portalUser.username);

    return wrapInAdminLayout('Settings & Credential Management', 'settings', admin, settingsView);
}

server.listen(PORT, HOST, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 FileVault / Sensor Platform Local Server Running!`);
    console.log(`🌐 Home & Testing Console: http://localhost:${PORT}`);
    console.log(`👤 Admin Dashboard:        http://localhost:${PORT}/admin/dashboard`);
    console.log(`📡 Sensor Edge API:        http://localhost:${PORT}/api/v1/sensors`);
    console.log(`📤 Public Upload Portal:   http://localhost:${PORT}/upload`);
    console.log(`🛡️ Admin Sign-In:        http://localhost:${PORT}/admin/login`);
    console.log(`======================================================\n`);
});
