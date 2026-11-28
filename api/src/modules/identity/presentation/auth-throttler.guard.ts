import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

type ReqLike = { ip?: string; body?: unknown };

/** Tracker = ip + e-mail normalizado (login/register): isola clientes e limita brute force por conta. */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const { ip, body } = req as ReqLike;
    const email = (body as { email?: unknown } | undefined)?.email;
    const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
    return Promise.resolve(`${ip ?? 'unknown'}|${normalized}`);
  }
}
