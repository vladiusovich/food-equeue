import { randomBytes, scrypt, ScryptOptions, timingSafeEqual } from "crypto";

/**
 * Password hashing with Node's built-in scrypt (no native dependency). The stored string
 * carries its own parameters, so they can be raised later without breaking old hashes:
 * `scrypt$<N>$<r>$<p>$<salt>$<hash>` (salt and hash in base64url).
 */

const PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;

const derive = (password: string, salt: Buffer, options: ScryptOptions, keyLength: number): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        // scrypt needs 128 * N * r bytes (16 MiB now); leave room to raise N later.
        scrypt(password, salt, keyLength, { ...options, maxmem: 64 * 1024 * 1024 }, (error, key) => (error ? reject(error) : resolve(key)));
    });

export const hashPassword = async (password: string): Promise<string> => {
    const salt = randomBytes(SALT_BYTES);
    const key = await derive(password, salt, PARAMS, KEY_LENGTH);

    return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64url"), key.toString("base64url")].join("$");
};

/** Constant-time check; any malformed hash simply doesn't match. */
export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
    const [scheme, n, r, p, salt, hash] = stored.split("$");

    if (scheme !== "scrypt" || !salt || !hash) {
        return false;
    }

    const expected = Buffer.from(hash, "base64url");
    const options = { N: Number(n), r: Number(r), p: Number(p) };

    if (!expected.length || !Object.values(options).every(Number.isInteger)) {
        return false;
    }

    try {
        const actual = await derive(password, Buffer.from(salt, "base64url"), options, expected.length);

        return timingSafeEqual(actual, expected);
    } catch {
        return false;
    }
};
