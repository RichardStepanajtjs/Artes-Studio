import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCommissionDto } from './create-commission.dto.js';
import { ListCommissionsQueryDto } from './list-commissions-query.dto.js';
import { UpdateStatusDto } from './update-status.dto.js';

async function invalid<T extends object>(
  dto: new () => T,
  plain: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(dto, plain));
  return errors.map((error) => error.property);
}

const valid = {
  name: 'Jane Goldsmith',
  email: 'jane@example.com',
  phone: '+32 470 00 00 00',
  description: 'A solitaire ring',
};

describe('commission DTOs', () => {
  describe('CreateCommissionDto', () => {
    it('accepts the required fields only', async () => {
      expect(await invalid(CreateCommissionDto, valid)).toEqual([]);
    });

    it('accepts all optional fields with allowed values', async () => {
      expect(
        await invalid(CreateCommissionDto, {
          ...valid,
          studio: 'Studio',
          vat: 'BE0123456789',
          pieceType: 'Engagement ring',
          metal: 'Platinum',
          size: '54',
          centerStone: 'Diamond 1ct',
          accentStones: 'None',
          notes: 'Rush',
          deadline: '2027-01-31',
        }),
      ).toEqual([]);
    });

    it.each([
      ['name', ''],
      ['name', 'x'.repeat(201)],
      ['email', 'not-an-email'],
      ['phone', 'x'.repeat(51)],
      ['description', ''],
      ['description', 'x'.repeat(5001)],
      ['notes', 'x'.repeat(5001)],
      ['pieceType', 'Crown'],
      ['metal', 'Bronze'],
      ['deadline', 'tomorrow'],
    ])('rejects %s = %j', async (property, value) => {
      expect(
        await invalid(CreateCommissionDto, { ...valid, [property]: value }),
      ).toContain(property);
    });

    it.each(['name', 'email', 'phone', 'description'])(
      'requires %s',
      async (property) => {
        const plain: Record<string, unknown> = { ...valid };
        delete plain[property];
        expect(await invalid(CreateCommissionDto, plain)).toContain(property);
      },
    );
  });

  describe('UpdateStatusDto', () => {
    it.each([
      'received',
      'in_progress',
      'awaiting_approval',
      'complete',
      'on_hold',
    ])('accepts %s', async (status) => {
      expect(await invalid(UpdateStatusDto, { status })).toEqual([]);
    });

    it.each(['done', '', undefined])('rejects %j', async (status) => {
      expect(await invalid(UpdateStatusDto, { status })).toContain('status');
    });
  });

  describe('ListCommissionsQueryDto', () => {
    it('allows no filter', async () => {
      expect(await invalid(ListCommissionsQueryDto, {})).toEqual([]);
    });

    it('rejects an object instead of a status (NoSQL injection)', async () => {
      expect(
        await invalid(ListCommissionsQueryDto, { status: { $ne: 'x' } }),
      ).toContain('status');
    });
  });
});
