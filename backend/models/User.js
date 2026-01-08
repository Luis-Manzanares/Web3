import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  walletId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  privateKey: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  }
}, {
  timestamps: true // Adds createdAt and updatedAt automatically
});

export default mongoose.model('User', userSchema);
