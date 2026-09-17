import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from './users/users.module.js';
import { CommissionModule } from './commissions/commissions.module.js';

@Module({
  imports: [
    MongooseModule.forRoot('mongodb://localhost:27017/webshop'),
    UsersModule,
    CommissionModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {

}
