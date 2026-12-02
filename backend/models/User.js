const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: [true, 'Full name is required.'], trim: true, minlength: [2, 'Name is too short.'], maxlength: [80, 'Name is too long.'] },
    email: { type: String, required: [true, 'Email is required.'], unique: true, lowercase: true, trim: true, match: [EMAIL_RE, 'Please enter a valid email address.'] },
    studentId: {
      type: String,
      trim: true,
      required: [function () { return this.role === 'student'; }, 'Student ID is required.'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'staff', 'admin'], default: 'student', index: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

// Student IDs are unique among students only (staff/admin do not have one).
userSchema.index(
  { studentId: 1 },
  { unique: true, partialFilterExpression: { role: 'student', studentId: { $type: 'string' } } }
);

userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 12);

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.tokenVersion;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
