<?php
declare(strict_types=1);

$ipGroups = $data['ipGroups'] ?? [];
$auditMap = [];
foreach ($ipGroups as $grp) {
    $auditMap[$grp['ip_address']] = [
        'ip_address' => $grp['ip_address'],
        'total_events' => $grp['total_events'],
        'distinct_users' => $grp['distinct_users'],
        'latest_activity' => $grp['latest_activity'],
        'events' => $grp['events'] ?? []
    ];
}
?>

<div class="card">
    <div class="card-header" style="flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between;">
        <div>
            <h3 class="card-title">Administrative Audit Trail</h3>
            <p class="card-desc">Security and administrative operations grouped by client IP address</p>
        </div>

        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <!-- Search Form -->
            <form method="GET" action="/admin/audit" style="display: flex; gap: 6px; align-items: center;">
                <div style="position: relative;">
                    <input 
                        type="text" 
                        id="audit-search-input"
                        name="search" 
                        value="<?= htmlspecialchars($search ?? '') ?>" 
                        placeholder="Search IP address or user..." 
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
                    <a href="/admin/audit" class="btn btn-ghost btn-sm" style="height: 34px;">Clear</a>
                <?php endif; ?>
            </form>
        </div>
    </div>

    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table" id="audit-table">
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
                <tbody>
                    <?php if (empty($ipGroups)): ?>
                        <tr>
                            <td colspan="6" style="text-align: center; padding: 36px; color: var(--slate-400);">
                                <?= !empty($search) ? 'No audit records matching "' . htmlspecialchars($search) . '"' : 'No audit events recorded yet.' ?>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($ipGroups as $grp): ?>
                            <tr class="audit-ip-row" data-ip="<?= htmlspecialchars(strtolower($grp['ip_address'])) ?>">
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <div style="width: 28px; height: 28px; border-radius: 6px; background: #f0fdf4; display: flex; align-items: center; justify-content: center; color: #16a34a;">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                                        </div>
                                        <strong class="font-mono" style="font-size: 13.5px; color: var(--slate-900);">
                                            <?= htmlspecialchars($grp['ip_address']) ?>
                                        </strong>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge badge-accent" style="font-weight: 600;">
                                        <?= $grp['total_events'] ?> event<?= $grp['total_events'] > 1 ? 's' : '' ?>
                                    </span>
                                </td>
                                <td style="font-size: 13px; color: var(--slate-700);">
                                    <span style="font-weight: 600; color: var(--slate-800);"><?= htmlspecialchars($grp['distinct_users'] ?: 'SYSTEM') ?></span>
                                </td>
                                <td>
                                    <span class="badge badge-accent"><?= htmlspecialchars($grp['latest_action']) ?></span>
                                </td>
                                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">
                                    <?= date('M j, Y H:i:s', strtotime($grp['latest_activity'])) ?>
                                </td>
                                <td style="text-align: right; white-space: nowrap;">
                                    <button 
                                        onclick="openIpAuditModal('<?= htmlspecialchars($grp['ip_address'], ENT_QUOTES) ?>')" 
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
                Page <?= $data['page'] ?> of <?= $data['totalPages'] ?> (<?= $data['total'] ?> unique IP origins)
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
<!-- VIEW DETAILS MODAL FOR IP AUDIT EVENTS -->
<!-- ============================================================= -->
<div id="ip-audit-modal" style="display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 20px;">
    <div style="background: #ffffff; border-radius: var(--radius-lg); max-width: 860px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); overflow: hidden;">
        
        <!-- Modal Header -->
        <div style="padding: 18px 24px; border-bottom: 1px solid var(--slate-100); display: flex; align-items: center; justify-content: space-between; background: var(--slate-50);">
            <div>
                <h3 id="modal-ip-title" style="margin: 0; font-size: 17px; font-weight: 700; color: var(--slate-900);">
                    Audit Logs
                </h3>
                <p id="modal-ip-subtitle" style="margin: 4px 0 0 0; font-size: 12.5px; color: var(--slate-500);">
                    All recorded security and administrative operations originating from this IP
                </p>
            </div>
            <button onclick="closeIpAuditModal()" class="btn btn-ghost btn-sm" style="font-size: 18px; line-height: 1; padding: 4px 8px; color: var(--slate-400);">
                &times;
            </button>
        </div>

        <!-- Modal Body (Table of audit events) -->
        <div style="padding: 0; overflow-y: auto; flex: 1;">
            <table class="data-table" style="margin: 0;">
                <thead>
                    <tr>
                        <th>Timestamp</th>
                        <th>User</th>
                        <th>Action</th>
                        <th>Entity</th>
                        <th>Target ID</th>
                        <th>Details / Payload</th>
                    </tr>
                </thead>
                <tbody id="modal-ip-events-tbody">
                    <!-- Populated dynamically -->
                </tbody>
            </table>
        </div>

        <!-- Modal Footer -->
        <div style="padding: 14px 24px; border-top: 1px solid var(--slate-100); display: flex; justify-content: flex-end; background: var(--slate-50);">
            <button onclick="closeIpAuditModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
    </div>
</div>

<script>
const IP_AUDIT_MAP = <?= json_encode($auditMap, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;

function openIpAuditModal(ipAddress) {
    const group = IP_AUDIT_MAP[ipAddress];
    if (!group) return;

    document.getElementById('modal-ip-title').textContent = 'Audit Log Details — ' + group.ip_address;
    document.getElementById('modal-ip-subtitle').textContent = `Total ${group.total_events} security event(s) recorded from this client IP address`;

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
                    const parsed = JSON.parse(metaStr);
                    metaStr = JSON.stringify(parsed);
                }
            } catch (e) {}

            tr.innerHTML = `
                <td style="font-size: 12px; color: var(--slate-600); white-space: nowrap;">${new Date(ev.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                <td><strong style="color: var(--slate-900); font-size: 12.5px;">${ev.username || 'SYSTEM'}</strong></td>
                <td><span class="badge badge-accent" style="font-size: 11px;">${ev.action}</span></td>
                <td style="font-size: 12px; color: var(--slate-600);">${ev.entity_type || '—'}</td>
                <td class="font-mono" style="font-size: 12px; color: var(--slate-700);">${ev.entity_id || '—'}</td>
                <td style="font-size: 11.5px; color: var(--slate-500); max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${metaStr}">${metaStr}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    const modal = document.getElementById('ip-audit-modal');
    modal.style.display = 'flex';
}

function closeIpAuditModal() {
    const modal = document.getElementById('ip-audit-modal');
    modal.style.display = 'none';
}

// Instant client-side search filter
document.getElementById('audit-search-input')?.addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase().trim();
    const rows = document.querySelectorAll('.audit-ip-row');
    rows.forEach(r => {
        const ip = r.getAttribute('data-ip') || '';
        const user = r.children[2]?.textContent.toLowerCase() || '';
        if (!term || ip.includes(term) || user.includes(term)) {
            r.style.display = '';
        } else {
            r.style.display = 'none';
        }
    });
});

// Close modal on Escape key or backdrop click
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeIpAuditModal();
});
document.getElementById('ip-audit-modal')?.addEventListener('click', function(e) {
    if (e.target === this) closeIpAuditModal();
});
</script>
