<?php
declare(strict_types=1);

$sensors = $data['sensors'] ?? [];
$heartbeatMap = [];
foreach ($sensors as $s) {
    $heartbeatMap[$s['device_id']] = [
        'device_id' => $s['device_id'],
        'device_status' => $s['device_status'] ?? 'ACTIVE',
        'hardware_model' => $s['hardware_model'] ?? 'ESP32',
        'sensor_version' => $s['sensor_version'] ?? '—',
        'firmware_version' => $s['firmware_version'] ?? '—',
        'registered_at' => $s['registered_at'] ?? null,
        'total_heartbeats' => $s['total_heartbeats'] ?? 0,
        'latest_heartbeat_at' => $s['latest_heartbeat_at'] ?? null,
        'events' => $s['events'] ?? []
    ];
}
?>

<div class="card">
    <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
        <div>
            <h3 class="card-title">Sensor Heartbeats</h3>
            <p class="card-desc">Unique registered sensors, current status, latest heartbeat timestamp, and full heartbeat history</p>
        </div>

        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <form method="GET" action="/admin/heartbeats" style="display: flex; gap: 6px; align-items: center;">
                <div style="position: relative;">
                    <input 
                        type="text" 
                        id="heartbeat-search-input"
                        name="search" 
                        value="<?= htmlspecialchars($search ?? '') ?>" 
                        placeholder="Search device ID..." 
                        class="input"
                        style="height: 34px; padding-left: 28px; width: 210px; font-size: 13px;"
                    >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                <?php if (!empty($search)): ?>
                    <a href="/admin/heartbeats" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>
                <?php endif; ?>
            </form>
        </div>
    </div>

    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table" id="heartbeat-table">
                <thead>
                    <tr>
                        <th>Device ID</th>
                        <th>Device Status</th>
                        <th>Total Heartbeats</th>
                        <th>Latest Heartbeat Timestamp</th>
                        <th style="text-align: right;">Action</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (empty($sensors)): ?>
                        <tr>
                            <td colspan="5" style="text-align: center; padding: 36px; color: var(--slate-400);">
                                <?= !empty($search) ? 'No sensors matching "' . htmlspecialchars($search) . '"' : 'No registered sensors found.' ?>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($sensors as $sensor): ?>
                            <tr class="heartbeat-row" data-device-id="<?= htmlspecialchars(strtolower($sensor['device_id'])) ?>">
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #fef2f2; display: flex; align-items: center; justify-content: center; color: #dc2626;">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
                                        </div>
                                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">
                                            <?= htmlspecialchars($sensor['device_id']) ?>
                                        </strong>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge <?= ($sensor['device_status'] ?? 'ACTIVE') === 'ACTIVE' ? 'badge-success' : 'badge-neutral' ?>">
                                        <?= htmlspecialchars($sensor['device_status'] ?? 'ACTIVE') ?>
                                    </span>
                                </td>
                                <td>
                                    <span class="badge badge-accent" style="font-weight: 600;">
                                        <?= (int)$sensor['total_heartbeats'] ?> heartbeat<?= ((int)$sensor['total_heartbeats']) === 1 ? '' : 's' ?>
                                    </span>
                                </td>
                                <td style="font-size: 12.5px; color: var(--slate-600); white-space: nowrap;">
                                    <?= !empty($sensor['latest_heartbeat_at']) ? date('M j, Y H:i:s', strtotime($sensor['latest_heartbeat_at'])) : 'Never' ?>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <button 
                                        onclick="openHeartbeatDetailsModal('<?= htmlspecialchars($sensor['device_id'], ENT_QUOTES) ?>')" 
                                        class="btn btn-secondary btn-sm"
                                        style="display: inline-flex; align-items: center; gap: 5px; font-weight: 500;"
                                    >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                                        View Details
                                    </button>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>
    </div>

    <?php if (($data['totalPages'] ?? 1) > 1): ?>
        <div class="card-footer" style="justify-content: space-between;">
            <span style="font-size: 12.5px; color: var(--slate-500);">
                Page <?= $data['page'] ?> of <?= $data['totalPages'] ?> (<?= $data['total'] ?> unique sensors)
            </span>
            <div style="display: flex; gap: 6px;">
                <?php if ($data['page'] > 1): ?>
                    <a href="?page=<?= $data['page'] - 1 ?>&search=<?= urlencode($search ?? '') ?>" class="btn btn-secondary btn-sm">&larr; Previous</a>
                <?php endif; ?>
                <?php if ($data['page'] < $data['totalPages']): ?>
                    <a href="?page=<?= $data['page'] + 1 ?>&search=<?= urlencode($search ?? '') ?>" class="btn btn-secondary btn-sm">Next &rarr;</a>
                <?php endif; ?>
            </div>
        </div>
    <?php endif; ?>
