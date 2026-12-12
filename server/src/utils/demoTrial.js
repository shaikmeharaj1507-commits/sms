const Institution = require('../models/Institution');
const RefreshSession = require('../models/RefreshSession');
const Notice = require('../models/Notice');
const { logAudit } = require('./auditLogger');
const { emitRealtimeEvent } = require('./realtimeEvents');

const DAY_MS = 24 * 60 * 60 * 1000;

function demoStateAt(institution, now = new Date()) {
  if (!institution || institution.demoStatus === 'NONE' || institution.demoStatus === 'REJECTED' || institution.demoStatus === 'PENDING_REVIEW') {
    return institution?.demoStatus || 'NONE';
  }
  if (institution.demoStatus === 'LOCKED') {
    if (institution.demoManualUnlockUntil && institution.demoManualUnlockUntil > now) return 'GRACE';
    return 'LOCKED';
  }
  if (institution.demoStatus === 'ACTIVE' && institution.demoEndsAt && now >= institution.demoEndsAt) return 'GRACE';
  if (institution.demoStatus === 'GRACE' && institution.demoGraceEndsAt && now >= institution.demoGraceEndsAt) return 'LOCKED';
  return institution.demoStatus;
}

async function refreshDemoState(institution) {
  if (!institution || !['ACTIVE', 'GRACE', 'LOCKED'].includes(institution.demoStatus)) return institution;
  const now = new Date();
  const target = demoStateAt(institution, now);
  if (institution.demoStatus === 'LOCKED' && institution.demoManualUnlockUntil && institution.demoManualUnlockUntil <= now && institution.isActive) {
    institution.isActive = false;
    institution.suspendedReason = 'The Super Admin temporary unlock period has ended.';
    await institution.save();
    await RefreshSession.updateMany({ institutionId: institution._id, revokedAt: null }, { $set: { revokedAt: now } });
    await logAudit({ action: 'DEMO_MANUAL_UNLOCK_EXPIRED', actor: null, resource: `Temporary access expired for ${institution.name} (${institution.code})`, institutionId: institution._id }).catch(() => {});
    return institution;
  }
  if (target === 'GRACE' && institution.demoStatus === 'ACTIVE') {
    institution.demoStatus = 'GRACE';
    await institution.save();
    await logAudit({ action: 'DEMO_TRIAL_GRACE_STARTED', actor: null, resource: `Demo grace started for ${institution.name} (${institution.code})`, institutionId: institution._id }).catch(() => {});
  } else if (target === 'LOCKED' && institution.demoStatus !== 'LOCKED') {
    institution.demoStatus = 'LOCKED';
    institution.isActive = false;
    institution.subscriptionStatus = 'EXPIRED';
    institution.suspendedReason = 'The 30-day demo and 5-day grace period have ended. Contact the platform administrator to activate a subscription.';
    await institution.save();
    await RefreshSession.updateMany({ institutionId: institution._id, revokedAt: null }, { $set: { revokedAt: now } });
    await logAudit({ action: 'DEMO_TRIAL_LOCKED', actor: null, resource: `Demo tenant locked after grace for ${institution.name} (${institution.code})`, institutionId: institution._id }).catch(() => {});
  }
  return institution;
}

async function createDemoReminder(institution, reminderKey, title, content, now) {
  try {
    const result = await Notice.findOneAndUpdate(
      { institutionId: institution._id, systemKey: reminderKey },
      { $setOnInsert: {
        title,
        content,
        audience: 'All Students & Faculty',
        author: 'Platform Super Admin',
        priority: 'Important',
        date: now.toISOString().slice(0, 10),
        status: 'Active',
        institutionId: institution._id,
        systemKey: reminderKey,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true, includeResultMetadata: true }
    );
    if (result?.lastErrorObject?.upserted) {
      emitRealtimeEvent({ event: 'notice_updated', roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'TRANSPORT_MANAGER', 'EXAM_CONTROLLER', 'RECEPTIONIST', 'NURSE', 'SECURITY'], institutionId: institution._id, data: { noticeId: result.value?._id, systemKey: reminderKey } });
      await logAudit({ action: 'DEMO_REMINDER_CREATED', actor: null, resource: `${reminderKey} reminder for ${institution.name} (${institution.code})`, institutionId: institution._id }).catch(() => {});
    }
  } catch (error) {
    if (error.code !== 11000) console.error('[DemoTrial] Reminder delivery failed:', error.message);
  }
}

