/**
 * Seeds the three demo accounts the mobile login chips use.
 * Safe to re-run: existing emails are updated, not duplicated.
 *
 * Usage (from backend/):
 *   node scripts/seed-demo-users.js
 *
 * Points at whatever MONGO_URI is in .env — for production, temporarily set
 * MONGO_URI to the Atlas production database or run against Render's shell.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

const DEMO = [
  {
    email: 'owner@smartpetcare.demo',
    name: 'Ayesha Khan',
    role: 'owner',
    phone: '+92 300 555 0101',
    password: 'password',
  },
  {
    email: 'vet@smartpetcare.demo',
    name: 'Dr. Sara Ahmed',
    role: 'vet',
    phone: '+92 300 555 0202',
    password: 'password',
    clinicName: 'City Pet Clinic',
    qualification: 'DVM',
    specialty: 'General Practice',
    experienceYears: 8,
    consultationFeeCents: 350000,
    vetApprovalStatus: 'approved',
  },
  {
    email: 'admin@smartpetcare.demo',
    name: 'Smart PetCare Admin',
    role: 'admin',
    password: 'password',
  },
];

async function upsertDemo(entry) {
  const existing = await User.findOne({ email: entry.email }).select('+password');
  if (existing) {
    existing.name = entry.name;
    existing.role = entry.role;
    existing.phone = entry.phone;
    existing.password = entry.password;
    existing.accountStatus = 'active';
    if (entry.role === 'vet') {
      existing.clinicName = entry.clinicName;
      existing.qualification = entry.qualification;
      existing.specialty = entry.specialty;
      existing.experienceYears = entry.experienceYears;
      existing.consultationFeeCents = entry.consultationFeeCents;
      existing.vetApprovalStatus = 'approved';
    }
    await existing.save();
    return `updated ${entry.email}`;
  }

  await User.create({
    ...entry,
    accountStatus: 'active',
  });
  return `created ${entry.email}`;
}

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is required');
  await mongoose.connect(uri);
  for (const entry of DEMO) {
    console.log(await upsertDemo(entry));
  }
  await mongoose.disconnect();
  console.log('Demo users ready. Login with password "password".');
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
