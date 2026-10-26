import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { User } from '../../users/schemas/users.schema.js';

export type CommissionDocument = HydratedDocument<Commission>;

// Shared with the DTOs so schema and validation always accept the same values.
export const PIECE_TYPES = [
  'Engagement ring',
  'Wedding band',
  'Pendant',
  'Earrings',
  'Bracelet',
  'Custom / other',
] as const;

export const METALS = [
  'Yellow gold',
  'White gold',
  'Rose gold',
  'Platinum',
  'Silver',
  'Not sure yet',
] as const;

export const COMMISSION_STATUSES = [
  'received',
  'in_progress',
  'awaiting_approval',
  'complete',
  'on_hold',
] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

// Metadata of an uploaded file; the file itself lives in UPLOAD_DIR/storedName.
@Schema({
  timestamps: { createdAt: true, updatedAt: false },
  toJSON: {
    // storedName stays server-side; downloads go through the API by _id.
    transform: (_doc, ret: Record<string, unknown>) => {
      delete ret.storedName;
      return ret;
    },
  },
})
export class ReferenceFile {
  @Prop({ required: true })
  originalName: string;

  @Prop({ required: true })
  storedName: string;

  @Prop({ required: true })
  mimeType: string;

  @Prop({ required: true })
  size: number;
}
const ReferenceFileSchema = SchemaFactory.createForClass(ReferenceFile);

@Schema({ timestamps: true, versionKey: false })
export class Commission {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  owner: Types.ObjectId;

  @Prop({
    type: String,
    enum: COMMISSION_STATUSES,
    default: 'received',
    index: true,
  })
  status: CommissionStatus;

  // Human-readable reference such as AS-2026-0001; set by the server on create.
  // Sparse, because commissions created before this field existed have none.
  @Prop({ unique: true, sparse: true })
  orderNumber: string;

  @Prop({ required: true })
  name: string;

  @Prop()
  studio: string;

  @Prop({ required: true })
  email: string;

  @Prop({ required: true })
  phone: string;

  @Prop()
  vat: string;

  @Prop({ type: String, enum: PIECE_TYPES })
  pieceType: string;

  @Prop({ type: String, enum: METALS })
  metal: string;

  @Prop()
  size: string;

  @Prop()
  centerStone: string;

  @Prop()
  accentStones: string;

  @Prop({ required: true })
  description: string;

  // Filled by POST /commissions/:id/files, never by the create request.
  @Prop({ type: [ReferenceFileSchema], default: [] })
  referenceFiles: ReferenceFile[];

  @Prop()
  notes: string;

  @Prop()
  deadline: Date;
}

export const CommissionSchema = SchemaFactory.createForClass(Commission);
