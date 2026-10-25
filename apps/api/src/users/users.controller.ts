import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import {
  AdminUserSchema,
  ProfileSchema,
  PaginatedPublicBuildersSchema,
  PublicBuilderPageQuerySchema,
  PublicBuilderSchema,
  UpdateProfileSchema,
  z,
  type UpdateProfile,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public, Roles } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { UsersService } from './users.service.js';

@Controller('users')
@Public()
export class UsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get('builders')
  @Serialize(z.union([z.array(PublicBuilderSchema), PaginatedPublicBuildersSchema]))
  builders(
    @Query(new ZodValidationPipe(PublicBuilderPageQuerySchema))
    query: z.infer<typeof PublicBuilderPageQuerySchema>,
  ) {
    return this.users.publicBuilders(query);
  }

  @Get('builders/:id')
  @Serialize(PublicBuilderSchema)
  builder(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.users.publicBuilder(id);
  }

  @Get('profile')
  @Roles('individual', 'builder', 'admin')
  @Serialize(ProfileSchema)
  profile(@Req() request: ApiRequest) {
    return this.users.getOwn(request.principal!.id);
  }

  @Patch('profile')
  @Roles('individual', 'builder', 'admin')
  @Serialize(ProfileSchema)
  updateProfile(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) input: UpdateProfile,
  ) {
    return this.users.updateOwn(request.principal!.id, input);
  }

  @Delete('profile')
  @Roles('individual', 'builder', 'admin')
  @HttpCode(204)
  async deleteProfile(@Req() request: ApiRequest): Promise<void> {
    await this.users.deleteOwn(request.principal!.id);
  }

  @Get(':id')
  @Roles('admin')
  @Serialize(AdminUserSchema)
  adminUser(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.users.adminUser(id);
  }

  @Get()
  @Roles('admin')
  @Serialize(z.array(AdminUserSchema))
  adminUsers() {
    return this.users.adminUsers();
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  async deleteUser(@Param('id', new ZodValidationPipe(z.uuid())) id: string): Promise<void> {
    await this.users.deleteAdmin(id);
  }
}
