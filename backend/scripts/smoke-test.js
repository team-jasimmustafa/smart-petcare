const mongoose = require('mongoose');
const env = require('../src/config/env');
const User = require('../src/models/User');

// Point this at a throwaway database: the run ends by dropping whatever it connected to.
const BASE = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:5000/api';
const results = [];
let failures = 0;

function check(label, condition, extra) {
  results.push({ label, ok: Boolean(condition), extra });
  if (!condition) failures += 1;
}

async function req(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

const stamp = Date.now();
const owner = { name: 'Smoke Owner', email: `owner${stamp}@smoke.test`, password: 'password123' };
const vet = { name: 'Smoke Vet', email: `vet${stamp}@smoke.test`, password: 'password123', role: 'vet' };
const admin = { name: 'Smoke Admin', email: `admin${stamp}@smoke.test`, password: 'password123' };

async function run() {
  await mongoose.connect(env.mongoUri);

  const health = await req('GET', '/health');
  check('health ok', health.status === 200 && health.json.status === 'ok', health.json);

  // --- auth ---
  const ownerReg = await req('POST', '/auth/register', { body: owner });
  check('owner registers', ownerReg.status === 201, ownerReg.json?.message);
  let ownerToken = ownerReg.json?.data?.token;
  const ownerId = ownerReg.json?.data?.user?.id;
  check('password never returned', ownerReg.json?.data?.user?.password === undefined);

  const vetReg = await req('POST', '/auth/register', { body: vet });
  check('vet registers as pending', vetReg.json?.data?.user?.vetApprovalStatus === 'pending');
  check('pending vet gets no token', vetReg.json?.data?.token === null, vetReg.json?.data?.token);
  const vetId = vetReg.json?.data?.user?.id;

  const vetLoginBlocked = await req('POST', '/auth/login', {
    body: { email: vet.email, password: vet.password },
  });
  check('unapproved vet cannot log in', vetLoginBlocked.status === 403, vetLoginBlocked.json?.message);

  await User.create({ ...admin, role: 'admin' });
  const adminLogin = await req('POST', '/auth/login', {
    body: { email: admin.email, password: admin.password },
  });
  check('admin logs in', adminLogin.status === 200, adminLogin.json?.message);
  const adminToken = adminLogin.json?.data?.token;

  const me = await req('GET', '/auth/me', { token: ownerToken });
  check('GET /auth/me', me.status === 200 && me.json.data.email === owner.email);

  const profile = await req('PATCH', '/auth/me', { token: ownerToken, body: { phone: '03001234567' } });
  check('PATCH /auth/me', profile.json?.data?.phone === '03001234567');

  // --- admin approves the vet ---
  const pending = await req('GET', '/admin/vet-approvals', { token: adminToken });
  check('admin lists pending vets', pending.status === 200 && pending.json.count >= 1, pending.json?.message);

  const approve = await req('PATCH', `/admin/vet-approvals/${vetId}`, {
    token: adminToken,
    body: { status: 'approved' },
  });
  check('admin approves vet', approve.json?.data?.vetApprovalStatus === 'approved', approve.json?.message);

  const vetLogin = await req('POST', '/auth/login', {
    body: { email: vet.email, password: vet.password },
  });
  check('approved vet logs in', vetLogin.status === 200, vetLogin.json?.message);
  const vetToken = vetLogin.json?.data?.token;

  const ownerBlocked = await req('GET', '/admin/users', { token: ownerToken });
  check('owner blocked from admin routes', ownerBlocked.status === 403);

  // --- vet directory ---
  await req('PATCH', '/auth/me', { token: vetToken, body: { specialty: 'Dermatology', clinicName: 'Paws Clinic' } });

  const vetDir = await req('GET', '/vets', { token: ownerToken });
  check('owner browses vet directory', vetDir.status === 200 && vetDir.json.count >= 1, vetDir.json?.message);
  check('directory hides private fields', vetDir.json?.data?.[0]?.email === undefined);

  const vetSearch = await req('GET', '/vets?q=Paws', { token: ownerToken });
  check('vet search by clinic', vetSearch.json?.count >= 1, vetSearch.json?.count);

  const specialties = await req('GET', '/vets/specialties', { token: ownerToken });
  check('specialties not shadowed by /:id', specialties.status === 200 && specialties.json.data.includes('Dermatology'), specialties.json);

  const vetProfile = await req('GET', `/vets/${vetId}`, { token: ownerToken });
  check('single vet profile', vetProfile.json?.data?.clinicName === 'Paws Clinic', vetProfile.json?.message);

  const ownerAsVet = await req('GET', `/vets/${ownerId}`, { token: ownerToken });
  check('non-vet id returns 404 from directory', ownerAsVet.status === 404, ownerAsVet.status);

  // --- password reset ---
  const unknownForgot = await req('POST', '/auth/forgot-password', { body: { email: 'nobody@nowhere.test' } });
  check('forgot-password does not leak account existence', unknownForgot.status === 200 && unknownForgot.json.data.code === undefined, unknownForgot.json);

  const forgot = await req('POST', '/auth/forgot-password', { body: { email: owner.email } });
  const resetCode = forgot.json?.data?.code;
  check('reset code issued in development', typeof resetCode === 'string' && resetCode.length === 6, forgot.json?.data);

  const badCode = await req('POST', '/auth/verify-reset-code', { body: { email: owner.email, code: '000000' } });
  check('wrong reset code rejected', badCode.status === 400, badCode.status);

  const goodCode = await req('POST', '/auth/verify-reset-code', { body: { email: owner.email, code: resetCode } });
  check('correct reset code accepted', goodCode.status === 200, goodCode.json?.message);

  const reset = await req('POST', '/auth/reset-password', { body: { email: owner.email, code: resetCode, password: 'newpassword1' } });
  check('password reset', reset.status === 200, reset.json?.message);

  const reused = await req('POST', '/auth/reset-password', { body: { email: owner.email, code: resetCode, password: 'another12345' } });
  check('reset code cannot be reused', reused.status === 400, reused.status);

  const newLogin = await req('POST', '/auth/login', { body: { email: owner.email, password: 'newpassword1' } });
  check('login with the new password', newLogin.status === 200, newLogin.json?.message);
  ownerToken = newLogin.json?.data?.token;

  const wrongCurrent = await req('POST', '/auth/change-password', {
    token: ownerToken,
    body: { currentPassword: 'wrongpass123', newPassword: 'password123' },
  });
  check('change-password rejects wrong current password with 400', wrongCurrent.status === 400, wrongCurrent.status);

  const changed = await req('POST', '/auth/change-password', {
    token: ownerToken,
    body: { currentPassword: 'newpassword1', newPassword: 'password123' },
  });
  check('change password', changed.status === 200, changed.json?.message);

  // --- docs ---
  const docs = await fetch('http://127.0.0.1:5000/api/docs/');
  check('swagger ui served', docs.status === 200, docs.status);
  const specRes = await fetch('http://127.0.0.1:5000/api/docs.json').then((r) => r.json());
  check('openapi spec served', Object.keys(specRes.paths || {}).length > 50, Object.keys(specRes.paths || {}).length);

  // --- pets ---
  const petRes = await req('POST', '/pets', {
    token: ownerToken,
    body: { name: 'Milo', species: 'dog', sex: 'male', weightKg: 12 },
  });
  check('create pet', petRes.status === 201, petRes.json?.message);
  const petId = petRes.json?.data?.id;

  // --- reminders ---
  const reminder = await req('POST', '/reminders', {
    token: ownerToken,
    body: { pet: petId, kind: 'medication', title: 'Deworming', dueAt: '2026-09-01T09:00:00Z', repeat: 'monthly' },
  });
  check('create reminder', reminder.status === 201, reminder.json?.message);
  const reminderId = reminder.json?.data?.id;

  const completed = await req('POST', `/reminders/${reminderId}/complete`, { token: ownerToken });
  check('complete repeating reminder spawns next', Boolean(completed.json?.data?.next), completed.json);

  const reminderList = await req('GET', `/reminders?pet=${petId}`, { token: ownerToken });
  check('list reminders', reminderList.json?.count >= 2, reminderList.json?.count);

  // --- vaccinations ---
  const vaccOverdue = await req('POST', '/vaccinations', {
    token: ownerToken,
    body: { pet: petId, vaccine: 'Rabies', administeredAt: '2025-08-01', nextDueAt: '2026-01-01' },
  });
  check('overdue vaccination derived', vaccOverdue.json?.data?.status === 'overdue', vaccOverdue.json?.data?.status);

  const due = await req('GET', '/vaccinations/due', { token: ownerToken });
  check('GET /vaccinations/due not shadowed', due.status === 200 && due.json.count >= 1, due.json?.message);

  // --- diet plans ---
  const plan1 = await req('POST', '/diet-plans', {
    token: ownerToken,
    body: { pet: petId, title: 'Puppy plan', dailyCalories: 900, items: [{ name: 'Kibble', amount: '100g', time: '08:00' }] },
  });
  check('create diet plan', plan1.status === 201, plan1.json?.message);

  const plan2 = await req('POST', '/diet-plans', {
    token: ownerToken,
    body: { pet: petId, title: 'Adult plan', dailyCalories: 1100 },
  });
  const planList = await req('GET', `/diet-plans?pet=${petId}&active=true`, { token: ownerToken });
  check('only one active plan per pet', planList.json?.count === 1, planList.json?.count);
  check('newest plan is the active one', planList.json?.data?.[0]?.id === plan2.json?.data?.id);

  // --- tracking ---
  await req('POST', '/tracking', {
    token: ownerToken,
    body: { pet: petId, kind: 'weight', value: 12.4, unit: 'kg' },
  });
  const summary = await req('GET', `/tracking/summary?pet=${petId}`, { token: ownerToken });
  check('tracking summary', summary.status === 200 && summary.json.data.length >= 1, summary.json?.message);

  // --- symptom checks ---
  const symptom = await req('POST', '/symptom-checks', {
    token: ownerToken,
    body: {
      pet: petId,
      answers: [
        { symptom: 'Heavy breathing', present: true },
        { symptom: 'Lethargy', present: true },
      ],
      urgency: 'low',
    },
  });
  check('urgency computed server-side, client value ignored', symptom.json?.data?.urgency === 'emergency', symptom.json?.data?.urgency);

  // --- consultations ---
  const consult = await req('POST', '/consultations', {
    token: ownerToken,
    body: { pet: petId, vet: vetId, reason: 'Coughing for two days', scheduledAt: '2026-08-20T10:00:00Z' },
  });
  check('owner books consultation', consult.status === 201, consult.json?.message);
  const consultId = consult.json?.data?.id;
  check('fee defaults from vet', consult.json?.data?.feeCents > 0, consult.json?.data?.feeCents);

  const badJump = await req('PATCH', `/consultations/${consultId}/status`, {
    token: vetToken,
    body: { status: 'completed' },
  });
  check('illegal status jump rejected', badJump.status === 409 || badJump.status === 400, badJump.status);

  const toScheduled = await req('PATCH', `/consultations/${consultId}/status`, {
    token: vetToken,
    body: { status: 'scheduled' },
  });
  check('vet schedules consultation', toScheduled.json?.data?.status === 'scheduled', toScheduled.json?.message);

  const toActive = await req('PATCH', `/consultations/${consultId}/status`, {
    token: vetToken,
    body: { status: 'active' },
  });
  check('vet activates consultation', toActive.json?.data?.status === 'active');

  const ownerCannotAdvance = await req('PATCH', `/consultations/${consultId}/status`, {
    token: ownerToken,
    body: { status: 'completed' },
  });
  check('owner cannot advance status', ownerCannotAdvance.status === 403, ownerCannotAdvance.status);

  // --- chat ---
  const msg1 = await req('POST', `/consultations/${consultId}/messages`, {
    token: ownerToken,
    body: { body: 'He has been coughing since Friday.' },
  });
  check('owner sends message', msg1.status === 201, msg1.json?.message);

  const emptyMsg = await req('POST', `/consultations/${consultId}/messages`, {
    token: ownerToken,
    body: {},
  });
  check('empty message rejected', emptyMsg.status === 400);

  const readRes = await req('POST', `/consultations/${consultId}/messages/read`, { token: vetToken });
  check('vet marks messages read', readRes.status === 200, readRes.json);

  const messages = await req('GET', `/consultations/${consultId}/messages`, { token: vetToken });
  check('list messages', messages.json?.count === 1, messages.json?.count);

  const strangerLogin = await req('POST', '/auth/register', {
    body: { name: 'Stranger', email: `stranger${stamp}@smoke.test`, password: 'password123' },
  });
  const strangerToken = strangerLogin.json?.data?.token;
  const strangerRead = await req('GET', `/consultations/${consultId}/messages`, { token: strangerToken });
  check('stranger cannot read chat', strangerRead.status === 403 || strangerRead.status === 404, strangerRead.status);

  const report = await req('PATCH', `/consultations/${consultId}/report`, {
    token: vetToken,
    body: { report: 'Mild kennel cough. Rest and fluids.' },
  });
  check('vet files report and completes', report.json?.data?.status === 'completed', report.json?.message);

  // --- payments ---
  const pay = await req('POST', '/payments', {
    token: ownerToken,
    body: { consultation: consultId, amountCents: 350000, methodLabel: 'JazzCash' },
  });
  check('create payment', pay.status === 201, pay.json?.message);
  const payId = pay.json?.data?.id;

  const markPaid = await req('PATCH', `/payments/${payId}/status`, {
    token: adminToken,
    body: { status: 'paid' },
  });
  check('admin marks paid', markPaid.json?.data?.status === 'paid', markPaid.json?.message);

  const secondPay = await req('POST', '/payments', {
    token: adminToken,
    body: { user: ownerId, consultation: consultId, amountCents: 350000, methodLabel: 'Card', status: 'paid' },
  });
  check('second paid payment blocked', secondPay.status === 409, secondPay.status);

  const refund = await req('POST', `/payments/${payId}/refund`, { token: adminToken });
  check('admin refunds', refund.json?.data?.status === 'refunded', refund.json?.message);

  // --- alerts ---
  const alert = await req('POST', '/alerts', {
    token: vetToken,
    body: { owner: ownerId, pet: petId, title: 'Weight rising', message: 'Please monitor diet', severity: 'warning' },
  });
  check('vet raises alert for owner', alert.status === 201, alert.json?.message);

  const alertList = await req('GET', '/alerts?unread=true', { token: ownerToken });
  check('owner sees unread alert', alertList.json?.count >= 1, alertList.json?.count);

  const readAll = await req('POST', '/alerts/read-all', { token: ownerToken });
  check('mark all alerts read', readAll.status === 200, readAll.json);

  // --- notifications ---
  const prefs = await req('GET', '/notifications/preferences', { token: ownerToken });
  check('preferences auto-created', prefs.status === 200 && prefs.json.data.push === true, prefs.json?.message);

  const prefPatch = await req('PATCH', '/notifications/preferences', {
    token: ownerToken,
    body: { sms: false, marketing: true },
  });
  check('update preferences', prefPatch.json?.data?.sms === false && prefPatch.json?.data?.marketing === true);

  const notif = await req('POST', '/notifications', {
    token: adminToken,
    body: { owner: ownerId, kind: 'health', title: 'Checkup due', message: 'Annual checkup is due' },
  });
  check('admin creates notification', notif.status === 201, notif.json?.message);

  const unread = await req('GET', '/notifications/unread-count', { token: ownerToken });
  check('unread-count not shadowed by /:id', unread.status === 200 && unread.json.data.count >= 1, unread.json);

  // --- guidance ---
  const article = await req('POST', '/guidance', {
    token: adminToken,
    body: {
      category: 'first-aid',
      title: 'Bleeding wound first aid',
      summary: 'Stop the bleeding and get to a vet',
      body: 'Apply firm pressure with a clean cloth...',
      species: ['dog', 'cat'],
      emergency: true,
    },
  });
  check('admin creates guidance', article.status === 201, article.json?.message);
  const articleId = article.json?.data?.id;

  const publicList = await fetch(`${BASE}/guidance?q=bleeding`).then((r) => r.json());
  check('guidance readable without a token', publicList.count >= 1, publicList);

  const ownerWrite = await req('POST', '/guidance', {
    token: ownerToken,
    body: { category: 'wellness', title: 'x', summary: 'y', body: 'z' },
  });
  check('non-admin cannot write guidance', ownerWrite.status === 403, ownerWrite.status);

  const delArticle = await req('DELETE', `/guidance/${articleId}`, { token: adminToken });
  check('admin deletes guidance', delArticle.status === 200, delArticle.json?.message);

  // --- admin ---
  const stats = await req('GET', '/admin/stats', { token: adminToken });
  check('admin stats', stats.status === 200 && stats.json.data, stats.json?.message);

  const users = await req('GET', '/admin/users?q=smoke', { token: adminToken });
  check('admin user search', users.status === 200 && users.json.count >= 1, users.json?.message);

  const suspend = await req('PATCH', `/admin/users/${ownerId}/status`, {
    token: adminToken,
    body: { accountStatus: 'suspended' },
  });
  check('admin suspends user', suspend.json?.data?.accountStatus === 'suspended', suspend.json?.message);

  const suspendedCall = await req('GET', '/pets', { token: ownerToken });
  check('suspended user is locked out', suspendedCall.status === 403, suspendedCall.status);

  await req('PATCH', `/admin/users/${ownerId}/status`, {
    token: adminToken,
    body: { accountStatus: 'active' },
  });

  const settings = await req('GET', '/admin/settings', { token: adminToken });
  check('read system settings', settings.status === 200, settings.json?.message);

  const settingsPatch = await req('PATCH', '/admin/settings', {
    token: adminToken,
    body: { maintenanceMode: true },
  });
  check('update system settings', settingsPatch.json?.data?.maintenanceMode === true, settingsPatch.json?.message);

  // --- cross-owner isolation ---
  const stranger2 = await req('GET', `/pets/${petId}`, { token: strangerToken });
  check('stranger cannot read another owner pet', stranger2.status === 403, stranger2.status);

  const strangerReminders = await req('GET', '/reminders', { token: strangerToken });
  check('stranger sees no reminders', strangerReminders.json?.count === 0, strangerReminders.json?.count);

  const strangerDelete = await req('DELETE', '/uploads', {
    token: strangerToken,
    body: { publicId: 'smart-petcare/pets/whatever' },
  });
  check('non-admin cannot delete arbitrary uploads', strangerDelete.status === 403, strangerDelete.status);

  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();

  console.log('');
  results.forEach((r) => {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.ok || r.extra === undefined ? '' : `  -> ${JSON.stringify(r.extra)}`}`);
  });
  console.log(`\n${results.length - failures}/${results.length} passed`);
  process.exit(failures ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Smoke run crashed:', err);
  process.exit(1);
});
