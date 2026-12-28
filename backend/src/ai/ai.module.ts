import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { GroqService } from './groq.service';

/** Fondasi AI. Modul lain (mis. BooksModule untuk auto-isi buku) cukup `imports: [AiModule]` lalu inject GroqService. */
@Module({ controllers: [AiController], providers: [GroqService], exports: [GroqService] })
export class AiModule {}
