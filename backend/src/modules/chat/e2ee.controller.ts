import {
  Controller,
  Get,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { E2eeService } from './e2ee.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';
import { PublishPublicKeyDto, SaveKeyBackupDto } from './dto/e2ee.dto';

@Controller('chat/e2ee')
export class E2eeController {
  constructor(private readonly e2eeService: E2eeService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyKeyBundle(@CurrentUser() user: JwtUser) {
    return this.e2eeService.getMyKeyBundle(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Put('public-key')
  publishPublicKey(@CurrentUser() user: JwtUser, @Body() dto: PublishPublicKeyDto) {
    return this.e2eeService.publishPublicKey(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Put('backup')
  saveBackup(@CurrentUser() user: JwtUser, @Body() dto: SaveKeyBackupDto) {
    return this.e2eeService.saveKeyBackup(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('backup')
  removeBackup(@CurrentUser() user: JwtUser) {
    return this.e2eeService.removeKeyBackup(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('keys/:userId')
  getUserPublicKey(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.e2eeService.getPublicKeyForUser(userId);
  }
}
