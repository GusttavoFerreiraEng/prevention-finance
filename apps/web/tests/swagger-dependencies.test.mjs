import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const resolverRequire = createRequire(require.resolve("@swagger-api/apidom-reference"));

test("resolvedor Swagger mantém allowlist com minimatch corrigido", async () => {
  const version = resolverRequire("minimatch/package.json").version;
  const [major, minor, patch] = version.split(".").map(Number);
  assert.ok(major > 11 || (major === 11 && (minor > 0 || patch >= 1)), "GHSA-g3hv-75wg-m249 exige minimatch >=11.0.1");
  const { default: FileResolver } = await import("@swagger-api/apidom-reference/resolve/resolvers/file");
  const resolver = new FileResolver({ fileAllowList: ["/specs/**/*.yaml"] });
  assert.equal(resolver.canRead({ uri: "/specs/finance.yaml" }), true);
  assert.equal(resolver.canRead({ uri: "/specs/components/accounts.yaml" }), true);
  assert.equal(resolver.canRead({ uri: "/private/config.yaml" }), false);
  assert.equal(resolver.canRead({ uri: "https://example.test/specs/finance.yaml" }), false);
  assert.equal(new FileResolver().canRead({ uri: "/specs/finance.yaml" }), false);
});

test("Swagger continua resolvendo referências OpenAPI e combinações allOf", async () => {
  const { default: SwaggerClient } = await import("swagger-client");
  const result = await SwaggerClient.resolve({
    spec: {
      openapi: "3.0.3",
      info: { title: "Finance integration test", version: "1.0.0" },
      paths: {},
      components: { schemas: {
        Base: { type: "object", properties: { name: { type: "string" } } },
        Account: { allOf: [ { $ref: "#/components/schemas/Base" }, { type: "object", properties: { balance_cents: { type: "integer" } } } ] },
      } },
    },
  });
  assert.equal(result.errors.length, 0);
  const account = result.spec.components.schemas.Account;
  const variants = account.allOf ?? [account];
  assert.ok(variants.some((schema) => schema.properties?.name?.type === "string"));
  assert.ok(variants.some((schema) => schema.properties?.balance_cents?.type === "integer"));
});

test("especificação financeira está disponível no diretório público correto", async () => {
  const spec = await readFile(new URL("../public/openapi-finance.yaml", import.meta.url), "utf8");
  assert.match(spec, /url: \/api\/finance/);
  for (const path of ["accounts", "categories", "transactions", "dashboard/summary"]) {
    assert.ok(spec.includes("/" + path + ":"));
  }
});
