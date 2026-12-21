import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Branch } from "./branch.entity";

/**
 * A staff account (login + password). What it may do comes from `role` (see
 * modules/staff/auth/roles.ts); which orders it sees comes from `branchId` for
 * branch-scoped roles. Moving someone to another branch is a change of `branchId`.
 */
@Entity()
export class StaffUser {
    @PrimaryGeneratedColumn()
    id: number;

    // Stored lowercase; unique across the whole system, not per branch.
    @Column({ type: "varchar", length: 64, unique: true })
    login: string;

    @Column({ type: "varchar", length: 128 })
    name: string;

    // scrypt hash (see modules/staff/auth/password.ts); never returned by default
    @Column({ type: "varchar", length: 255, select: false })
    passwordHash?: string;

    // A key of ROLES. Kept as a plain string, so adding a role needs no schema change.
    @Column({ type: "varchar", length: 32 })
    role: string;

    // Required for branch-scoped roles, optional (ignored for access) for global ones.
    @Column({ type: "int", nullable: true })
    branchId: number | null;

    @ManyToOne(() => Branch, { nullable: true, onDelete: "SET NULL" })
    @JoinColumn({ name: "branchId" })
    branch?: Branch | null;

    // Deactivated accounts can't log in; kept instead of deleting them.
    @Column({ default: true })
    isActive: boolean;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
