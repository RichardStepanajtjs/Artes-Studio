import {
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
import { AuthUser, JwtPayload } from '../auth/auth-user.interface.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { User, UserDocument, UserRole } from './schemas/users.schema.js';

const BCRYPT_COST = 12;
// Compared against when the e-mail is unknown, so login timing does not reveal
// which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_COST);
const DUPLICATE_KEY = 11000;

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
