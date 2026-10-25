import {
  Inject,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrincipalSchema, z, type AccountRole, type Principal } from '@luxora/contracts';
import { ApiException } from '../http/api-exception.js';
import type { ApiRequest } from '../http/request.js';

const PUBLIC = Symbol('PUBLIC');
const PENDING_MFA = Symbol('PENDING_MFA');
export const AllowPendingMfa = () => SetMetadata(PENDING_MFA, true);
const OPTIONAL_AUTH = Symbol('OPTIONAL_AUTH');
const ROLES = Symbol('ROLES');
const OWNER = Symbol('OWNER');
type OwnerRule = { resource: string; parameter: string };

export const Public = () => SetMetadata(PUBLIC, true);
export const OptionalAuthentication = () => SetMetadata(OPTIONAL_AUTH, true);
export const Roles = (...roles: AccountRole[]) => SetMetadata(ROLES, roles);
export const OwnerOf = (resource: string, parameter = 'id') =>
  SetMetadata(OWNER, { resource, parameter });

// Feature modules supply these adapters via DI. Neither trusts caller-provided identity.
export abstract class AccessTokenVerifier {
  abstract verify(token: string): Promise<Principal | null>;
}
export abstract class OwnershipLookup {
  abstract findOwnerId(resource: string, resourceId: string): Promise<string | null>;
}
export class DenyAccessTokenVerifier extends AccessTokenVerifier {
  async verify(): Promise<null> {
    return null;
  }
}
export class DenyOwnershipLookup extends OwnershipLookup {
  async findOwnerId(): Promise<null> {
    return null;
  }
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AccessTokenVerifier) private readonly verifier: AccessTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const request = context.switchToHttp().getRequest<ApiRequest>();
    delete request.principal;
    const restricted =
      this.reflector.getAllAndOverride<AccountRole[]>(ROLES, targets) !== undefined ||
      this.reflector.getAllAndOverride<OwnerRule>(OWNER, targets) !== undefined;
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets) && !restricted) return true;
    const authorization = request.headers.authorization;
    const authorizationHeaders = request.rawHeaders.filter(
      (_value, index) =>
        index % 2 === 0 && request.rawHeaders[index]?.toLowerCase() === 'authorization',
    ).length;
    if (authorizationHeaders > 1) throw new ApiException('UNAUTHENTICATED');
    if (
      !authorization &&
      !restricted &&
      this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH, targets)
    )
      return true;
    if (typeof authorization !== 'string' || !/^Bearer [^\s,]{1,8192}$/i.test(authorization)) {
      throw new ApiException('UNAUTHENTICATED');
    }
    const principal = PrincipalSchema.safeParse(await this.verifier.verify(authorization.slice(7)));
    if (!principal.success) throw new ApiException('UNAUTHENTICATED');
    if (
      principal.data.mfaPending &&
      !this.reflector.getAllAndOverride<boolean>(PENDING_MFA, targets)
    )
      throw new ApiException('MFA_REQUIRED');
    request.principal = principal.data;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<AccountRole[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles) return true;
    const principal = context.switchToHttp().getRequest<ApiRequest>().principal;
    if (!principal) throw new ApiException('UNAUTHENTICATED');
    if (!roles.includes(principal.role)) throw new ApiException('FORBIDDEN');
    return true;
  }
}

@Injectable()
export class OwnerGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(OwnershipLookup) private readonly lookup: OwnershipLookup,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<OwnerRule>(OWNER, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) return true;
    const request = context.switchToHttp().getRequest<ApiRequest>();
    if (!request.principal) throw new ApiException('UNAUTHENTICATED');
    const id = z.uuid().safeParse(request.params[rule.parameter]);
    if (!id.success) throw new ApiException('NOT_FOUND');
    const ownerId = await this.lookup.findOwnerId(rule.resource, id.data);
    if (ownerId !== request.principal.id) throw new ApiException('NOT_FOUND');
    return true;
  }
}
