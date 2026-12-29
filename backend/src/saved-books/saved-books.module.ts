import { Module } from '@nestjs/common';
import { SavedBooksController } from './saved-books.controller';
import { SavedBooksService } from './saved-books.service';

@Module({ controllers: [SavedBooksController], providers: [SavedBooksService] })
export class SavedBooksModule {}
