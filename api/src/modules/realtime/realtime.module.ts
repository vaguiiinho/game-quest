import { Global, Module } from '@nestjs/common';
import { REALTIME_NOTIFIER } from '../../shared/application/ports/realtime-notifier.port';
import { IdentityModule } from '../identity/identity.module';
import { SeasonsModule } from '../seasons/seasons.module';
import { SocketIoRealtimeNotifier } from './infrastructure/socket-io-realtime-notifier';
import { SocketServerHolder } from './infrastructure/socket-server.holder';
import { RealtimeGateway } from './presentation/realtime.gateway';

/** Fornece `REALTIME_NOTIFIER` (global) e o gateway Socket.IO. */
@Global()
@Module({
  imports: [IdentityModule, SeasonsModule],
  providers: [
    SocketServerHolder,
    RealtimeGateway,
    {
      provide: REALTIME_NOTIFIER,
      useFactory: (holder: SocketServerHolder) => new SocketIoRealtimeNotifier(holder),
      inject: [SocketServerHolder],
    },
  ],
  exports: [REALTIME_NOTIFIER],
})
export class RealtimeModule {}
