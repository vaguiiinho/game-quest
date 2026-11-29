import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/reads';
import { requireNotDemo, requirePlayerArea } from './guards';

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/api/reads', () => ({ getMe: vi.fn() }));

const as = (role: string) => vi.mocked(getMe).mockResolvedValue({ role } as never);

describe('route guards', () => {
  beforeEach(() => vi.mocked(redirect).mockClear());
  it('requirePlayerArea sends DEMO to /avatar and organizers to the panel', async () => {
    as('DEMO');
    await requirePlayerArea();
    expect(redirect).toHaveBeenCalledWith('/avatar');
    vi.mocked(redirect).mockClear();
    as('ORGANIZER');
    await requirePlayerArea();
    expect(redirect).toHaveBeenCalledWith('/organizer/seasons');
    vi.mocked(redirect).mockClear();
    as('PARTICIPANT');
    await requirePlayerArea();
    expect(redirect).not.toHaveBeenCalled();
  });
  it('requireNotDemo only blocks DEMO', async () => {
    as('DEMO');
    await requireNotDemo();
    expect(redirect).toHaveBeenCalledWith('/avatar');
    vi.mocked(redirect).mockClear();
    as('ORGANIZER');
    await requireNotDemo();
    expect(redirect).not.toHaveBeenCalled();
  });
});
