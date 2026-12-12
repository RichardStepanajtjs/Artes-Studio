import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  // Never returned by queries unless explicitly selected with '+passwordHash'.
  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ type: String, enum: USER_ROLES, default: 'user' })
  role: UserRole;

  // sha256 of the password reset token; the token itself is only in the e-mail.
  @Prop({ select: false, index: true, sparse: true })
  resetTokenHash?: string;

  @Prop({ select: false })
  resetTokenExpires?: Date;

  // Stored in every JWT; raising it (password reset) invalidates older tokens.
  @Prop({ default: 0 })
  tokenVersion: number;
}

export const UserSchema = SchemaFactory.createForClass(User);
