<?php
declare(strict_types=1);

$groups = $groups ?? [];
$sensors = $sensors ?? [];
$configs = $configs ?? [];
$activeStableConfig = $activeStableConfig ?? null;
$activeBetaConfig = $activeBetaConfig ?? null;

$groupedCount = 0;
foreach ($sensors as $s) {
    if (!empty($s['group_id'])) {
        $groupedCount++;
    }
}
$ungroupedCount = count($sensors) - $groupedCount;

$groupsJsonMap = [];
foreach ($groups as $g) {
    $groupsJsonMap[$g['id']] = [
        'id' => $g['id'],
        'name' => $g['name'],
        'description' => $g['description'] ?? '',
        'beta_config_id' => $g['beta_config_id'] ?? '',
        'stable_config_id' => $g['stable_config_id'] ?? '',
        'member_pks' => array_map(fn($m) => $m['device_pk'], $g['members'] ?? [])
    ];
}
?>

<!-- Top Bar -->
<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
    <div>
        <p style="font-size: 13.5px; color: var(--slate-500); margin: 0;">
            Organize registered sensors into groups with independent Stable &amp; Beta configurations without affecting ungrouped sensors.
        </p>
    </div>
    <button onclick="openCreateGroupModal()" class="btn btn-primary btn-md" style="display: inline-flex; align-items: center; gap: 6px;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Create Sensor Group
    </button>
</div>

<!-- Summary Cards -->
<div class="grid-stats" style="margin-bottom: 24px;">
    <div class="stat-card">
        <div class="stat-icon accent">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <div class="stat-info">
            <span class="stat-label">Total Groups</span>
            <span class="stat-value"><?= count($groups) ?></span>
        </div>
    </div>

    <div class="stat-card">
        <div class="stat-icon success">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <div class="stat-info">
            <span class="stat-label">Grouped Sensors</span>
            <span class="stat-value"><?= $groupedCount ?></span>
        </div>
    </div>

    <div class="stat-card">
        <div class="stat-icon neutral">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <div class="stat-info">
            <span class="stat-label">Ungrouped (Global Default)</span>
            <span class="stat-value"><?= $ungroupedCount ?></span>
        </div>
    </div>

    <div class="stat-card">
        <div class="stat-icon accent">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>
        </div>
        <div class="stat-info">
            <span class="stat-label">Global Stable / Beta</span>
            <span class="stat-value" style="font-size: 14px; font-weight: 600;">
                <?= $activeStableConfig ? htmlspecialchars($activeStableConfig['original_file_name']) : 'No Stable' ?>
                /
                <?= $activeBetaConfig ? 'v' . htmlspecialchars($activeBetaConfig['config_version']) : 'No Beta' ?>
            </span>
        </div>
    </div>
</div>

