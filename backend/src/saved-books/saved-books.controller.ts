import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateSavedBookDto } from './dto/saved-book.dto';
import { SavedBooksService } from './saved-books.service';

@ApiTags('Saved Books')
@ApiBearerAuth()
@Roles('MEMBER')
@Controller('saved-books')
export class SavedBooksController {
  constructor(private readonly savedBooks: SavedBooksService) {}

  // /saved-books/mine dipakai aplikasi mobile; /saved-books adalah alias yang sama.
  @Get()
  @ApiOperation({ summary: 'Daftar buku tersimpan milik anggota yang sedang login' })
  list(@CurrentUser() user: AuthUser) {
    return this.savedBooks.list(user);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Alias GET /saved-books' })
  listMine(@CurrentUser() user: AuthUser) {
    return this.savedBooks.list(user);
  }

  @Post()
  @ApiOperation({ summary: 'Simpan buku ke daftar tersimpan' })
  add(@CurrentUser() user: AuthUser, @Body() dto: CreateSavedBookDto) {
    return this.savedBooks.add(user, dto.bookId);
  }

  @HttpCode(200)
  @Delete(':bookId')
  @ApiOperation({ summary: 'Hapus buku dari daftar tersimpan' })
  remove(@CurrentUser() user: AuthUser, @Param('bookId', ParseIntPipe) bookId: number) {
    return this.savedBooks.remove(user, bookId);
  }
}
