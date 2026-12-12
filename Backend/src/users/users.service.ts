import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { AuthUser, JwtPayload } from '../auth/auth-user.interface.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { MailService } from '../mail/mail.service.js';
import { passwordResetMail } from '../mail/mail.templates.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { SetNewPasswordDto } from './dto/set-new-password.dto.js';
import { User, UserDocument, UserRole } from './schemas/users.schema.js';

const BCRYPT_COST = 12;
// Compared against when the e-mail is unknown, so login timing does not reveal
// which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_COST);
const DUPLICATE_KEY = 11000;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export interface LoginResponse {
  success: true;
  message: string;
  token: string;
  data: AuthUser;
}

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private readonly model: Model<User>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly mail: MailService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedAdmin();
  }

  async signup(dto: CreateUserDto): Promise<AuthUser> {
    return this.toAuthUser(await this.create(dto.email, dto.password, 'user'));
  }

  async login(dto: LoginDto): Promise<LoginResponse> {
    const user = await this.model
      .findOne({ email: normalizeEmail(dto.email) })
      .select('+passwordHash')
      .exec();
    const valid = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const data = this.toAuthUser(user);
    const payload: JwtPayload = {
      sub: data.id,
      email: data.email,
      role: data.role,
      ver: user.tokenVersion ?? 0,
    };
    return {
      success: true,
      message: 'Logged in',
      token: await this.jwtService.signAsync(payload),
      data,
    };
  }

  async findById(id: string): Promise<AuthUser> {
    const user = await this.model.findById(id).exec();
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.toAuthUser(user);
  }

  // Silent for unknown addresses, so the endpoint does not reveal accounts.
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.model
      .findOne({ email: normalizeEmail(email) })
      .exec();
    if (!user) return;

    const token = randomBytes(32).toString('hex');
    await this.model
      .updateOne(
        { _id: user._id },
        {
          resetTokenHash: hashToken(token),
          resetTokenExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      )
      .exec();

    const appUrl = this.config.get('APP_URL', { infer: true });
    void this.mail.send({
      to: user.email,
      // In the fragment, so the token never reaches server or proxy logs.
      ...passwordResetMail(`${appUrl}/auth/login#reset=${token}`),
    });
  }

  // Consumes the token in the same update, so it can only be used once.
  async setNewPassword(dto: SetNewPasswordDto): Promise<void> {
    const user = await this.model
      .findOneAndUpdate(
        {
          resetTokenHash: hashToken(dto.token),
          resetTokenExpires: { $gt: new Date() },
        },
        {
          passwordHash: await bcrypt.hash(dto.password, BCRYPT_COST),
          $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
          // Logs out every session that used the old password.
          $inc: { tokenVersion: 1 },
        },
      )
      .exec();
    if (!user) {
      throw new BadRequestException('Invalid or expired token');
    }
  }

  private async create(
    email: string,
    password: string,
    role: UserRole,
  ): Promise<UserDocument> {
    try {
      return await this.model.create({
        email: normalizeEmail(email),
        passwordHash: await bcrypt.hash(password, BCRYPT_COST),
        role,
      });
    } catch (error) {
      if ((error as { code?: number }).code === DUPLICATE_KEY) {
        throw new ConflictException('E-mail address is already registered');
      }
      throw error;
    }
  }

  private async seedAdmin(): Promise<void> {
    const email = this.config.get('ADMIN_EMAIL', { infer: true });
    const password = this.config.get('ADMIN_PASSWORD', { infer: true });
    if (!email || !password) return;

    const existing = await this.model
      .findOne({ email: normalizeEmail(email) })
      .exec();
    if (existing) {
      if (existing.role !== 'admin') {
        this.logger.warn(`ADMIN_EMAIL ${email} exists but is not an admin`);
      }
      return;
    }
    await this.create(email, password, 'admin');
    this.logger.log(`Created admin account ${email}`);
  }

  private toAuthUser(user: UserDocument): AuthUser {
    return { id: user.id as string, email: user.email, role: user.role };
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