<!-- Groups List Card -->
<div class="card">
    <div class="card-header">
        <div>
            <h3 class="card-title">Configured Sensor Groups</h3>
            <p class="card-desc">Each group can run its own Stable and Beta configuration independently of global settings and other groups.</p>
        </div>
    </div>

    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Group Name</th>
                        <th>Assigned Stable Config</th>
                        <th>Assigned Beta Config</th>
                        <th>Member Sensors</th>
                        <th style="text-align: right; padding-right: 20px;">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (empty($groups)): ?>
                        <tr>
                            <td colspan="5" style="text-align: center; padding: 40px; color: var(--slate-400);">
                                No sensor groups created yet. All registered sensors currently follow the Global Stable &amp; Beta versions.
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($groups as $grp): ?>
                            <tr>
                                <td style="vertical-align: top;">
                                    <div style="font-weight: 600; color: var(--slate-900); font-size: 14px;">
                                        <?= htmlspecialchars($grp['name']) ?>
                                    </div>
                                    <?php if (!empty($grp['description'])): ?>
                                        <div style="font-size: 12px; color: var(--slate-500); margin-top: 2px;">
                                            <?= htmlspecialchars($grp['description']) ?>
                                        </div>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top;">
                                    <?php if (!empty($grp['stable_config_id'])): ?>
                                        <span class="badge badge-success">Stable</span>
                                        <div style="font-size: 12px; color: var(--slate-700); margin-top: 4px;">
                                            <?= htmlspecialchars($grp['stable_file_name'] ?? 'Selected Config') ?>
                                        </div>
                                    <?php else: ?>
                                        <span class="badge badge-neutral">Global Default</span>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top;">
                                    <?php if (!empty($grp['beta_config_id'])): ?>
                                        <span class="badge badge-accent font-mono">v<?= htmlspecialchars($grp['beta_config_version'] ?? '?') ?></span>
                                        <div style="font-size: 12px; color: var(--slate-700); margin-top: 4px;">
                                            <?= htmlspecialchars($grp['beta_file_name'] ?? '') ?>
                                        </div>
                                    <?php else: ?>
                                        <span class="badge badge-neutral">Global Default</span>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top; max-width: 340px;">
                                    <?php if (empty($grp['members'])): ?>
                                        <span style="font-size: 12px; color: var(--slate-400);">No sensors assigned</span>
                                    <?php else: ?>
                                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                            <?php foreach ($grp['members'] as $m): ?>
                                                <span class="badge <?= $m['status'] === 'ACTIVE' ? 'badge-success' : 'badge-neutral' ?>" style="display: inline-flex; align-items: center; gap: 5px; padding-right: 6px;">
                                                    <span class="font-mono"><?= htmlspecialchars($m['device_id']) ?></span>
                                                    <button
                                                        type="button"
                                                        onclick="removeSensorFromGroup('<?= htmlspecialchars($grp['id']) ?>', '<?= htmlspecialchars($m['device_pk']) ?>', '<?= htmlspecialchars($m['device_id'], ENT_QUOTES) ?>')"
                                                        title="Remove from group"
                                                        style="background: none; border: none; color: inherit; cursor: pointer; font-weight: 700; padding: 0 2px; line-height: 1; font-size: 13px;"
                                                    >&times;</button>
                                                </span>
                                            <?php endforeach; ?>
                                        </div>
                                    <?php endif; ?>
                                </td>
                                <td style="text-align: right; padding-right: 20px; white-space: nowrap; vertical-align: top;">
                                    <div style="display: inline-flex; gap: 6px;">
                                        <button onclick="openEditGroupModal('<?= htmlspecialchars($grp['id']) ?>')" class="btn btn-secondary btn-sm">Edit Group</button>
                                        <button onclick="deleteGroup('<?= htmlspecialchars($grp['id']) ?>', '<?= htmlspecialchars($grp['name'], ENT_QUOTES) ?>')" class="btn btn-ghost btn-sm" style="color: var(--danger-500);">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>
    </div>
</div>