async function runDemoReminders(now = new Date()) {
  const institutions = await Institution.find({ demoStatus: { $in: ['ACTIVE', 'GRACE', 'LOCKED'] } });
  for (const institution of institutions) {
    const previousStatus = institution.demoStatus;
    await refreshDemoState(institution);
    if (previousStatus === 'ACTIVE' && institution.demoStatus === 'GRACE') {
      await createDemoReminder(institution, 'trial_0', 'Your demo ends today', 'Your 30-day demo has ended and the 5-day grace period has started. Choose a subscription plan or contact the platform team.', now);
    }
    if (!['ACTIVE', 'GRACE'].includes(institution.demoStatus)) continue;

    const msToEnd = institution.demoEndsAt.getTime() - now.getTime();
    const daysToEnd = Math.ceil(msToEnd / DAY_MS);
    if (institution.demoStatus === 'GRACE' && daysToEnd <= 0) {
      await createDemoReminder(institution, 'trial_0', 'Your demo ends today', 'Your 30-day demo has ended and the 5-day grace period has started. Choose a subscription plan or contact the platform team.', now);
    }
    let reminderKey = '';
    let title = '';
    let content = '';
    if (institution.demoEndsAt && ['ACTIVE', 'GRACE'].includes(institution.demoStatus) && daysToEnd <= 7 && daysToEnd > 3) {
      reminderKey = 'trial_7';
      title = 'Your demo ends in 7 days';
      content = 'Choose a subscription plan or contact the platform team to keep your institution access active.';
    } else if (institution.demoEndsAt && ['ACTIVE', 'GRACE'].includes(institution.demoStatus) && daysToEnd <= 3 && daysToEnd > 1) {
      reminderKey = 'trial_3';
      title = 'Your demo ends in 3 days';
      content = 'Choose a subscription plan or contact the platform team to keep your institution access active.';
    } else if (institution.demoEndsAt && ['ACTIVE', 'GRACE'].includes(institution.demoStatus) && daysToEnd <= 1 && institution.demoStatus === 'ACTIVE') {
      reminderKey = 'trial_1';
      title = 'Your demo ends in 1 day';
      content = 'Choose a subscription plan or contact the platform team to keep your institution access active.';
    } else if (institution.demoStatus === 'ACTIVE' && daysToEnd === 0) {
      reminderKey = 'trial_0';
      title = 'Your demo ends today';
      content = 'Choose a subscription plan or contact the platform team to keep your institution access active.';
    } else if (institution.demoStatus === 'GRACE') {
      const graceDay = Math.max(1, Math.floor((now.getTime() - institution.demoEndsAt.getTime()) / DAY_MS) + 1);
      if (graceDay <= 5) {
        reminderKey = `grace_${graceDay}`;
        title = `Demo grace period: day ${graceDay} of 5`;
        content = 'Your institution is in the 5-day grace period. Upgrade or contact the platform team before access is locked.';
      }
    }
    if (!reminderKey) continue;

    await createDemoReminder(institution, reminderKey, title, content, now);
  }
}

function startDemoTrialJobs() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runDemoReminders(); }
    catch (error) { console.error('[DemoTrial] Scheduled processing failed:', error.message); }
    finally { running = false; }
  };
  run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref?.();
}

module.exports = { demoStateAt, refreshDemoState, runDemoReminders, startDemoTrialJobs };
