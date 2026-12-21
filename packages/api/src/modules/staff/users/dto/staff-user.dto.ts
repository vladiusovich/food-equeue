import { StaffUser } from "@/shared";

/** An account as the API returns it: never the password hash. */
export interface StaffUserDto {
    id: number;
    login: string;
    name: string;
    role: string;
    branchId: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export const toStaffUserDto = (user: StaffUser): StaffUserDto => ({
    id: user.id,
    login: user.login,
    name: user.name,
    role: user.role,
    branchId: user.branchId,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});
