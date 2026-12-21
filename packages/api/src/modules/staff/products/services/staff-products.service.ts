import { Inject, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Product } from "@/shared";
import { CreateProductDto } from "../dto/create-product.dto";
import { FindProductsDto } from "../dto/find-products.dto";
import { UpdateProductDto } from "../dto/update-product.dto";

@Injectable()
export class StaffProductsService {
    constructor(
        @InjectRepository(Product)
        private productsRepository: Repository<Product>,

        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    async find(request: FindProductsDto): Promise<Product[]> {
        const products = await this.productsRepository.find({
            where: {
                id: request.id,
                name: request.name,
            },
        });

        return products ?? [];
    }

    async getProducts(): Promise<Product[]> {
        const products = await this.productsRepository.find();

        return products;
    }

    async create(product: CreateProductDto): Promise<Product> {
        return await this.productsRepository.save({ ...product });
    }

    async update(product: UpdateProductDto): Promise<Product> {
        const toUpdate = await this.productsRepository.findOneBy({
            id: product.id,
        });

        const updatedProduct = await this.productsRepository.save({ ...toUpdate, ...product });

        return updatedProduct;
    }

    async delete(id: number): Promise<void> {
        await this.productsRepository.delete({ id });
    }
}
