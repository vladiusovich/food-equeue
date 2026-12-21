import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule } from "@nestjs/schedule";
import { envValidationSchema } from "./config/env.validation";
import { DatabaseModule } from "./infrastructure/database/database.module";
import { LoggerModule } from "./infrastructure/logger/logger.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { BranchesModule } from "./modules/branches/branches.module";
import { CustomerModule } from "./modules/customer/customer.module";
import { StaffModule } from "./modules/staff/staff.module";
import { SeederModule } from "./modules/dev/seeder/seeder.module";

@Module({
    imports: [
        ConfigModule.forRoot({
            envFilePath: ".env",
            isGlobal: true,
            validationSchema: envValidationSchema,
        }),
        ScheduleModule.forRoot(),
        EventEmitterModule.forRoot(),
        DatabaseModule,
        LoggerModule,
        OrdersModule,
        BranchesModule,
        CustomerModule,
        StaffModule,
        SeederModule,
    ],
})
export class AppModule {}
