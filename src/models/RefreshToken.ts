import mongoose, { Schema, Document } from 'mongoose';

/**
 * @description Interface representing a RefreshToken document in MongoDB
 */
export interface IRefreshToken extends Document {
  userId: string;
  token: string; // bcrypt hashed
  expiresAt: Date;
  createdAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: String, required: true, index: true },
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Auto-delete expired tokens via TTL index
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * @description RefreshToken Model
 * ! Alert: Refresh tokens are stored as bcrypt hashes
 */
export const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);
