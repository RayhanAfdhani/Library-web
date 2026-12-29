import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateSavedBookDto {
  @ApiProperty({ example: 1, description: 'ID buku yang akan disimpan' })
  @Type(() => Number)
  @IsInt({ message: 'bookId harus berupa angka.' })
  @Min(1, { message: 'bookId tidak valid.' })
  bookId!: number;
}
