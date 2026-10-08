import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../auth/auth-user.interface.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { UsersService } from './users.service.js';
import type { LoginResponse } from './users.service.js';

// Stricter rate limit for endpoints that accept passwords.
const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Throttle(AUTH_THROTTLE)
  @Post('signup')
  signup(@Body() dto: CreateUserDto): Promise<AuthUser> {
    return this.usersService.signup(dto);
  }

  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.usersService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<AuthUser> {
    return this.usersService.findById(user.id);
  }
}
