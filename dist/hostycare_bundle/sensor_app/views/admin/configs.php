<?php
declare(strict_types=1);

function formatCfgBytes($bytes) {
    if ($bytes >= 1048576) return round($bytes / 1048576, 2) . ' MB';
    if ($bytes >= 1024) return round($bytes / 1024, 2) . ' KB';
    return $bytes . ' B';
}

$activeStable = $activeStableConfig ?? null;
$activeBeta = $activeBetaConfig ?? null;
$groupsList = $groups ?? [];
?>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
    <div>
        <p style="font-size: 13.5px; color: var(--slate-500); margin: 0;">Over-the-air global configuration distribution with dual Stable and Beta release channels</p>
    </div>
    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
        <button onclick="openGroupsDetailsModal()" class="btn btn-secondary btn-md" style="display: inline-flex; align-items: center; gap: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Groups Details
        </button>
        <button onclick="openModal('upload-config-modal')" class="btn btn-primary btn-md">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
            Upload New Configuration
        </button>
    </div>
</div>

<!-- SECTION 1: Dual Channel Cards (Stable & Beta) -->
<div class="grid-2col" style="margin-bottom: 24px;">
    <!-- Stable Version Card -->
    <div class="card" style="border-left: 4px solid var(--success-500);">
        <div class="card-header">
            <div>
                <h3 class="card-title" style="display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success-600)" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                    Active Stable Version
                </h3>
                <p class="card-desc">Production release channel (promoted from Beta pool)</p>
            </div>
            <div>
                <?php if ($activeStable): ?>
                    <span class="badge badge-success">Production Stable</span>
                <?php else: ?>
                    <span class="badge badge-warning">No Stable Set</span>
                <?php endif; ?>
            </div>
        </div>
        <div class="card-content">
            <?php if ($activeStable): ?>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <span class="stat-label">Release Channel</span>
                        <div style="margin-top: 5px;">
                            <span class="badge badge-success" style="font-size: 12px; padding: 4px 10px; font-weight: 600;">Official Stable</span>
                        </div>
                    </div>
                    <div>
                        <span class="stat-label">Configuration File</span>
                        <div style="font-weight: 500; color: var(--slate-900); font-size: 13px; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="<?= htmlspecialchars($activeStable['original_file_name']) ?>">
                            <?= htmlspecialchars($activeStable['original_file_name']) ?> (<?= formatCfgBytes($activeStable['file_size_bytes']) ?>)
                        </div>
                    </div>
                    <div style="grid-column: 1 / -1;">
                        <span class="stat-label">SHA-256 Checksum</span>
                        <div class="font-mono" style="font-size: 11px; color: var(--slate-500); margin-top: 2px; word-break: break-all;">
                            <?= htmlspecialchars($activeStable['checksum'] ?? '—') ?>
                        </div>
                    </div>
                </div>
            <?php else: ?>
                <div style="padding: 12px 14px; background-color: var(--slate-50); border: 1px dashed var(--slate-300); border-radius: var(--radius-md); color: var(--slate-600); font-size: 12.5px;">
                    No configuration is currently promoted as Stable. Promote any candidate version from the Beta pool below to establish the primary production release.
                </div>
            <?php endif; ?>
        </div>
    </div>

    <!-- Beta Version Card -->
    <div class="card" style="border-left: 4px solid var(--accent-500);">
        <div class="card-header">
            <div>
                <h3 class="card-title" style="display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent-500)" stroke-width="2.5"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                    Active Beta Version
                </h3>
                <p class="card-desc">Candidate testing release (any version can be activated)</p>
            </div>
            <div>
                <?php if ($activeBeta): ?>
                    <span class="badge badge-accent">Active Beta</span>
                <?php else: ?>
                    <span class="badge badge-neutral">No Active Beta</span>
                <?php endif; ?>
            </div>
        </div>
        <div class="card-content">
            <?php if ($activeBeta): ?>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div>
                        <span class="stat-label">Beta Semver Version</span>
                        <div class="font-mono" style="font-size: 22px; font-weight: 700; color: var(--accent-500); margin-top: 2px;">
                            v<?= htmlspecialchars($activeBeta['config_version']) ?>
                        </div>
                    </div>
                    <div>
                        <span class="stat-label">Configuration File</span>
                        <div style="font-weight: 500; color: var(--slate-900); font-size: 13px; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="<?= htmlspecialchars($activeBeta['original_file_name']) ?>">
                            <?= htmlspecialchars($activeBeta['original_file_name']) ?> (<?= formatCfgBytes($activeBeta['file_size_bytes']) ?>)
                        </div>
                    </div>
                    <div style="grid-column: 1 / -1;">
                        <span class="stat-label">SHA-256 Checksum</span>
                        <div class="font-mono" style="font-size: 11px; color: var(--slate-500); margin-top: 2px; word-break: break-all;">
                            <?= htmlspecialchars($activeBeta['checksum'] ?? '—') ?>
                        </div>
                    </div>
                </div>
            <?php else: ?>
                <div style="padding: 12px 14px; background-color: var(--slate-50); border: 1px dashed var(--slate-300); border-radius: var(--radius-md); color: var(--slate-600); font-size: 12.5px;">
                    No Beta configuration is currently active. Any version in the pool can be activated at any time regardless of whether it is an older or newer release.
                </div>
            <?php endif; ?>
        </div>
    </div>
