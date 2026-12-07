#!/usr/bin/env node
// NexAITrace free tools from the command line (Node 16+, no packages needed). The same code as the browser tools at
// nexaitrace.com/tools; nothing is sent anywhere.
//
//   node tools-cli.js schema <file.json>    convert a tool definition between OpenAI, Anthropic, Gemini and MCP, and check it
//   node tools-cli.js trace  <file>         find silent failures in an OpenTelemetry trace (OTLP JSON or console exporter)
//
// Use "-" instead of a file to read from standard input. Add --json for machine-readable output.
"use strict";
const fs = require("fs");
const path = require("path");

const [cmd, file, ...rest] = process.argv.slice(2);
const asJson = rest.includes("--json");

function usage() {
  console.error("usage: node tools-cli.js schema|trace <file|-> [--json]");
  process.exit(2);
}

if (!["schema", "trace"].includes(cmd) || !file) usage();
const text = fs.readFileSync(file === "-" ? 0 : file, "utf8");

if (cmd === "schema") {
  const result = require(path.join(__dirname, "schema.js")).run(text);
  if (asJson) {
    console.log(JSON.stringify({ source: result.source, results: result.results.map((r) => ({
      format: r.format, issues: r.issues, notes: r.notes, definition: JSON.parse(r.json) })) }, null, 2));
  } else {
    console.log(`Read ${result.tools.length} tool(s), written for: ${result.source}\n`);
    for (const r of result.results) {
      console.log(`== ${r.label} ==`);
      for (const [level, msg] of r.issues) console.log(`  ${level.toUpperCase()}: ${msg}`);
      for (const note of r.notes) console.log(`  note: ${note}`);
      console.log(r.json + "\n");
    }
  }
} else {
  const runs = require(path.join(__dirname, "trace.js")).check(text);
  if (asJson) {
    console.log(JSON.stringify(runs.map(({ spans, ...run }) => ({ ...run, steps: spans.length })), null, 2));
  } else {
    console.log(`${runs.length} run(s)\n`);
    for (const r of runs) {
      const ms = r.durationMs == null ? "?" : Math.round(r.durationMs);
      console.log(`${r.status.toUpperCase().padEnd(6)} ${r.name} (${r.service || "no service"}): ${ms} ms, ` +
                  `${r.modelCalls} model call(s), ${r.toolCalls} tool call(s), ${r.toolErrors} tool error(s), ` +
                  `${r.inputTokens}/${r.outputTokens} tokens in/out`);
      if (r.error) console.log(`       error: ${r.error}`);
      for (const [, title, detail] of r.flags) console.log(`       silent failure: ${title}. ${detail}`);
    }
  }
}
