import "dotenv/config";

import { defineConfig as ormConfig, postgres18, postgresDriver } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  // A Prisma 8 agent skill-ek (npx prisma skills sync) csak a Claude Code-hoz kerüljenek (.claude/skills)
  skills: { agents: ["claude"] },
  orm: ormConfig({
    contract: {
      path: "./prisma/contract.prisma",
      requiredCapabilities: [...postgres18, ...postgresDriver],
    },
    db: {
      connection: process.env["DATABASE_URL"]!,
    },
  }),
});
