import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Branch } from "@/shared";

@Injectable()
export class BranchesService {
    constructor(
        @InjectRepository(Branch)
        private readonly branchesRepository: Repository<Branch>,
    ) {}

    findById(id: number): Promise<Branch | null> {
        return this.branchesRepository.findOneBy({ id });
    }
}
