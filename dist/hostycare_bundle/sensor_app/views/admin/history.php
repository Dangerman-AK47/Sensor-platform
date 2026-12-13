<?php
declare(strict_types=1);

$sensors = $data['sensors'] ?? [];
$historyMap = [];
foreach ($sensors as $s) {
    $historyMap[$s['device_id']] = [
        'device_id' => $s['device_id'],
        'total_attempts' => $s['total_attempts'],
        'latest_status' => $s['latest_status'],
        'latest_submitted_at' => $s['latest_submitted_at'],
        'attempts' => $s['attempts'] ?? []
    ];
}
?>

<div class="card">
    <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
        <div>
            <h3 class="card-title">Registration Requests History</h3>
            <p class="card-desc">Unique sensors and enrollment history with full audit detail inspection</p>
        </div>

        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <!-- Search Form -->
            <form method="GET" action="/admin/history" style="display: flex; gap: 6px; align-items: center;">
                <?php if (!empty($status)): ?>
                    <input type="hidden" name="status" value="<?= htmlspecialchars($status) ?>">
                <?php endif; ?>
                <div style="position: relative;">
                    <input 
                        type="text" 
                        id="history-search-input"
                        name="search" 
                        value="<?= htmlspecialchars($search ?? '') ?>" 
                        placeholder="Search sensor name..." 
                        class="input"
                        style="height: 34px; padding-left: 28px; width: 190px; font-size: 13px;"
                    >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position: absolute; left: 9px; top: 10px; color: var(--slate-400);">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <button type="submit" class="btn btn-secondary btn-sm" style="height: 34px;">Search</button>
                <?php if (!empty($search)): ?>
                    <a href="/admin/history<?= !empty($status) ? '?status=' . urlencode($status) : '' ?>" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>
                <?php endif; ?>
            </form>

            <!-- Status Filter Pills -->
            <div style="display: flex; gap: 4px; align-items: center; background: var(--slate-100); padding: 3px; border-radius: var(--radius-md);">
                <a href="/admin/history<?= !empty($search) ? '?search=' . urlencode($search) : '' ?>" class="btn <?= empty($status) ? 'btn-primary' : 'btn-ghost' ?> btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">All</a>
                <a href="/admin/history?status=PENDING<?= !empty($search) ? '&search=' . urlencode($search) : '' ?>" class="btn <?= ($status ?? '') === 'PENDING' ? 'btn-primary' : 'btn-ghost' ?> btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Pending</a>
                <a href="/admin/history?status=APPROVED<?= !empty($search) ? '&search=' . urlencode($search) : '' ?>" class="btn <?= ($status ?? '') === 'APPROVED' ? 'btn-primary' : 'btn-ghost' ?> btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Approved</a>
                <a href="/admin/history?status=REJECTED<?= !empty($search) ? '&search=' . urlencode($search) : '' ?>" class="btn <?= ($status ?? '') === 'REJECTED' ? 'btn-primary' : 'btn-ghost' ?> btn-sm" style="height: 28px; padding: 0 10px; font-size: 12px;">Rejected</a>
            </div>
        </div>
    </div>

    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table" id="history-table">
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
                <tbody>
                    <?php if (empty($sensors)): ?>
                        <tr>
                            <td colspan="8" style="text-align: center; padding: 36px; color: var(--slate-400);">
                                <?= !empty($search) ? 'No sensors matching "' . htmlspecialchars($search) . '"' : 'No registration requests recorded.' ?>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($sensors as $sensor): ?>
                            <tr class="sensor-history-row" data-device-id="<?= htmlspecialchars(strtolower($sensor['device_id'])) ?>">
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #e0e7ff; display: flex; align-items: center; justify-content: center; color: #4338ca;">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 7h.01"/><path d="M17 7h.01"/><path d="M7 17h.01"/><path d="M17 17h.01"/></svg>
                                        </div>
                                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">
                                            <?= htmlspecialchars($sensor['device_id']) ?>
                                        </strong>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge badge-accent" style="font-weight: 600;">
                                        <?= $sensor['total_attempts'] ?> attempt<?= $sensor['total_attempts'] > 1 ? 's' : '' ?>
                                    </span>
                                </td>
                                <td>
                                    <?php $autoNo = ($sensor['latest_metadata']['autoNo'] ?? null); ?>
                                    <?php if ($autoNo !== null && $autoNo !== ''): ?>
                                        <span class="badge badge-neutral font-mono" style="font-weight: 600;"><?= htmlspecialchars((string)$autoNo) ?></span>
                                    <?php else: ?>
                                        <span style="font-size: 12px; color: var(--slate-400);">—</span>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <?php
                                    $bClass = match($sensor['latest_status']) {
                                        'APPROVED', 'AUTO_APPROVED' => 'badge-success',
                                        'PENDING' => 'badge-warning',
                                        'REJECTED', 'CANCELLED' => 'badge-danger',
                                        default => 'badge-neutral'
                                    };
                                    ?>
                                    <span class="badge <?= $bClass ?>"><?= htmlspecialchars($sensor['latest_status']) ?></span>
                                </td>
                                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">
                                    <?= date('M j, Y H:i', strtotime($sensor['latest_submitted_at'])) ?>
                                </td>
                                <td style="font-size: 12px; color: var(--slate-500);">
                                    <?php 
                                    $meta = $sensor['latest_metadata'] ?? [];
                                    $ip = $meta['ip'] ?? '—';
                                    $hw = $meta['hardwareModel'] ?? 'ESP32';
                                    echo htmlspecialchars($ip . ' | ' . $hw);
                                    ?>
                                </td>
                                <td style="font-size: 12px; color: var(--slate-500);">
                                    <?php if (!empty($sensor['latest_reviewed_at'])): ?>
                                        <?= htmlspecialchars($sensor['latest_reviewed_by'] ?? 'admin') ?> &bull; <?= date('M j, H:i', strtotime($sensor['latest_reviewed_at'])) ?>
                                    <?php elseif ($sensor['latest_status'] === 'PENDING'): ?>
                                        <span style="color: var(--warning-600); font-weight: 500;">Awaiting Review</span>
                                    <?php else: ?>
                                        <span style="color: var(--slate-400);">System Auto-Approved</span>
                                    <?php endif; ?>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <button 
                                        onclick="openHistoryDetailsModal('<?= htmlspecialchars($sensor['device_id'], ENT_QUOTES) ?>')" 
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
                    <a href="?page=<?= $data['page'] - 1 ?>&status=<?= urlencode($status ?? '') ?>&search=<?= urlencode($search ?? '') ?>" class="btn btn-secondary btn-sm">&larr; Previous</a>
                <?php endif; ?>
                <?php if ($data['page'] < $data['totalPages']): ?>
                    <a href="?page=<?= $data['page'] + 1 ?>&status=<?= urlencode($status ?? '') ?>&search=<?= urlencode($search ?? '') ?>" class="btn btn-secondary btn-sm">Next &rarr;</a>
                <?php endif; ?>
            </div>
        </div>
    <?php endif; ?>
