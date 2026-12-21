import { BadRequestException, PipeTransform } from "@nestjs/common";
import type { ObjectSchema } from "joi";

/**
 * Validates and normalizes a request body or query with a Joi schema: unknown keys are
 * dropped, values are converted ("5" → 5) and defaults applied. The handler receives the
 * validated value, never the raw input.
 */
export class JoiValidationPipe<T> implements PipeTransform<unknown, T> {
    constructor(private readonly schema: ObjectSchema<T>) {}

    transform(value: unknown): T {
        const { error, value: validated } = this.schema.validate(value ?? {}, {
            abortEarly: false,
            stripUnknown: true,
            convert: true,
        });

        if (error) {
            throw new BadRequestException({
                reason: "validation",
                message: error.details.map((detail) => detail.message),
            });
        }

        return validated;
    }
}
