import { PlayerRank } from '../../../identity/domain/player-rank.vo';
import { User } from '../../../identity/domain/user.entity';
import { buildGame } from '../../../../testing/game-fixture';

const config = (over: object = {}) => ({
  body: 'body-03',
  hair: 'hair-05',
  hairColor: '#112233',
  outfit: 'outfit-novice',
  accessories: ['acc-bracelet'],
  frame: 'frame-iron',
  ...over,
});

describe('avatar use cases', () => {
  it('lists the whole catalog with `unlocked` by rank (and unlocks after promotion, CA12)', async () => {
    const g = await buildGame();
    const actorId = g.ana.user.id.value;
    const novice = await g.avatarCatalog.execute({ actorId });
    expect(novice.items).toHaveLength(95);
    const by = (items: typeof novice.items, id: string) => items.find((i) => i.itemId === id)!;
    expect(by(novice.items, 'body-01')).toEqual({
      itemId: 'body-01',
      slot: 'body',
      label: 'Pele clara',
      requiredRank: 'NOVICE',
      unlocked: true,
    });
    expect(by(novice.items, 'outfit-explorer').unlocked).toBe(false);
    expect(by(novice.items, 'acc-bracelet').slot).toBe('accessory');

    await g.approveAs(await g.submit(g.ana, await g.newQuest({ baseXp: 1000 })));
    const explorer = await g.avatarCatalog.execute({ actorId });
    expect(by(explorer.items, 'outfit-explorer').unlocked).toBe(true);
    expect(by(explorer.items, 'outfit-strategist').unlocked).toBe(false);
    await expect(g.avatarCatalog.execute({ actorId: g.newId() })).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
    });
  });

  it('updates the avatar of the user and returns the stored JSON', async () => {
    const g = await buildGame();
    const out = await g.updateAvatar.execute({ actorId: g.ana.user.id.value, ...config() });
    expect(JSON.parse(out.avatarConfigJson)).toEqual({
      ...config(),
      hairColor: '#112233',
      face: 'face-01',
      marking: null,
      headwear: null,
      cape: null,
      eyeColor: '#5B3A1A',
      clothColor: 'clan',
    });
    expect(g.users.items.get(g.ana.user.id.value)!.avatarConfig).toMatchObject({
      body: 'body-03',
      hair: 'hair-05',
    });
  });

  it('never overwrites historicalXp/rank persisted by the XP counters (lost update)', async () => {
    const g = await buildGame();
    const id = g.ana.user.id;
    const stale = User.restore(id, {
      name: g.ana.user.name,
      email: g.ana.user.email,
      passwordHash: g.ana.user.passwordHash,
      role: g.ana.user.role,
      historicalXp: 0,
      rank: PlayerRank.fromHistoricalXp(0),
      avatarConfig: g.ana.user.avatarConfig,
      createdAt: g.ana.user.createdAt,
      status: g.ana.user.status,
      statusChangedAt: null,
      statusChangedById: null,
    });
    await g.approveAs(await g.submit(g.ana, await g.newQuest({ baseXp: 1000 })));
    const stored = g.users.items.get(id.value)!;
    const { historicalXp, rank } = stored;
    expect(historicalXp).toBeGreaterThan(0);

    await g.users.save(stale); // snapshot antigo
    expect(g.users.items.get(id.value)!.historicalXp).toBe(historicalXp);
    expect(g.users.items.get(id.value)!.rank.value).toBe(rank.value);

    await g.updateAvatar.execute({ actorId: id.value, ...config() });
    const after = g.users.items.get(id.value)!;
    expect(after.historicalXp).toBe(historicalXp);
    expect(after.rank.value).toBe(rank.value);
    expect(after.avatarConfig.body).toBe('body-03');
  });

  it('rejects unknown items (ITEM_NOT_FOUND), locked items (ITEM_LOCKED) and unknown users', async () => {
    const g = await buildGame();
    const actorId = g.ana.user.id.value;
    await expect(
      g.updateAvatar.execute({ actorId, ...config({ body: 'nope' }) }),
    ).rejects.toMatchObject({
      code: 'ITEM_NOT_FOUND',
    });
    await expect(
      g.updateAvatar.execute({ actorId, ...config({ outfit: 'outfit-legend' }) }),
    ).rejects.toMatchObject({
      code: 'ITEM_LOCKED',
    });
    await expect(g.updateAvatar.execute({ actorId: g.newId(), ...config() })).rejects.toMatchObject(
      {
        code: 'USER_NOT_FOUND',
      },
    );
    expect(g.users.items.get(actorId)!.avatarConfig.body).toBe('body-01'); // default valido do catalogo
  });
});