</div>

<!-- SECTION 2: Configurations History Table -->
<div class="card">
    <div class="card-header">
        <div>
            <h3 class="card-title">Configuration Versions & Pool Management</h3>
            <p class="card-desc">All candidate configurations. Any version can be activated as Beta, and Stable is promoted directly from this pool.</p>
        </div>
    </div>
    <div class="card-content" style="padding: 0;">
        <div class="table-responsive">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Beta Version</th>
                        <th>Release Status</th>
                        <th>Filename</th>
                        <th>File Size</th>
                        <th>Uploaded By / Date</th>
                        <th style="text-align: right; padding-right: 20px;">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (empty($configs)): ?>
                        <tr>
                            <td colspan="6" style="text-align: center; padding: 32px; color: var(--slate-400);">
                                No configurations uploaded yet.
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($configs as $cfg): 
                            $isStable = !empty($cfg['is_stable']);
                            $isBeta = ($cfg['status'] === 'ACTIVE');
                        ?>
                            <tr>
                                <td>
                                    <strong class="font-mono" style="font-size: 14.5px; color: var(--slate-900);">
                                        v<?= htmlspecialchars($cfg['config_version']) ?>
                                    </strong>
                                </td>
                                <td>
                                    <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                                        <?php if ($isStable): ?>
                                            <span class="badge badge-success">Stable</span>
                                        <?php endif; ?>
                                        <?php if ($isBeta): ?>
                                            <span class="badge badge-accent">Active Beta</span>
                                        <?php endif; ?>
                                        <?php if (!$isStable && !$isBeta): ?>
                                            <span class="badge badge-neutral">Candidate</span>
                                        <?php endif; ?>
                                    </div>
                                </td>
                                <td style="font-weight: 500; color: var(--slate-800);"><?= htmlspecialchars($cfg['original_file_name']) ?></td>
                                <td style="font-size: 12px;"><?= formatCfgBytes($cfg['file_size_bytes']) ?></td>
                                <td style="font-size: 12px; color: var(--slate-500);">
                                    <?= htmlspecialchars($cfg['uploader_username'] ?? 'admin') ?> &bull; <?= date('M j, Y', strtotime($cfg['created_at'])) ?>
                                </td>
                                <td style="text-align: right; padding-right: 20px; white-space: nowrap;">
                                    <div style="display: inline-flex; gap: 6px; align-items: center;">
                                        <?php if (!$isBeta): ?>
                                            <button onclick="activateBeta('<?= htmlspecialchars($cfg['id']) ?>', '<?= htmlspecialchars($cfg['config_version']) ?>')" class="btn btn-secondary btn-sm" title="Activate as candidate Beta release (any version allowed)">
                                                Activate Beta
                                            </button>
                                        <?php else: ?>
                                            <span style="font-size: 11.5px; font-weight: 600; color: var(--accent-700); padding: 4px 6px;">Beta Active</span>
                                        <?php endif; ?>

                                        <?php if (!$isStable): ?>
                                            <button onclick="promoteStable('<?= htmlspecialchars($cfg['id']) ?>', '<?= htmlspecialchars($cfg['original_file_name']) ?>')" class="btn btn-success btn-sm" style="background-color: #16a34a; color: #ffffff;" title="Promote configuration file to Stable">
                                                Set as Stable
                                            </button>
                                        <?php else: ?>
                                            <span style="font-size: 11.5px; font-weight: 600; color: var(--success-700); padding: 4px 6px;">Stable Set</span>
                                        <?php endif; ?>

                                        <a href="/api/v1/sensors/configuration/download?deviceId=ADMIN" class="btn btn-ghost btn-sm" title="Download config file">
                                            Download
                                        </a>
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

