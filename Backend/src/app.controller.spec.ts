import { ServiceUnavailableException } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ConnectionStates } from 'mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;
  const connection = { readyState: ConnectionStates.connected };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: getConnectionToken(), useValue: connection },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('returns ok when the database is connected', () => {
      connection.readyState = ConnectionStates.connected;
      expect(appController.getHealth()).toEqual({ status: 'ok' });
    });

    it('throws 503 when the database is down', () => {
      connection.readyState = ConnectionStates.disconnected;
      expect(() => appController.getHealth()).toThrow(
        ServiceUnavailableException,
      );
    });
  });
});
