import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CommissionDocument = HydratedDocument<Commission>;

@Schema()
export class ReferenceFile {
  @Prop()
  fileName: string;

  @Prop()
  fileUrl: string;

  @Prop()
  fileSize: number;
}
const ReferenceFileSchema = SchemaFactory.createForClass(ReferenceFile);

@Schema({ timestamps: true })
export class Commission {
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

  @Prop({
    type: String,
    enum: [
      'Engagement ring',
      'Wedding band',
      'Pendant',
      'Earrings',
      'Bracelet',
      'Custom / other',
    ],
  })
  pieceType: string;

  @Prop({
    type: String,
    enum: [
      'Yellow gold',
      'White gold',
      'Rose gold',
      'Platinum',
      'Silver',
      'Not sure yet',
    ],
  })
  metal: string;

  @Prop()
  size: string;

  @Prop()
  centerStone: string;

  @Prop()
  accentStones: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: [ReferenceFileSchema], default: [] })
  referenceFiles: ReferenceFile[];

  @Prop()
  notes: string;

  @Prop()
  deadline: Date;
}

export const CommissionSchema = SchemaFactory.createForClass(Commission);
