import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import ts from "typescript";

async function moduleURL(file) {
  const source = await readFile(
    new URL("../src/lib/" + file, import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
}
const dateURL = await moduleURL("civil-date.ts");
const { dateISO, dateText, calendarDate } = await import(dateURL);
const { welcome } = await import(await moduleURL("profile-identity.ts"));

test("datas brasileiras validam calendário, ano bissexto e limite de anos", () => {
  for (const [br, iso] of [
    ["29/02/2024", "2024-02-29"],
    ["31/12/2026", "2026-12-31"],
    ["01/01/1900", "1900-01-01"],
  ]) {
    assert.equal(dateISO(br), iso);
    assert.equal(dateText(iso), br);
  }
  for (const br of [
    "29/02/2026",
    "31/04/2026",
    "01/13/2026",
    "01/01/1899",
    "1/1/2026",
    "2026-11-01",
    "",
  ])
    assert.equal(dateISO(br), "");
  assert.equal(calendarDate("2026-02-30"), undefined);
});
test("seleção e formatação de dia civil não mudam com o fuso do navegador", () => {
  for (const tz of [
    "UTC",
    "America/Sao_Paulo",
    "America/New_York",
    "Pacific/Auckland",
    "Pacific/Apia",
  ]) {
    const result = execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const {calendarDate,isoFromCalendar,dateText}=await import(${JSON.stringify(dateURL)});for(const iso of ['2026-03-08','2026-11-01','2024-02-29','2011-12-30']){if(isoFromCalendar(calendarDate(iso))!==iso||dateText(iso).split('/').reverse().join('-')!==iso)process.exit(1);}process.stdout.write('ok');`,
      ],
      { env: { ...process.env, TZ: tz }, encoding: "utf8" },
    );
    assert.equal(result, "ok", tz);
  }
});
test("saudação usa somente nome fornecido pelo perfil, preservando o fallback", () => {
  assert.equal(
    welcome({ email: "qa@example.test", name: "Gustavo Ferreira" }),
    "Bem-vindo de volta, Gustavo.",
  );
  assert.equal(
    welcome({
      email: "qa@example.test",
      givenName: "  João  ",
      name: "Outro nome",
    }),
    "Bem-vindo de volta, João.",
  );
  for (const profile of [
    null,
    { email: "gustavo@example.test" },
    { email: "qa@example.test", name: "" },
    { email: "qa@example.test", name: "qa@example.test" },
    { email: "qa@example.test", name: 42 },
  ])
    assert.equal(welcome(profile), "Bem-vindo de volta.");
});
