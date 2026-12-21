import { Module } from "@nestjs/common";
import { StaffAuthModule } from "./auth/staff-auth.module";
import { StaffUsersModule } from "./users/staff-users.module";
import { StaffOrdersModule } from "./orders/staff-orders.module";
import { StaffProductsModule } from "./products/staff-products.module";
import { StaffReceiptsModule } from "./receipts/staff-receipts.module";
import { StaffNotificationsModule } from "./notifications/staff-notifications.module";

@Module({
    imports: [
        StaffAuthModule,
        StaffUsersModule,
        StaffOrdersModule,
        StaffProductsModule,
        StaffReceiptsModule,
        StaffNotificationsModule,
    ],
})
export class StaffModule {}
