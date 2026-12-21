import { loadE2eEnv } from "./e2e-env";

// globalSetup runs in a separate context: env must be loaded again in each test worker.
loadE2eEnv();