<!-- Groups Details Modal (Read-only with Edit redirect) -->
<div id="groups-details-modal" class="modal-overlay">
    <div class="modal-box" style="max-width: 860px; max-height: 90vh; display: flex; flex-direction: column;">
        <div class="card-header" style="background: var(--slate-50);">
            <div>
                <h3 class="card-title">Sensor Groups Configuration Details</h3>
                <p class="card-desc">Overview of Beta, Stable, and assigned sensors per group</p>
            </div>
            <button type="button" onclick="closeGroupsDetailsModal()" class="btn btn-ghost btn-sm" style="font-size: 18px;">&times;</button>
        </div>
        <div style="padding: 0; overflow-y: auto; flex: 1;">
            <table class="data-table" style="margin: 0;">
                <thead>
                    <tr>
                        <th>Group Name</th>
                        <th>Stable Version</th>
                        <th>Beta Version</th>
                        <th>Sensors</th>
                        <th style="text-align: right; padding-right: 20px;">Action</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (empty($groupsList)): ?>
                        <tr>
                            <td colspan="5" style="text-align: center; padding: 32px; color: var(--slate-400);">
                                No sensor groups configured yet. <a href="/admin/groups" style="color: var(--accent-600); font-weight: 500;">Create one in Group Sensors &rarr;</a>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($groupsList as $grp): ?>
                            <tr>
                                <td style="vertical-align: top;">
                                    <strong style="color: var(--slate-900); font-size: 13.5px;"><?= htmlspecialchars($grp['name']) ?></strong>
                                    <?php if (!empty($grp['description'])): ?>
                                        <div style="font-size: 11.5px; color: var(--slate-500); margin-top: 2px;"><?= htmlspecialchars($grp['description']) ?></div>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top;">
                                    <?php if (!empty($grp['stable_config_id'])): ?>
                                        <span class="badge badge-success">Stable</span>
                                        <div style="font-size: 12px; color: var(--slate-700); margin-top: 4px;"><?= htmlspecialchars($grp['stable_file_name'] ?? 'Selected') ?></div>
                                    <?php else: ?>
                                        <span class="badge badge-neutral">Global Default</span>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top;">
                                    <?php if (!empty($grp['beta_config_id'])): ?>
                                        <span class="badge badge-accent font-mono">v<?= htmlspecialchars($grp['beta_config_version'] ?? '?') ?></span>
                                        <div style="font-size: 12px; color: var(--slate-700); margin-top: 4px;"><?= htmlspecialchars($grp['beta_file_name'] ?? '') ?></div>
                                    <?php else: ?>
                                        <span class="badge badge-neutral">Global Default</span>
                                    <?php endif; ?>
                                </td>
                                <td style="vertical-align: top; max-width: 280px;">
                                    <?php if (empty($grp['members'])): ?>
                                        <span style="font-size: 12px; color: var(--slate-400);">No sensors assigned</span>
                                    <?php else: ?>
                                        <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                                            <?php foreach ($grp['members'] as $m): ?>
                                                <span class="badge <?= $m['status'] === 'ACTIVE' ? 'badge-success' : 'badge-neutral' ?> font-mono" style="font-size: 11px;">
                                                    <?= htmlspecialchars($m['device_id']) ?>
                                                </span>
                                            <?php endforeach; ?>
                                        </div>
                                    <?php endif; ?>
                                </td>
                                <td style="text-align: right; padding-right: 20px; vertical-align: top; white-space: nowrap;">
                                    <a href="/admin/groups?edit=<?= urlencode($grp['id']) ?>" class="btn btn-secondary btn-sm">Edit</a>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>
        <div class="card-footer">
            <button type="button" onclick="closeGroupsDetailsModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
    </div>
