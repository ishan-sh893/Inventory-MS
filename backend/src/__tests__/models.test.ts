import mongoose from 'mongoose';
import User from '../models/User';

describe('User model validations', () => {
  afterEach(async () => {
    await User.deleteMany({});
  });

  it('MDL-01: Save User with all required fields', async () => {
    const u = await User.create({ name: 'U', email: 'u@test', passwordHash: 'h' });
    expect(u._id).toBeDefined();
  });

  it('MDL-02: Save User without name -> ValidationError', async () => {
    await expect(User.create({ email: 'a@test', passwordHash: 'h' } as any)).rejects.toThrow();
  });

  it('MDL-03: Save User without email -> ValidationError', async () => {
    await expect(User.create({ name: 'n', passwordHash: 'h' } as any)).rejects.toThrow();
  });

  it('MDL-04: Save User without passwordHash -> ValidationError', async () => {
    await expect(User.create({ name: 'n', email: 'e@test' } as any)).rejects.toThrow();
  });

  it('MDL-06: User role defaults to staff', async () => {
    const u = await User.create({ name: 'R', email: 'r@test', passwordHash: 'h' });
    expect(u.role).toBe('staff');
  });

  it('MDL-07: tokenVersion defaults to 0', async () => {
    const u = await User.create({ name: 'T', email: 't@test', passwordHash: 'h' });
    expect(u.tokenVersion).toBe(0);
  });

  it('MDL-09: timestamps auto-populated', async () => {
    const u = await User.create({ name: 'TS', email: 'ts@test', passwordHash: 'h' });
    expect(u.createdAt).toBeInstanceOf(Date);
    expect(u.updatedAt).toBeInstanceOf(Date);
  });
});
