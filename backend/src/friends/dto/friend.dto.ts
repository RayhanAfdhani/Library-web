import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateFriendRequestDto {
  @ApiProperty({ example: 2, description: 'ID anggota tujuan' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  memberId!: number;
}

export class SearchFriendsQueryDto {
  @ApiPropertyOptional({ description: 'Cari berdasarkan nama, username, atau memberCode' })
  @IsOptional()
  @IsString()
  q?: string;
}
