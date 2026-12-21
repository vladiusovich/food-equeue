import { Body, Controller, Delete, Get, Inject, ParseIntPipe, Post, Put, Query } from "@nestjs/common";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { StaffProductsService } from "./services/staff-products.service";
import { RequirePermissions, StaffAuth } from "@/modules/staff/auth/decorators/staff-auth.decorators";
import { CreateProductDto } from "./dto/create-product.dto";
import { FindProductsDto } from "./dto/find-products.dto";
import { UpdateProductDto } from "./dto/update-product.dto";

/** Products are shared by all branches: everyone reads them, only global roles change them. */
@Controller("staff")
@StaffAuth("products.read")
export class StaffProductsController {
    constructor(
        private readonly staffProductService: StaffProductsService,
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    @Get("/products")
    async find(@Query() request: FindProductsDto) {
        return await this.staffProductService.find(request);
    }

    @Post("/products")
    @RequirePermissions("products.write")
    async create(@Body() product: CreateProductDto) {
        return this.staffProductService.create(product);
    }

    @Put("/products")
    @RequirePermissions("products.write")
    async update(@Body() order: UpdateProductDto) {
        return await this.staffProductService.update(order);
    }

    @Delete("/products")
    @RequirePermissions("products.write")
    async delete(@Query("id", ParseIntPipe) id: number) {
        return await this.staffProductService.delete(id);
    }
}
