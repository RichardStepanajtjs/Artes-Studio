import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { MulterModule } from '@nestjs/platform-express';
import { EnvironmentVariables } from '../config/env.validation.js';
import { CommissionsController } from './commissions.controller.js';
import { CommissionsService } from './commissions.service.js';
import { multerOptions } from './reference-files.js';
import { Commission, CommissionSchema } from './schemas/commissions.schema.js';
import { Counter, CounterSchema } from './schemas/counter.schema.js';
import { User, UserSchema } from '../users/schemas/users.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Commission.name, schema: CommissionSchema },
      { name: Counter.name, schema: CounterSchema },
      { name: User.name, schema: UserSchema },
    ]),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        multerOptions(config.get('UPLOAD_DIR', { infer: true })),
    }),
  ],
  controllers: [CommissionsController],
  providers: [CommissionsService],
})
export class CommissionModule {}
