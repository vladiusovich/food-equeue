import { createHash, randomBytes } from "crypto";

/**
 * The secret printed on the receipt (inside the QR link). It is shown once — in the
 * order creation response — and only its sha256 is stored, so neither the DB nor the
 * staff API can give it away.
 */
export const generateClaimToken = (): string => randomBytes(16).toString("base64url");

export const hashClaimToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** A claim token together with the hash that goes to the DB. */
export const issueClaimToken = (): { token: string; hash: string } => {
    const token = generateClaimToken();

    return { token, hash: hashClaimToken(token) };
};