</div>

<!-- View Details Modal -->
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
                <thead>
                    <tr>
                        <th>Ping #</th>
                        <th>Heartbeat Timestamp</th>
                        <th>Client IP Address</th>
                    </tr>
                </thead>
                <tbody id="modal-hb-tbody"></tbody>
            </table>
        </div>

        <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
            <button onclick="closeHeartbeatDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
    </div>
</div>

<script>
const HEARTBEAT_MAP = <?= json_encode($heartbeatMap, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;

function escHbHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openHeartbeatDetailsModal(deviceId) {
    const sensor = HEARTBEAT_MAP[deviceId];
    if (!sensor) return;

    document.getElementById('modal-hb-title').textContent = 'Heartbeat History — ' + sensor.device_id;
    document.getElementById('modal-hb-subtitle').textContent = `Total ${sensor.total_heartbeats} heartbeat event(s) recorded`;

    const metaEl = document.getElementById('modal-hb-meta');
    metaEl.innerHTML = `
        <div><div style="color: var(--slate-400); font-size: 11px; text-transform: uppercase;">Device Status</div><strong style="color: var(--slate-900);">${escHbHtml(sensor.device_status)}</strong></div>
        <div><div style="color: var(--slate-400); font-size: 11px; text-transform: uppercase;">Hardware Model</div><strong style="color: var(--slate-900);">${escHbHtml(sensor.hardware_model || 'ESP32')}</strong></div>
        <div><div style="color: var(--slate-400); font-size: 11px; text-transform: uppercase;">Sensor / FW Version</div><strong class="font-mono" style="color: var(--slate-900);">${escHbHtml(sensor.sensor_version)} / ${escHbHtml(sensor.firmware_version)}</strong></div>
        <div><div style="color: var(--slate-400); font-size: 11px; text-transform: uppercase;">Latest Heartbeat</div><strong style="color: var(--slate-900);">${sensor.latest_heartbeat_at ? new Date(sensor.latest_heartbeat_at).toLocaleString() : 'Never'}</strong></div>
    `;

    const tbody = document.getElementById('modal-hb-tbody');
    tbody.innerHTML = '';

    if (!sensor.events || sensor.events.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 24px; color: var(--slate-400);">No heartbeat events recorded via POST /api/v1/sensors/heartbeat yet.</td></tr>';
    } else {
        sensor.events.forEach((ev, idx) => {
            const num = sensor.events.length - idx;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong class="font-mono" style="font-size: 12px; color: var(--slate-700);">#${num}</strong></td>
                <td style="font-size: 12.5px; color: var(--slate-700);">${new Date(ev.received_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                <td class="font-mono" style="font-size: 12px; color: var(--slate-500);">${escHbHtml(ev.ip_address || '—')}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById('heartbeat-details-modal').style.display = 'flex';
}

function closeHeartbeatDetailsModal() {
    document.getElementById('heartbeat-details-modal').style.display = 'none';
}

document.getElementById('heartbeat-search-input')?.addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase().trim();
    document.querySelectorAll('.heartbeat-row').forEach(r => {
        const did = r.getAttribute('data-device-id') || '';
        r.style.display = (!term || did.includes(term)) ? '' : 'none';
    });
});

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeHeartbeatDetailsModal();
});
document.getElementById('heartbeat-details-modal')?.addEventListener('click', function(e) {
    if (e.target === this) closeHeartbeatDetailsModal();
});
</script>
