import { Module } from '@nestjs/common';
import { SharedModule } from './shared/shared.module';

// Modulos de negocio (identity, seasons, quests, arbitration, progression, avatars, realtime)
// entram aqui conforme as fases da spec docs/specs/v1-gincana-rpg.md.
@Module({
  imports: [SharedModule],
})
export class AppModule {}
