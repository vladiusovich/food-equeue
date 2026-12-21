import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
    it("verifies the right password and rejects a wrong one", async () => {
        const hash = await hashPassword("correct horse");

        expect(hash).toMatch(/^scrypt\$16384\$8\$1\$[\w-]+\$[\w-]+$/);
        await expect(verifyPassword("correct horse", hash)).resolves.toBe(true);
        await expect(verifyPassword("correct horsE", hash)).resolves.toBe(false);
    });

    it("salts every hash", async () => {
        expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
    });

    it("treats malformed hashes as a mismatch", async () => {
        for (const stored of ["", "plain", "bcrypt$x$y", "scrypt$a$b$c$salt$hash", "scrypt$16384$8$1$$"]) {
            await expect(verifyPassword("x", stored)).resolves.toBe(false);
        }
    });
});
