import { readdirSync } from "fs";
import { join, relative } from "path";

/**
 * The folder layout rule (README.md → Structure): a folder that holds a `*.module.ts` keeps
 * only modules and controllers (and their specs) at its root, plus an index.ts when other
 * modules use its files; everything else goes into a subfolder named after its role
 * (services/, dto/, guards/, ...).
 */
describe("module folder layout", () => {
    const modulesDir = join(__dirname, "modules");
    const rootFile = /^index\.ts$|\.(module|controller)(\.spec)?\.ts$/;

    const misplaced = (dir: string): string[] => {
        const entries = readdirSync(dir, { withFileTypes: true });
        const files = entries.filter((e) => e.isFile() && e.name.endsWith(".ts")).map((e) => e.name);
        const isModuleRoot = files.some((name) => name.endsWith(".module.ts"));
        const here = isModuleRoot ? files.filter((name) => !rootFile.test(name)).map((name) => relative(modulesDir, join(dir, name))) : [];

        return [...here, ...entries.filter((e) => e.isDirectory()).flatMap((e) => misplaced(join(dir, e.name)))];
    };

    it("keeps only *.module.ts, *.controller.ts and index.ts at a module's root", () => {
        expect(misplaced(modulesDir)).toEqual([]);
    });
});