</div>

<!-- Upload Configuration Modal -->
<div id="upload-config-modal" class="modal-overlay">
    <div class="modal-box">
        <form id="upload-config-form" onsubmit="handleConfigUpload(event)">
            <div class="card-header">
                <div>
                    <h3 class="card-title">Upload Global Configuration</h3>
                    <p class="card-desc">Must follow strict semver (MAJOR.MINOR.PATCH)</p>
                </div>
                <button type="button" data-close-modal class="btn btn-ghost btn-sm">&times;</button>
            </div>
            <div class="card-content">
                <div class="form-group">
                    <label class="form-label">Version String (e.g. 1.2.0):</label>
                    <input type="text" name="version" required placeholder="1.2.0" class="input font-mono" pattern="^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$" title="Strict semver format like 1.2.0">
                </div>
                <div class="form-group">
                    <label class="form-label">Configuration File (.json, .bin, .conf):</label>
                    <input type="file" name="file" required class="input" style="padding-top: 5px;">
                </div>
                <div style="font-size: 12px; color: var(--slate-500); line-height: 1.4;">
                    * Uploaded configs enter the Beta candidate pool. You can activate any version as Beta at any time, or promote it to the official Stable release.
                </div>
            </div>
            <div class="card-footer">
                <button type="button" data-close-modal class="btn btn-secondary btn-sm">Cancel</button>
                <button id="upload-config-submit-btn" type="submit" class="btn btn-primary btn-sm">Upload Configuration</button>
            </div>
        </form>
    </div>
</div>

<script>
function openGroupsDetailsModal() {
    document.getElementById('groups-details-modal').classList.add('active');
}
function closeGroupsDetailsModal() {
    document.getElementById('groups-details-modal').classList.remove('active');
}

async function handleConfigUpload(e) {
    e.preventDefault();
    const form = e.target;
    const btn = document.getElementById('upload-config-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Uploading...';

    const formData = new FormData(form);

    try {
        const res = await fetch('/api/admin/configuration', {
            method: 'POST',
            body: formData
        });
        const json = await res.json();
        if (json.success) {
            window.showToast('Configuration uploaded to candidate pool successfully!', 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Upload failed', 'error');
            btn.disabled = false;
            btn.textContent = 'Upload Configuration';
        }
    } catch (err) {
        window.showToast('Network error during upload', 'error');
        btn.disabled = false;
        btn.textContent = 'Upload Configuration';
    }
}

async function activateBeta(id, version) {
    if (!confirm(`Activate v${version} as the active Beta configuration? (Any version can be activated at any time)`)) return;

    try {
        const res = await fetch(`/api/admin/configuration/${encodeURIComponent(id)}/activate`, {
            method: 'POST'
        });
        const json = await res.json();
        if (json.success) {
            window.showToast(`v${version} activated as active Beta!`, 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Activation failed', 'error');
        }
    } catch (e) {
        window.showToast('Network error activating Beta', 'error');
    }
}

async function promoteStable(id, filename) {
    if (!confirm(`Promote "${filename}" to be the official ACTIVE STABLE configuration? Production sensors will receive this release.`)) return;

    try {
        const res = await fetch(`/api/admin/configuration/${encodeURIComponent(id)}/promote-stable`, {
            method: 'POST'
        });
        const json = await res.json();
        if (json.success) {
            window.showToast(`Configuration promoted to Stable release successfully!`, 'success');
            setTimeout(() => window.location.reload(), 600);
        } else {
            window.showToast(json.error || 'Promotion failed', 'error');
        }
    } catch (e) {
        window.showToast('Network error promoting to Stable', 'error');
    }
}
</script>