</div>

<!-- ============================================================= -->
<!-- VIEW DETAILS MODAL -->
<!-- ============================================================= -->
<div id="history-details-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
    <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 820px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
        
        <!-- Modal Header -->
        <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
            <div>
                <h3 id="modal-sensor-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">
                    Registration History
                </h3>
                <p id="modal-sensor-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">
                    All recorded registration attempts for this device
                </p>
            </div>
            <button onclick="closeHistoryDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">
                &times;
            </button>
        </div>

        <!-- Modal Body (Table of attempts) -->
        <div style="padding: 0; overflow-y: auto; flex: 1;">
            <table class="data-table" style="margin: 0;">
                <thead>
                    <tr>
                        <th>Attempt #</th>
                        <th>Auto No</th>
                        <th>Status</th>
                        <th>Submitted At</th>
                        <th>Requester IP / Model</th>
                        <th>Reviewed By</th>
                        <th>Reason / Notes</th>
                        <th style="text-align: right;">Action</th>
                    </tr>
                </thead>
                <tbody id="modal-attempts-tbody">
                    <!-- Populated dynamically -->
                </tbody>
            </table>
        </div>

        <!-- Modal Footer -->
        <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
            <button onclick="closeHistoryDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
    </div>
</div>

<script>
const SENSOR_HISTORY_MAP = <?= json_encode($historyMap, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;

function openHistoryDetailsModal(deviceId) {
    const sensor = SENSOR_HISTORY_MAP[deviceId];
    if (!sensor) return;

    document.getElementById('modal-sensor-title').textContent = 'Registration History — ' + sensor.device_id;
    document.getElementById('modal-sensor-subtitle').textContent = `Total ${sensor.total_attempts} registration attempt(s) recorded for this device`;

    const tbody = document.getElementById('modal-attempts-tbody');
    tbody.innerHTML = '';

    if (!sensor.attempts || sensor.attempts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--slate-400);">No attempt records available.</td></tr>';
    } else {
        sensor.attempts.forEach((att, idx) => {
            const attemptNum = sensor.attempts.length - idx;
            let badgeClass = 'badge-neutral';
            if (att.status === 'APPROVED' || att.status === 'AUTO_APPROVED') badgeClass = 'badge-success';
            else if (att.status === 'PENDING') badgeClass = 'badge-warning';
            else if (att.status === 'REJECTED' || att.status === 'CANCELLED') badgeClass = 'badge-danger';

            let meta = {};
            try {
                meta = typeof att.requester_metadata === 'string' ? JSON.parse(att.requester_metadata || '{}') : (att.requester_metadata || {});
            } catch (e) {
                meta = {};
            }

            const ip = meta.ip || '—';
            const hw = meta.hardwareModel || 'ESP32';
            const fw = meta.firmwareVersion ? (' (FW: ' + meta.firmwareVersion + ')') : '';
            const autoNoBadge = (meta.autoNo !== null && meta.autoNo !== undefined && meta.autoNo !== '')
                ? `<span class="badge badge-neutral font-mono" style="font-size: 11px;">${meta.autoNo}</span>`
                : '<span style="color: var(--slate-400);">—</span>';

            const reviewStr = att.reviewed_at 
                ? (att.reviewer_username || 'admin') + ' • ' + new Date(att.reviewed_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : (att.status === 'PENDING' ? '<span style="color:var(--warning-600)">Pending</span>' : '<span style="color:var(--slate-400)">Auto-Approved</span>');

            const actionCell = att.status === 'PENDING'
                ? `<button onclick="approveRegistration('${att.id}')" class="btn btn-primary btn-sm" style="padding: 2px 8px; font-size: 11px;">Approve</button>
                   <button onclick="rejectRegistration('${att.id}')" class="btn btn-ghost btn-sm" style="padding: 2px 8px; font-size: 11px; color: var(--danger-500);">Reject</button>`
                : `<span style="font-size: 11.5px; color: var(--slate-400);">Archived</span>`;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong class="font-mono" style="font-size: 12px; color: var(--slate-700);">#${attemptNum}</strong></td>
                <td>${autoNoBadge}</td>
                <td><span class="badge ${badgeClass}" style="font-size: 11px;">${att.status}</span></td>
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${new Date(att.submitted_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                <td style="font-size: 12px; color: var(--slate-600);">${ip} | ${hw}${fw}</td>
                <td style="font-size: 12px; color: var(--slate-500);">${reviewStr}</td>
                <td style="font-size: 11.5px; color: var(--slate-500); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${att.review_reason || ''}">${att.review_reason || '—'}</td>
                <td style="text-align: right; white-space: nowrap;">${actionCell}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    const modal = document.getElementById('history-details-modal');
    modal.style.display = 'flex';
}

function closeHistoryDetailsModal() {
    const modal = document.getElementById('history-details-modal');
    modal.style.display = 'none';
}

// Instant client-side search filter as well
document.getElementById('history-search-input')?.addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase().trim();
    const rows = document.querySelectorAll('.sensor-history-row');
    rows.forEach(r => {
        const did = r.getAttribute('data-device-id') || '';
        if (!term || did.includes(term)) {
            r.style.display = '';
        } else {
            r.style.display = 'none';
        }
    });
});

// Close modal on Escape key or backdrop click
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeHistoryDetailsModal();
});
document.getElementById('history-details-modal')?.addEventListener('click', function(e) {
    if (e.target === this) closeHistoryDetailsModal();
});
</script>
