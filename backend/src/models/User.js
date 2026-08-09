const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const imageSchema = require('./imageSchema');

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['owner', 'vet', 'admin'], default: 'owner', index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email is not valid'],
    },
    password: { type: String, required: [true, 'Password is required'], minlength: 8, select: false },
    phone: { type: String, trim: true },
    avatar: imageSchema,

    clinicName: String,
    qualification: String,
    specialty: String,
    experienceYears: Number,
    consultationFeeCents: Number,

    accountStatus: { type: String, enum: ['active', 'suspended'], default: 'active' },
    vetApprovalStatus: { type: String, enum: ['pending', 'approved', 'rejected'] },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.pre('validate', function defaultVetApproval() {
  if (this.role === 'vet' && !this.vetApprovalStatus) {
    this.vetApprovalStatus = 'pending';
  }
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.password;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