<!-- Create / Edit Group Modal -->
<div id="group-modal" class="modal-overlay">
    <div class="modal-box" style="max-width: 620px; max-height: 90vh; display: flex; flex-direction: column;">
        <form id="group-form" onsubmit="handleGroupSubmit(event)" style="display: flex; flex-direction: column; max-height: 90vh;">
            <input type="hidden" id="group_id" value="">
            <div class="card-header">
                <h3 id="group-modal-title" class="card-title">Create Sensor Group</h3>
                <button type="button" onclick="closeGroupModal()" class="btn btn-ghost btn-sm" style="font-size: 18px;">&times;</button>
            </div>

            <div class="card-content" style="overflow-y: auto; flex: 1;">
                <div class="form-group">
                    <label class="form-label" for="group_name">Group Name *</label>
                    <input type="text" id="group_name" required placeholder="e.g. Lab Bench Sensors" class="input">
                </div>

                <div class="form-group">
                    <label class="form-label" for="group_description">Description (Optional)</label>
                    <input type="text" id="group_description" placeholder="e.g. Testing group for new firmware/config rollouts" class="input">
                </div>

                <div class="grid-2col" style="gap: 14px;">
                    <div class="form-group">
                        <label class="form-label" for="group_stable_config">Group Stable Config</label>
                        <select id="group_stable_config" class="input">
                            <option value="">-- Use Global Stable --</option>
                            <?php foreach ($configs as $cfg): ?>
                                <option value="<?= htmlspecialchars($cfg['id']) ?>">
                                    <?= htmlspecialchars($cfg['original_file_name']) ?> (v<?= htmlspecialchars($cfg['config_version']) ?>)
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="group_beta_config">Group Beta Version</label>
                        <select id="group_beta_config" class="input">
                            <option value="">-- Use Global Beta --</option>
                            <?php foreach ($configs as $cfg): ?>
                                <option value="<?= htmlspecialchars($cfg['id']) ?>">
                                    v<?= htmlspecialchars($cfg['config_version']) ?> — <?= htmlspecialchars($cfg['original_file_name']) ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom: 0;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <label class="form-label" style="margin-bottom: 0;">Select Registered Sensors</label>
                        <input type="text" id="sensor-checklist-filter" placeholder="Filter sensors..." class="input" style="height: 28px; width: 170px; font-size: 12px;">
                    </div>
                    <div id="group-sensor-checklist" style="border: 1px solid var(--slate-200); border-radius: var(--radius-md); max-height: 210px; overflow-y: auto; padding: 8px; background: var(--slate-50);">
                        <?php if (empty($sensors)): ?>
                            <div style="padding: 12px; text-align: center; color: var(--slate-400); font-size: 12.5px;">No registered sensors found.</div>
                        <?php else: ?>
                            <?php foreach ($sensors as $s): ?>
                                <label class="hover-row sensor-check-item" data-device-id="<?= htmlspecialchars(strtolower($s['device_id'])) ?>" data-group-id="<?= htmlspecialchars($s['group_id'] ?? '') ?>" style="display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; border-radius: 6px; cursor: pointer;">
                                    <span style="display: flex; align-items: center; gap: 8px;">
                                        <input type="checkbox" class="group-sensor-checkbox" value="<?= htmlspecialchars($s['id']) ?>">
                                        <strong class="font-mono" style="font-size: 13px; color: var(--slate-900);"><?= htmlspecialchars($s['device_id']) ?></strong>
                                        <span class="badge <?= $s['status'] === 'ACTIVE' ? 'badge-success' : 'badge-neutral' ?>" style="font-size: 10.5px;"><?= htmlspecialchars($s['status']) ?></span>
                                    </span>
                                    <span style="font-size: 11.5px; color: var(--slate-500);">
                                        <?= !empty($s['group_name']) ? 'In: ' . htmlspecialchars($s['group_name']) : 'Available' ?>
                                    </span>
                                </label>
                            <?php endforeach; ?>
                            <div id="no-available-sensors-msg" style="display: none; padding: 12px; text-align: center; color: var(--slate-400); font-size: 12.5px;">All registered sensors are already assigned to other groups.</div>
                        <?php endif; ?>
                    </div>
                </div>
            </div>

            <div class="card-footer">
                <button type="button" onclick="closeGroupModal()" class="btn btn-secondary btn-sm">Cancel</button>
                <button type="submit" id="group-save-btn" class="btn btn-primary btn-sm">Save Group</button>
            </div>
        </form>
    </div>
</div>

