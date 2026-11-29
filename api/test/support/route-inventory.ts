import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { INestApplication } from '@nestjs/common';
import { DiscoveryService, ModulesContainer, Reflector } from '@nestjs/core';
import {
  ALLOW_DEMO_KEY,
  IS_PUBLIC_KEY,
} from '../../src/shared/presentation/decorators/auth.decorators';

export type RouteInfo = {
  method: string;
  /** Caminho completo com prefixo `/api`, ex.: `/api/seasons/:seasonId`. */
  path: string;
  isPublic: boolean;
  allowDemo: boolean;
};

const first = (value: unknown): string => {
  const v = Array.isArray(value) ? (value[0] as unknown) : value;
  return typeof v === 'string' ? v : '';
};
const join = (...parts: string[]): string =>
  '/' +
  parts
    .map((p) => p.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');

/** Lista todas as rotas HTTP registradas (controllers) com os metadados de acesso. */
export function listRoutes(app: INestApplication): RouteInfo[] {
  const discovery = new DiscoveryService(app.get(ModulesContainer));
  const reflector = app.get(Reflector);
  const routes: RouteInfo[] = [];
  for (const wrapper of discovery.getControllers()) {
    const type = wrapper.metatype;
    if (!type) continue;
    const prefix = first(Reflect.getMetadata(PATH_METADATA, type));
    for (const name of Object.getOwnPropertyNames(type.prototype)) {
      const handler = (type.prototype as Record<string, unknown>)[name];
      if (typeof handler !== 'function') continue;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (method === undefined) continue;
      const path = first(Reflect.getMetadata(PATH_METADATA, handler));
      const targets = [handler, type] as const;
      routes.push({
        method: RequestMethod[method],
        path: join('api', prefix, path),
        isPublic:
          reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [...targets]) === true,
        allowDemo:
          reflector.getAllAndOverride<boolean | undefined>(ALLOW_DEMO_KEY, [...targets]) === true,
      });
    }
  }
  return routes.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}
