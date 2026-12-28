import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { GroqService } from './groq.service';

@ApiTags('AI')
@ApiBearerAuth()
@Roles('STAFF', 'ADMIN')
@Controller('ai')
export class AiController {
  constructor(private readonly groq: GroqService) {}

  @Get('status')
  @ApiOperation({ summary: 'Cek apakah fitur AI (Groq) sudah dikonfigurasi. Tidak memanggil Groq.' })
  status() {
    return { configured: this.groq.isConfigured(), model: this.groq.model };
  }
}
