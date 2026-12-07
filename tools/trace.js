/* Agent trace viewer and silent-failure checker. Reads OpenTelemetry traces as OTLP JSON (one object, or one object per
 * line as the OpenTelemetry Collector's file exporter writes) or the Python SDK's ConsoleSpanExporter output.
 * Runs entirely in the browser; nothing is uploaded. Also loadable in Node for tests (module.exports).
 * The checks follow NexAITrace's own rules in a simplified form. */
(function (root) {
  "use strict";

  var CUT_OFF = ["length", "max_tokens", "max_output_tokens", "finishreason.length"];
  var LOOP_TOOL_CALLS = 5, LOOP_MODEL_CALLS = 15;

  function isObj(x) { return x !== null && typeof x === "object" && !Array.isArray(x); }

  // ---------------------------------------------------------------- reading the input

  function otlpValue(v) {
    if (!isObj(v)) return v;
    if ("stringValue" in v) return v.stringValue;
    if ("intValue" in v) return Number(v.intValue);
    if ("doubleValue" in v) return Number(v.doubleValue);
    if ("boolValue" in v) return v.boolValue;
    if ("arrayValue" in v) return ((v.arrayValue || {}).values || []).map(otlpValue);
    if ("kvlistValue" in v) return attrs((v.kvlistValue || {}).values);
    return null;
  }
  function attrs(list) {
    var out = {};
    (list || []).forEach(function (a) { if (a && a.key) out[a.key] = otlpValue(a.value); });
    return out;
  }
  function nanos(x) { return x === undefined || x === null ? null : Number(x) / 1e6; }  // -> milliseconds

  function fromOtlp(doc, spans) {
    (doc.resourceSpans || []).forEach(function (rs) {
      var res = attrs((rs.resource || {}).attributes);
      (rs.scopeSpans || rs.instrumentationLibrarySpans || []).forEach(function (ss) {
        (ss.spans || []).forEach(function (s) {
          var code = (s.status || {}).code;
          spans.push({
            traceId: s.traceId, spanId: s.spanId, parentId: s.parentSpanId || null, name: s.name || "(unnamed)",
            start: nanos(s.startTimeUnixNano), end: nanos(s.endTimeUnixNano),
            error: code === 2 || code === "STATUS_CODE_ERROR" || code === "ERROR",
            message: (s.status || {}).message || "", attributes: attrs(s.attributes),
            events: (s.events || []).map(function (e) { return { name: e.name, attributes: attrs(e.attributes) }; }),
            service: res["service.name"] || ""
          });
        });
      });
    });
  }

  function fromConsole(o, spans) {  // Python ConsoleSpanExporter: one JSON object per span
    var ctx = o.context || {}, st = o.status || {};
    var t = function (iso) { var d = Date.parse(iso); return isNaN(d) ? null : d; };
    spans.push({
      traceId: ctx.trace_id, spanId: ctx.span_id, parentId: o.parent_id || null, name: o.name || "(unnamed)",
      start: t(o.start_time), end: t(o.end_time), error: st.status_code === "ERROR", message: st.description || "",
      attributes: o.attributes || {}, events: (o.events || []).map(function (e) { return { name: e.name, attributes: e.attributes || {} }; }),
      service: ((o.resource || {}).attributes || {})["service.name"] || ""
    });
  }

  // Split text into top-level JSON values (objects printed one after another, or one per line).
  function jsonValues(text) {
    var out = [], depth = 0, start = -1, inStr = false, esc = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === "\"") inStr = false; continue; }
      if (c === "\"") { inStr = true; continue; }
      if (c === "{" || c === "[") { if (depth === 0) start = i; depth++; }
      else if (c === "}" || c === "]") { depth--; if (depth === 0 && start >= 0) { out.push(text.slice(start, i + 1)); start = -1; } }
    }
    return out;
  }

  function readSpans(text) {
    var spans = [], parts = jsonValues(text);
    if (!parts.length) throw new Error("No JSON found. Paste an OpenTelemetry trace export (OTLP JSON) or ConsoleSpanExporter output.");
    parts.forEach(function (p) {
      var v;
      try { v = JSON.parse(p); } catch (e) { throw new Error("Part of the input isn't valid JSON: " + e.message); }
      (Array.isArray(v) ? v : [v]).forEach(function (o) {
        if (!isObj(o)) return;
        if (o.resourceSpans) fromOtlp(o, spans);
        else if (o.context && o.context.span_id) fromConsole(o, spans);
      });
    });
    if (!spans.length) {
      throw new Error("No spans found. Expected OTLP JSON (\"resourceSpans\") or Python ConsoleSpanExporter output (\"context\": {\"span_id\": ...}).");
    }
    return spans;
  }

  // ---------------------------------------------------------------- understanding the spans

  function first(a, keys) { for (var i = 0; i < keys.length; i++) if (a[keys[i]] !== undefined && a[keys[i]] !== null) return a[keys[i]]; return undefined; }

  function kindOf(s) {
    var a = s.attributes, op = String(a["gen_ai.operation.name"] || "").toLowerCase();
    var oi = String(a["openinference.span.kind"] || "").toUpperCase();
    if (op === "execute_tool" || oi === "TOOL" || a["gen_ai.tool.name"]) return "tool";
    if (op === "invoke_agent" || op === "create_agent" || oi === "AGENT") return "agent";
    if (op === "chat" || op === "text_completion" || op === "generate_content" || op === "embeddings" || oi === "LLM" ||
        first(a, ["gen_ai.request.model", "gen_ai.response.model", "llm.model_name"]) !== undefined) return "model";
    if (oi === "CHAIN" || op === "workflow") return "chain";
    return "other";
  }

  function finishReasons(a) {
    var v = first(a, ["gen_ai.response.finish_reasons", "gen_ai.response.finish_reason", "llm.finish_reason"]);
    if (v === undefined) return [];
    return (Array.isArray(v) ? v : [v]).map(function (x) { return String(x).toLowerCase(); });
  }

  function tokens(a) {
    var inp = first(a, ["gen_ai.usage.input_tokens", "gen_ai.usage.prompt_tokens", "llm.token_count.prompt"]);
    var out = first(a, ["gen_ai.usage.output_tokens", "gen_ai.usage.completion_tokens", "llm.token_count.completion"]);
    return { input: inp === undefined ? null : Number(inp), output: out === undefined ? null : Number(out) };
  }

  function errorText(s) {
    if (s.message) return s.message;
    for (var i = 0; i < s.events.length; i++) {
      if (s.events[i].name === "exception") return s.events[i].attributes["exception.message"] || s.events[i].attributes["exception.type"] || "";
    }
    return s.attributes["error.type"] || "";
  }

  // One run per trace: its root span and every span under it.
  function analyse(spans) {
    var byTrace = {};
    spans.forEach(function (s) { (byTrace[s.traceId] = byTrace[s.traceId] || []).push(s); });
    var runs = Object.keys(byTrace).map(function (tid) {
      var list = byTrace[tid], ids = {};
      list.forEach(function (s) { ids[s.spanId] = s; s.kind = kindOf(s); s.tokens = tokens(s.attributes); });
      var roots = list.filter(function (s) { return !s.parentId || !ids[s.parentId]; });
      roots.sort(function (x, y) { return (x.start || 0) - (y.start || 0); });
      var root = roots[0];
      var start = Math.min.apply(null, list.map(function (s) { return s.start || Infinity; }));
      var end = Math.max.apply(null, list.map(function (s) { return s.end || -Infinity; }));
      // depth for the waterfall
      list.forEach(function (s) { var d = 0, p = s; while (p.parentId && ids[p.parentId] && d < 50) { p = ids[p.parentId]; d++; } s.depth = d; });
      list.sort(function (x, y) { return (x.start || 0) - (y.start || 0) || x.depth - y.depth; });

      var models = list.filter(function (s) { return s.kind === "model"; });
      var tools = list.filter(function (s) { return s.kind === "tool"; });
      var agentFailed = list.filter(function (s) {
        return s.error && (s.kind === "agent" || (s.kind === "chain" && root && s.parentId === root.spanId));
      });
      var failed = !!(root && root.error) || agentFailed.length > 0;
      var flags = [];
      var cut = models.filter(function (s) {
        return finishReasons(s.attributes).some(function (r) { return CUT_OFF.indexOf(r) >= 0 || /(^|\W)length$/.test(r); });
      });
      if (cut.length) flags.push(["cut_off", "Answer cut off at the output limit", cut.length + " model call(s) stopped because they hit the token limit."]);
      var byEnd = tools.slice().sort(function (x, y) { return (x.end || 0) - (y.end || 0); });
      var lastTool = byEnd[byEnd.length - 1];
      if (!failed && lastTool && lastTool.error) {
        flags.push(["after_tool_failed", "Answered after its last tool failed", "\"" + (lastTool.attributes["gen_ai.tool.name"] || lastTool.name) +
                    "\" failed (" + (errorText(lastTool) || "error") + ") but the run still reported success."]);
      }
      var perTool = {};
      tools.forEach(function (s) { var n = s.attributes["gen_ai.tool.name"] || s.name; perTool[n] = (perTool[n] || 0) + 1; });
      var maxSame = Object.keys(perTool).reduce(function (m, k) { return Math.max(m, perTool[k]); }, 0);
      if (maxSame >= LOOP_TOOL_CALLS || models.length >= LOOP_MODEL_CALLS) {
        flags.push(["loop", "Possible loop", maxSame >= LOOP_TOOL_CALLS ? "The same tool was called " + maxSame + " times." :
                    models.length + " model calls in one run."]);
      }
      var lastModel = models.slice().sort(function (x, y) { return (x.end || 0) - (y.end || 0); }).pop();
      if (!failed && lastModel && lastModel.tokens.output === 0) {
        flags.push(["empty", "Empty answer", "The last model call returned no output tokens."]);
      }
      var tin = 0, tout = 0;
      models.forEach(function (s) { tin += s.tokens.input || 0; tout += s.tokens.output || 0; });
      var failingSpan = failed ? ((root && root.error) ? root : agentFailed[0]) : null;
      return {
        traceId: tid, name: root ? root.name : "(no root span)", service: root ? root.service : "",
        start: start, durationMs: isFinite(end - start) ? end - start : null, spans: list,
        status: failed ? "failed" : (flags.length ? "silent" : "ok"),
        error: failingSpan ? errorText(failingSpan) : "", flags: flags,
        modelCalls: models.length, toolCalls: tools.length, toolErrors: tools.filter(function (s) { return s.error; }).length,
        inputTokens: tin, outputTokens: tout
      };
    });
    runs.sort(function (x, y) { return (x.start || 0) - (y.start || 0); });
    return runs;
  }

  function check(text) { return analyse(readSpans(text)); }

  var api = { readSpans: readSpans, analyse: analyse, check: check, kindOf: kindOf, jsonValues: jsonValues };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NxtTrace = api;
})(this);
