<?php
declare(strict_types=1);

$sensors = $data['sensors'] ?? [];
$statusMap = [];
foreach ($sensors as $s) {
    $statusMap[$s['device_id']] = [
        'device_id' => $s['device_id'],
        'device_status' => $s['device_status'] ?? 'ACTIVE',
        'total_messages' => $s['total_messages'] ?? 0,
        'messages' => $s['messages'] ?? []
    ];
}
?>

<div class="card">
    <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
        <div>
            <h3 class="card-title">Sensor Status Messages</h3>
            <p class="card-desc">All registered sensor IDs and their reported status messages with full message history inspection</p>
        </div>

        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <!-- Search Form -->
            <form method="GET" action="/admin/sensor-status" style="display: flex; gap: 6px; align-items: center;">
                <div style="position: relative;">
                    <input 
                        type="text" 
                        id="sensor-status-search-input"
                        name="search" 
                        value="<?= htmlspecialchars($search ?? '') ?>" 
                        placeholder="Search sensor ID or message..." 
                        class="input"
                        style="height: 34px; padding-left: 28px; width: 220px; font-size: 13px;"
                    >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                <?php if (!empty($search)): ?>
                    <a href="/admin/sensor-status" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>
                <?php endif; ?>
            </form>
        </div>
    </div>

    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table" id="sensor-status-table">
                <thead>
                    <tr>
                        <th>Sensor ID</th>
                        <th>Device State</th>
                        <th>Total Messages</th>
                        <th>Latest Status Message</th>
                        <th>Last Reported</th>
                        <th style="text-align: right;">Action</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (empty($sensors)): ?>
                        <tr>
                            <td colspan="6" style="text-align: center; padding: 36px; color: var(--slate-400);">
                                <?= !empty($search) ? 'No sensors matching "' . htmlspecialchars($search) . '"' : 'No sensors registered yet.' ?>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($sensors as $sensor): ?>
                            <tr class="sensor-status-row" data-device-id="<?= htmlspecialchars(strtolower($sensor['device_id'])) ?>" data-message="<?= htmlspecialchars(strtolower($sensor['latest_message'] ?? '')) ?>">
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #eef3ff; display: flex; align-items: center; justify-content: center; color: #3563e9;">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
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
                                        <?= (int)$sensor['total_messages'] ?> message<?= ((int)$sensor['total_messages']) === 1 ? '' : 's' ?>
                                    </span>
                                </td>
                                <td style="font-size: 13px; color: var(--slate-700); max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="<?= htmlspecialchars($sensor['latest_message'] ?? '') ?>">
                                    <?php if (!empty($sensor['latest_message'])): ?>
                                        <?= htmlspecialchars($sensor['latest_message']) ?>
                                    <?php else: ?>
                                        <span style="color: var(--slate-400); font-style: italic;">No status messages reported yet</span>
                                    <?php endif; ?>
                                </td>
                                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">
                                    <?= !empty($sensor['latest_reported_at']) ? date('M j, Y H:i:s', strtotime($sensor['latest_reported_at'])) : '—' ?>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <button 
                                        onclick="openStatusDetailsModal('<?= htmlspecialchars($sensor['device_id'], ENT_QUOTES) ?>')" 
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

    <!-- Pagination Footer -->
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

<!-- ============================================================= -->
<!-- VIEW DETAILS MODAL FOR SENSOR STATUS MESSAGES -->
<!-- ============================================================= -->
<div id="status-details-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
    <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 840px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
        
        <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
            <div>
                <h3 id="modal-status-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">
                    Sensor Status History
                </h3>
                <p id="modal-status-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">
                    All status messages reported by this sensor
                </p>
            </div>
            <button onclick="closeStatusDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">
                &times;
            </button>
        </div>

        <div style="padding: 0; overflow-y: auto; flex: 1;">
            <table class="data-table" style="margin: 0;">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Level</th>
                        <th>Message</th>
                        <th>IP Address</th>
                        <th>Reported At</th>
                    </tr>
                </thead>
                <tbody id="modal-status-tbody"></tbody>
            </table>
        </div>

        <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
            <button onclick="closeStatusDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
    </div>
</div>

<script>
const SENSOR_STATUS_MAP = <?= json_encode($statusMap, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;

function escStatusHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openStatusDetailsModal(deviceId) {
    const sensor = SENSOR_STATUS_MAP[deviceId];
    if (!sensor) return;

    document.getElementById('modal-status-title').textContent = 'Sensor Status Messages — ' + sensor.device_id;
    document.getElementById('modal-status-subtitle').textContent = `Total ${sensor.total_messages} status message(s) recorded for this sensor`;

    const tbody = document.getElementById('modal-status-tbody');
    tbody.innerHTML = '';

    if (!sensor.messages || sensor.messages.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--slate-400);">No status messages reported by this sensor yet.</td></tr>';
    } else {
        sensor.messages.forEach((msg, idx) => {
            const num = sensor.messages.length - idx;
            const lvl = (msg.level || 'INFO').toUpperCase();
            let bClass = 'badge-accent';
            if (lvl === 'OK' || lvl === 'SUCCESS') bClass = 'badge-success';
            else if (lvl === 'WARN' || lvl === 'WARNING') bClass = 'badge-warning';
            else if (lvl === 'ERROR' || lvl === 'CRITICAL' || lvl === 'FAIL') bClass = 'badge-danger';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong class="font-mono" style="font-size: 12px; color: var(--slate-700);">#${num}</strong></td>
                <td><span class="badge ${bClass}" style="font-size: 11px;">${escStatusHtml(lvl)}</span></td>
                <td style="font-size: 13px; color: var(--slate-800); max-width: 380px; white-space: normal; word-break: break-word;">${escStatusHtml(msg.message)}</td>
                <td class="font-mono" style="font-size: 12px; color: var(--slate-500);">${escStatusHtml(msg.ip_address || '—')}</td>
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${new Date(msg.reported_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById('status-details-modal').style.display = 'flex';
}

function closeStatusDetailsModal() {
    document.getElementById('status-details-modal').style.display = 'none';
}

document.getElementById('sensor-status-search-input')?.addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase().trim();
    document.querySelectorAll('.sensor-status-row').forEach(r => {
        const did = r.getAttribute('data-device-id') || '';
        const msg = r.getAttribute('data-message') || '';
        r.style.display = (!term || did.includes(term) || msg.includes(term)) ? '' : 'none';
    });
});

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeStatusDetailsModal();
});
document.getElementById('status-details-modal')?.addEventListener('click', function(e) {
    if (e.target === this) closeStatusDetailsModal();
});
</script>
