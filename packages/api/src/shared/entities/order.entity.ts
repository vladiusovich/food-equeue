import {
    Entity,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    ManyToOne,
    UpdateDateColumn,
    Column,
    ManyToMany,
    JoinTable,
} from "typeorm";
import { Customer } from "./customer.entity";
import { Product } from "./product.entity";
import { Branch } from "./branch.entity";
import { StatusType } from "../types/order-status.type";

@Entity()
export class Order {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Customer, (customer) => customer.orders, { nullable: true })
    customer?: Customer | null;

    @Column()
    status: StatusType;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    @Column({ nullable: true })
    readyAt?: Date;

    @Column({ nullable: true })
    deliveredAt?: Date;

    // sha256 of the receipt claim token (see shared/utils/claim-token.ts); never returned by default
    @Column({ type: "varchar", length: 64, nullable: true, unique: true, select: false })
    claimTokenHash?: string | null;

    @ManyToMany(() => Product, { cascade: true })
    @JoinTable()
    products: Product[];

    // The FK column (branchId) lives on this table: ManyToOne needs no @JoinTable / @JoinColumn
    @ManyToOne(() => Branch, { cascade: false })
    branch: Branch;
}
