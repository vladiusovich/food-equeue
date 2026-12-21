import { Customer } from "@/shared";

export const formatFullName = (customer?: Customer | null): string | null => {
    if (!customer) {
        return null;
    }

    const { firstName, lastName } = customer;

    return `${firstName} ${lastName ?? ""}`.trim();
};


