import { Module } from '@nestjs/common';
import { FriendLookup } from './friend-lookup';
import { LocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  controllers: [LocationsController],
  providers: [LocationsService, FriendLookup],
})
export class LocationsModule {}