<script>
const GROUPS_DATA_MAP = <?= json_encode($groupsJsonMap, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;

function filterSensorChecklist() {
    const editingGroupId = document.getElementById('group_id').value || '';
    const q = (document.getElementById('sensor-checklist-filter')?.value || '').toLowerCase().trim();
    let visibleCount = 0;

    document.querySelectorAll('.sensor-check-item').forEach(item => {
        const itemGroupId = item.getAttribute('data-group-id') || '';
        const did = item.getAttribute('data-device-id') || '';
        const isEligible = !itemGroupId || (editingGroupId && itemGroupId === editingGroupId);
        const matchesSearch = !q || did.includes(q);
        const show = isEligible && matchesSearch;
        item.style.display = show ? 'flex' : 'none';
        if (show) visibleCount++;
    });

    const emptyMsg = document.getElementById('no-available-sensors-msg');
    if (emptyMsg) {
        emptyMsg.style.display = visibleCount === 0 ? 'block' : 'none';
    }
}

function openCreateGroupModal() {
    document.getElementById('group_id').value = '';
    document.getElementById('group_name').value = '';
    document.getElementById('group_description').value = '';
    document.getElementById('group_stable_config').value = '';
    document.getElementById('group_beta_config').value = '';
    if (document.getElementById('sensor-checklist-filter')) {
        document.getElementById('sensor-checklist-filter').value = '';
    }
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
    if (document.getElementById('sensor-checklist-filter')) {
        document.getElementById('sensor-checklist-filter').value = '';
    }
    document.getElementById('group-modal-title').textContent = 'Edit Sensor Group — ' + grp.name;
    document.getElementById('group-save-btn').textContent = 'Update Group';

    const memberSet = new Set(grp.member_pks || []);
    document.querySelectorAll('.group-sensor-checkbox').forEach(cb => {
        cb.checked = memberSet.has(cb.value);
    });
    filterSensorChecklist();
    document.getElementById('group-modal').classList.add('active');
}

function closeGroupModal() {
    document.getElementById('group-modal').classList.remove('active');
}

document.getElementById('sensor-checklist-filter')?.addEventListener('input', filterSensorChecklist);

async function handleGroupSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('group_id').value;
    const btn = document.getElementById('group-save-btn');
    const sensorIds = Array.from(document.querySelectorAll('.group-sensor-checkbox:checked')).map(cb => cb.value);

    const payload = {
        name: document.getElementById('group_name').value.trim(),
        description: document.getElementById('group_description').value.trim(),
        stableConfigId: document.getElementById('group_stable_config').value || null,
        betaConfigId: document.getElementById('group_beta_config').value || null,
        sensorIds
    };

    btn.disabled = true;
    try {
        const url = id ? `/api/admin/groups/${encodeURIComponent(id)}/update` : '/api/admin/groups';
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const json = await res.json();
        if (json.success) {
            window.showToast(id ? 'Group updated successfully!' : 'Group created successfully!', 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Failed to save group', 'error');
            btn.disabled = false;
        }
    } catch (err) {
        window.showToast('Network error saving group', 'error');
        btn.disabled = false;
    }
}

async function deleteGroup(groupId, name) {
    if (!confirm(`Delete group "${name}"? Sensors in this group will revert to the Global Stable & Beta configuration.`)) return;
    try {
        const res = await fetch(`/api/admin/groups/${encodeURIComponent(groupId)}/delete`, { method: 'POST' });
        const json = await res.json();
        if (json.success) {
            window.showToast('Group deleted', 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Delete failed', 'error');
        }
    } catch (err) {
        window.showToast('Network error deleting group', 'error');
    }
}

async function removeSensorFromGroup(groupId, devicePk, deviceId) {
    if (!confirm(`Remove ${deviceId} from this group? It will use the Global configuration.`)) return;
    try {
        const res = await fetch(`/api/admin/groups/${encodeURIComponent(groupId)}/sensors/${encodeURIComponent(devicePk)}/remove`, { method: 'POST' });
        const json = await res.json();
        if (json.success) {
            window.showToast(`${deviceId} removed from group`, 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Failed to remove sensor', 'error');
        }
    } catch (err) {
        window.showToast('Network error removing sensor', 'error');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const editId = new URLSearchParams(window.location.search).get('edit');
    if (editId && GROUPS_DATA_MAP[editId]) {
        openEditGroupModal(editId);
    }
});
</script>
