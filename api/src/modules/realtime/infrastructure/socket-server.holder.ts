import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

/** Ponte entre o gateway (que recebe o `Server` do Nest) e o notifier (infraestrutura). */
@Injectable()
export class SocketServerHolder {
  server: Server | null = null;
}
