import { NotFoundException } from "@nestjs/common";
import { BranchesService } from "@/modules/branches/services/branches.service";
import { CustomerBranchController } from "./customer-branch.controller";

describe("CustomerBranchController", () => {
    const branchesService = { findById: jest.fn() };
    const controller = new CustomerBranchController(branchesService as unknown as BranchesService);
    const session = { orderId: 10, branchId: 2 };
    const branch = { id: 2, name: "Branch 2" };

    beforeEach(() => {
        branchesService.findById.mockReset();
        branchesService.findById.mockResolvedValue(branch);
    });

    it("returns the branch of the session, with or without ?id", async () => {
        await expect(controller.getBranch(session)).resolves.toBe(branch);
        await expect(controller.getBranch(session, 2)).resolves.toBe(branch);
        expect(branchesService.findById).toHaveBeenCalledWith(2);
    });

    it("answers 404 for another branch without looking it up", async () => {
        await expect(controller.getBranch(session, 1)).rejects.toBeInstanceOf(NotFoundException);
        expect(branchesService.findById).not.toHaveBeenCalled();
    });
});
