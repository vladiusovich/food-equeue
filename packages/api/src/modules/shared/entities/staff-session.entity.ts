import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { StaffUser } from "./staff-user.entity";

/**
 * A logged-in staff browser. The cookie carries a random token; only its sha256 is
 * stored here, so deleting the row logs that browser out immediately.
 */
@Entity()
export class StaffSession {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "varchar", length: 64, unique: true })
    tokenHash: string;

    @Index()
    @Column({ type: "int" })
    userId: number;

    @ManyToOne(() => StaffUser, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId" })
    user?: StaffUser;

    @CreateDateColumn()
    createdAt: Date;

    @Column({ type: "timestamptz" })
    expiresAt: Date;
}
