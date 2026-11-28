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
    expect(novice.items).toHaveLength(28);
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
    expect(JSON.parse(out.avatarConfigJson)).toEqual({ ...config(), hairColor: '#112233' });
    expect(g.users.items.get(g.ana.user.id.value)!.avatarConfig).toMatchObject({
      body: 'body-03',
      hair: 'hair-05',
    });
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
