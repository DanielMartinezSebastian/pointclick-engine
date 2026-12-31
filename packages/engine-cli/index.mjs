#!/usr/bin/env node
import { run } from "./cli.mjs";

// The standard output is for the answers, and nothing else: whatever the engine or the game says goes to the other one.
for (const name of ["log", "info", "debug"]) console[name] = console.error;
process.exitCode = await run(process.argv.slice(2), { input: process.stdin, write: (line) => process.stdout.write(`${line}\n`) });
