import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

// Global so every feature module can send e-mail without importing this module.
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
