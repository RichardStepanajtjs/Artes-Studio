import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Commission } from '../../commissions/schemas/commissions.schema.js';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: Commission.name }], default: [] })
  commissions: Types.ObjectId[] | Commission[];
}

export const UserSchema = SchemaFactory.createForClass(User);
