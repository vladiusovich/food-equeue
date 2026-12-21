import { Module } from "@nestjs/common";
import { SeederService } from "./services/seeder.service";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order, Customer, Product, Branch, StaffUser } from "@/shared";

@Module({
    imports: [TypeOrmModule.forFeature([Customer, Order, Product, Branch, StaffUser])],
    providers: [SeederService],
})
export class SeederModule {}
