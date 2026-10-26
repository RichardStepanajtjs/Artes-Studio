import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

// One document per sequence (e.g. "commission-2026"), incremented atomically.
@Schema({ versionKey: false })
export class Counter {
  @Prop({ type: String, required: true })
  _id: string;

  @Prop({ required: true, default: 0 })
  seq: number;
}

export const CounterSchema = SchemaFactory.createForClass(Counter);
