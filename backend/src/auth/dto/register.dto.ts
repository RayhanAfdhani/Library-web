import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { Sanitize } from '../../common/utils/sanitize';

export class RegisterDto {
  @ApiProperty({ example: 'Kane Fukukitaru', description: 'Nama lengkap anggota.' })
  @Sanitize()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'kane', description: 'Username unik (huruf besar/kecil diabaikan).' })
  @Sanitize()
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  username: string;

  @ApiProperty({ example: 'kane@email.com' })
  @Sanitize()
  @IsEmail()
  @MaxLength(120)
  email: string;

  @ApiProperty({ description: 'Minimal 8 karakter, maksimal 72.' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
