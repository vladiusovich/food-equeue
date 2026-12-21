module.exports = {
    parser: "@typescript-eslint/parser",
    parserOptions: {
        project: "tsconfig.json",
        tsconfigRootDir: __dirname,
        sourceType: "module",
    },
    plugins: ["@typescript-eslint/eslint-plugin"],
    extends: [
        "plugin:@typescript-eslint/recommended",
        // 'plugin:prettier/recommended',
    ],
    root: true,
    env: {
        node: true,
        jest: true,
    },
    ignorePatterns: [".eslintrc.js"],
    rules: {
        "@typescript-eslint/interface-name-prefix": "off",
        "@typescript-eslint/explicit-function-return-type": "off",
        "@typescript-eslint/explicit-module-boundary-types": "off",
        "@typescript-eslint/no-explicit-any": "off",
        // Folder layout rules: see "Structure" in README.md
        "no-restricted-imports": [
            "error",
            {
                patterns: [
                    { group: ["../../*"], message: "This leaves the module's folder: import through the @/ alias." },
                    { group: ["src/*"], message: "Use the @/ alias (@/modules/..., @/config/...)." },
                    { group: ["@/shared/*"], message: 'Import from "@/shared" (its index), not from its files.' },
                    {
                        group: ["@/modules/staff/auth/*", "../auth/*", "./auth/*"],
                        message: 'Import from "@/modules/staff/auth" (its index), not from its files.',
                    },
                ],
            },
        ],
    },
};
