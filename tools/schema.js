/* Tool schema converter and validator: OpenAI (Chat Completions and Responses), Anthropic, Gemini and MCP.
 * Runs entirely in the browser; nothing is uploaded. Also loadable in Node for tests (module.exports). */
(function (root) {
  "use strict";

  var FORMATS = [
    ["openai", "OpenAI · Chat Completions"],
    ["responses", "OpenAI · Responses API"],
    ["anthropic", "Anthropic (Claude)"],
    ["gemini", "Google Gemini"],
    ["mcp", "MCP"]
  ];
  var NAME_RULES = {
    openai: [/^[a-zA-Z0-9_-]{1,64}$/, "letters, digits, _ and -, at most 64 characters"],
    responses: [/^[a-zA-Z0-9_-]{1,64}$/, "letters, digits, _ and -, at most 64 characters"],
    anthropic: [/^[a-zA-Z0-9_-]{1,64}$/, "letters, digits, _ and -, at most 64 characters"],
    gemini: [/^[A-Za-z_][A-Za-z0-9_.:-]{0,63}$/, "start with a letter or _, then letters, digits, _ . : -, at most 64 characters"],
    mcp: [/^[A-Za-z0-9_.-]{1,128}$/, "recommended: letters, digits, _ . -, 1 to 128 characters"]
  };
  var GEMINI_DROP = ["$schema", "$id", "$comment", "additionalProperties"];
  var GEMINI_RISKY = ["$ref", "$defs", "definitions", "oneOf", "allOf", "not", "const", "patternProperties"];

  function isObj(x) { return x !== null && typeof x === "object" && !Array.isArray(x); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

  // Gemini can return types in capitals ("OBJECT"); JSON Schema uses lower case.
  function lowerTypes(s) {
    if (Array.isArray(s)) return s.map(lowerTypes);
    if (!isObj(s)) return s;
    var out = {};
    Object.keys(s).forEach(function (k) {
      out[k] = (k === "type" && typeof s[k] === "string") ? s[k].toLowerCase() : lowerTypes(s[k]);
    });
    return out;
  }

  function tool(name, description, schema, source, extra) {
    var t = { name: typeof name === "string" ? name : "", description: typeof description === "string" ? description : "",
              schema: schema === undefined ? undefined : lowerTypes(clone(schema)), source: source };
    Object.keys(extra || {}).forEach(function (k) { if (extra[k] !== undefined) t[k] = clone(extra[k]); });
    return t;
  }

  // Any supported input -> a list of tools {name, description, schema, source, ...}
  function collect(x, out) {
    if (Array.isArray(x)) { x.forEach(function (i) { collect(i, out); }); return; }
    if (!isObj(x)) return;
    if (Array.isArray(x.tools)) { collect(x.tools, out); return; }
    if (Array.isArray(x.functionDeclarations)) {
      x.functionDeclarations.forEach(function (d) {
        out.push(tool(d.name, d.description, d.parametersJsonSchema || d.parameters, "gemini"));
      });
      return;
    }
    if (Array.isArray(x.functions)) { collect(x.functions, out); return; }
    if (x.type === "function" && isObj(x["function"])) {
      var f = x["function"];
      out.push(tool(f.name, f.description, f.parameters, "openai", { strict: f.strict }));
      return;
    }
    if (x.type === "function" && typeof x.name === "string") {
      out.push(tool(x.name, x.description, x.parameters, "responses", { strict: x.strict }));
      return;
    }
    if ("input_schema" in x) { out.push(tool(x.name, x.description, x.input_schema, "anthropic")); return; }
    if ("inputSchema" in x) {
      out.push(tool(x.name, x.description, x.inputSchema, "mcp",
                    { title: x.title, annotations: x.annotations, outputSchema: x.outputSchema }));
      return;
    }
    if ("parametersJsonSchema" in x) { out.push(tool(x.name, x.description, x.parametersJsonSchema, "gemini")); return; }
    if (typeof x.name === "string") {  // {name, description, parameters}: an OpenAI legacy function or a Gemini declaration
      out.push(tool(x.name, x.description, x.parameters, "function"));
    }
  }

  function parse(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { throw new Error("That isn't valid JSON: " + e.message); }
    var tools = [];
    collect(data, tools);
    if (!tools.length) {
      throw new Error("No tool definitions found. Paste an OpenAI, Anthropic, Gemini or MCP tool, or a list of them.");
    }
    return tools;
  }

  // ---------------------------------------------------------------- checks

  function walkObjects(schema, path, fn) {
    if (!isObj(schema)) return;
    if (schema.type === "object" || isObj(schema.properties)) fn(schema, path);
    if (isObj(schema.properties)) {
      Object.keys(schema.properties).forEach(function (k) { walkObjects(schema.properties[k], path + "." + k, fn); });
    }
    if (isObj(schema.items)) walkObjects(schema.items, path + "[]", fn);
    ["anyOf", "oneOf", "allOf"].forEach(function (key) {
      if (Array.isArray(schema[key])) schema[key].forEach(function (s, i) { walkObjects(s, path + "." + key + "[" + i + "]", fn); });
    });
  }

  function hasKey(schema, keys) {
    var found = [];
    (function walk(s) {
      if (Array.isArray(s)) { s.forEach(walk); return; }
      if (!isObj(s)) return;
      Object.keys(s).forEach(function (k) {
        if (keys.indexOf(k) >= 0 && found.indexOf(k) < 0) found.push(k);
        if (k !== "properties") walk(s[k]); else Object.keys(s[k] || {}).forEach(function (p) { walk(s[k][p]); });
      });
    })(schema);
    return found;
  }

  function schemaIssues(t, fmt) {
    var issues = [], s = t.schema;
    var label = fmt === "anthropic" ? "input_schema" : fmt === "mcp" ? "inputSchema" : "parameters";
    if (s === undefined) {
      issues.push(["warning", "No " + label + " given: an empty object schema is used (a tool with no arguments)."]);
      return issues;
    }
    if (!isObj(s)) { issues.push(["error", label + " must be a JSON Schema object."]); return issues; }
    if (s.type !== "object") {
      issues.push(["error", label + " must have \"type\": \"object\" at the top (found " + JSON.stringify(s.type) + ")."]);
    }
    walkObjects(s, label, function (obj, path) {
      var props = isObj(obj.properties) ? Object.keys(obj.properties) : [];
      if (Array.isArray(obj.required)) {
        obj.required.forEach(function (r) {
          if (props.indexOf(r) < 0) issues.push(["error", path + ": \"" + r + "\" is listed in required but is not a property."]);
        });
      }
      props.forEach(function (p) {
        var ps = obj.properties[p];
        if (!isObj(ps)) { issues.push(["error", path + "." + p + " must be a schema object."]); return; }
        if (!ps.type && !ps["enum"] && !ps.anyOf && !ps.oneOf && !ps.allOf && !ps.$ref && !("const" in ps)) {
          issues.push(["warning", path + "." + p + " has no type: models fill it in more reliably with one."]);
        }
        if (ps.type === "array" && !isObj(ps.items)) {
          issues.push([fmt === "gemini" ? "error" : "warning", path + "." + p + " is an array without \"items\"."]);
        }
      });
      if (fmt === "openai" || fmt === "responses") {
        if (t.strict === true) {
          if (obj.additionalProperties !== false) {
            issues.push(["error", "strict mode: " + path + " needs \"additionalProperties\": false."]);
          }
          var req = Array.isArray(obj.required) ? obj.required : [];
          var missing = props.filter(function (p) { return req.indexOf(p) < 0; });
          if (missing.length) {
            issues.push(["error", "strict mode: every property must be in required at " + path + " (missing: " + missing.join(", ") +
                         "). Make optional ones nullable instead, e.g. \"type\": [\"string\", \"null\"]."]);
          }
        }
      }
    });
    if (fmt === "gemini") {
      var risky = hasKey(s, GEMINI_RISKY);
      if (risky.length) {
        issues.push(["warning", "Gemini's classic \"parameters\" accept a subset of JSON Schema; " + risky.join(", ") +
                     " may be rejected. Newer Gemini SDKs also take full JSON Schema in \"parametersJsonSchema\"."]);
      }
    }
    return issues;
  }

  function check(t, fmt) {
    var issues = [];
    var rule = NAME_RULES[fmt];
    if (!t.name) issues.push(["error", "The tool needs a name."]);
    else if (!rule[0].test(t.name)) issues.push([fmt === "mcp" ? "warning" : "error", "Name \"" + t.name + "\": " + rule[1] + "."]);
    if (!t.description) issues.push(["warning", "No description: models choose tools much better with one."]);
    return issues.concat(schemaIssues(t, fmt));
  }

  // ---------------------------------------------------------------- conversion

  function geminiSchema(s, notes) {
    if (Array.isArray(s)) return s.map(function (x) { return geminiSchema(x, notes); });
    if (!isObj(s)) return s;
    var out = {};
    Object.keys(s).forEach(function (k) {
      if (GEMINI_DROP.indexOf(k) >= 0) { if (notes.indexOf(k) < 0) notes.push(k); return; }
      if (k === "properties" && isObj(s[k])) {
        out[k] = {};
        Object.keys(s[k]).forEach(function (p) { out[k][p] = geminiSchema(s[k][p], notes); });
      } else {
        out[k] = geminiSchema(s[k], notes);
      }
    });
    return out;
  }

  function convert(t, fmt) {
    var schema = t.schema === undefined ? { type: "object", properties: {} } : clone(t.schema);
    var notes = [];
    if (isObj(schema) && schema.type === "object" && !isObj(schema.properties)) {
      schema.properties = {};
      notes.push("Added an empty \"properties\": {} (some providers reject an object schema without it).");
    }
    var out;
    if (fmt === "openai") {
      var f = { name: t.name };
      if (t.description) f.description = t.description;
      f.parameters = schema;
      if (t.strict !== undefined) f.strict = t.strict;
      out = { type: "function", "function": f };
    } else if (fmt === "responses") {
      out = { type: "function", name: t.name };
      if (t.description) out.description = t.description;
      out.parameters = schema;
      if (t.strict !== undefined) out.strict = t.strict;
    } else if (fmt === "anthropic") {
      out = { name: t.name };
      if (t.description) out.description = t.description;
      out.input_schema = schema;
    } else if (fmt === "gemini") {
      var dropped = [];
      out = { name: t.name };
      if (t.description) out.description = t.description;
      out.parameters = geminiSchema(schema, dropped);
      if (dropped.length) notes.push("Removed " + dropped.join(", ") + " (not part of Gemini's classic parameter schema).");
    } else {
      out = { name: t.name };
      if (t.title) out.title = t.title;
      if (t.description) out.description = t.description;
      out.inputSchema = schema;
      if (t.outputSchema) out.outputSchema = t.outputSchema;
      if (t.annotations) out.annotations = t.annotations;
    }
    return { value: out, notes: notes };
  }

  function wrap(fmt, values) {
    if (fmt === "gemini") return { functionDeclarations: values };
    if (fmt === "mcp") return { tools: values };
    return values.length === 1 ? values[0] : values;
  }

  // Everything the page shows for one input text.
  function run(text) {
    var tools = parse(text);
    var names = {}, dupes = [];
    tools.forEach(function (t) { if (t.name) { if (names[t.name]) dupes.push(t.name); names[t.name] = true; } });
    return {
      tools: tools,
      source: tools[0].source,
      results: FORMATS.map(function (f) {
        var fmt = f[0], issues = [], notes = [], values = [];
        tools.forEach(function (t) {
          var c = convert(t, fmt);
          values.push(c.value);
          issues = issues.concat(check(t, fmt).map(function (i) { return tools.length > 1 ? [i[0], t.name + ": " + i[1]] : i; }));
          notes = notes.concat(c.notes);
        });
        dupes.forEach(function (d) { issues.push(["error", "Two tools are named \"" + d + "\": names must be unique."]); });
        return { format: fmt, label: f[1], json: JSON.stringify(wrap(fmt, values), null, 2), issues: issues,
                 notes: notes.filter(function (n, i) { return notes.indexOf(n) === i; }) };
      })
    };
  }

  var api = { FORMATS: FORMATS, parse: parse, convert: convert, check: check, run: run };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NxtSchema = api;
})(this);
